import { PASS_SCHEMA, systemPrompt, passPrompt, openingNote, welcomeNote } from './prompt.js';
import { validateEvidence, recordNew, applyUpdate, publicDecision, discussionPhase } from '../decisions.js';
import { setGoal } from '../session.js';
import { replaceOpen } from '../questions.js';
import { createHash } from 'node:crypto';

// The facilitator loop (section 3). Serialized, stamped passes on a debounce; evidence validated and
// confidence computed server-side; High -> agreed with a quiet notice, Medium -> asked once at the next
// pause in one message, Low -> held. Answers to direct questions are posted as agent messages. In the
// active style it also opens the session, welcomes late joiners, and makes at most one facilitation
// move per pass (clarify, fact, summary, nudge); never a preference on what to decide.
export class Facilitator {
  constructor({ db, driver, post, emit, options = {} }) {
    this.db = db;
    this.driver = driver;
    this.post = post;     // (text, ref) -> posts an agent message to the room
    this.emit = emit;     // (event) -> broadcast to clients (decisions, facilitator stats)
    this.o = { silenceMs: 8000, everyN: 6, pauseMs: 20000, retryMs: 4000, sessionId: null, ...options };
    // The clock is injectable so the detection harness (section 8) can replay a transcript on a virtual one.
    this.clock = options.timers ?? { setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: (h) => clearTimeout(h) };
    this.running = false;
    this.pending = null;
    this.timer = null;
    this.askTimer = null;
    this.unseenHuman = 0;
    this.addressedSeqs = [];
    this.problem = null;        // the last call failed and nothing has succeeded since: { error, at, trigger, extra }
    this.lastSeenSeq = db.getMeta('facilitator_last_seq') ?? 0;
  }

  style() { return this.db.getMeta('style') ?? 'active'; }

  stats() {
    const s = this.db.passStats();
    return { passes: s.n, costUsd: Math.round((s.cost ?? 0) * 1000) / 1000, last: s.last, running: this.running, driver: this.driver.kind, style: this.style(), problem: this.problem ? { error: this.problem.error, at: this.problem.at, retrying: this.problem.retrying } : null };
  }

  // Called for every human message. Immediate when addressed; otherwise debounced (3.4).
  onMessage(m) {
    if (m.kind !== 'human' || m.excluded) return;
    this.unseenHuman += 1;
    const addressed = /@facilitat/i.test(m.text) || /^(status|what is the status|where are we|catch me up)\b/i.test(m.text.trim());
    this.clock.clearTimeout(this.askTimer);
    if (addressed) { this.addressedSeqs.push(m.seq); return void this.schedule('addressed', 0); }
    if (this.unseenHuman >= this.o.everyN) return void this.schedule(`every ${this.o.everyN} messages`, 0);
    this.schedule('silence', this.o.silenceMs);
  }

  // Called when a human joins. The first human is the host: opening turn. Later ones: welcome.
  onJoin(participant, { isFirstHuman }) {
    if (this.style() === 'quiet') return;
    if (isFirstHuman) this.schedule('opening', 0, { note: openingNote({ hostName: participant.name, goal: this.db.getSession().goal }), allowEmpty: true });
    else this.schedule('welcome', 0, { note: welcomeNote({ name: participant.name }), allowEmpty: true });
  }

  schedule(trigger, delay, extra = {}) {
    this.clock.clearTimeout(this.timer);
    this.timer = this.clock.setTimeout(() => this.runPass(trigger, extra).catch((e) => this.post(`facilitator error: ${e.message}`)), delay);
    if (this.timer.unref) this.timer.unref();
  }

  // A failed call is tried again once by itself; after that the room shows it, with a button that comes here.
  retry() {
    const p = this.problem;
    if (p) this.schedule('retry', 0, { ...p.extra, allowEmpty: true });
    else this.schedule('manual', 0);
  }

  failed({ error, capped = false }, trigger, extra) {
    const again = !capped && this.o.retryMs != null && trigger !== 'retry' && trigger !== 'pre-execution';
    this.problem = { error, at: new Date(this.clock.now ? this.clock.now() : Date.now()).toISOString(), extra, retrying: again };
    if (again) this.schedule('retry', this.o.retryMs, { ...extra, allowEmpty: true });
  }

  async runPass(trigger = 'manual', { note = '', allowEmpty = false } = {}) {
    if (this.running) { this.pending = { trigger, extra: { note, allowEmpty } }; return null; }
    const extra = { note, allowEmpty };
    const addressed = this.addressedSeqs.splice(0);
    if (addressed.length) note = `${note ? note + '\n' : ''}ADDRESSED: message${addressed.length > 1 ? 's' : ''} [${addressed.join('], [')}] ${addressed.length > 1 ? 'are' : 'is'} addressed to you. You MUST reply to each in answers (to_seq = that seq). If it asks what you think, which approach, or for a recommendation, GIVE ONE: name the option you would take, why, and the main trade-off, grounded in this repository. Deferring ("that is the room's call", "I can't recommend") is not an answer and is not allowed; the room enforces that your view is not a vote, so you are free to have one.`;
    const toSeq = this.db.maxSeq();
    const fromSeq = this.lastSeenSeq;
    const msgs = this.db.messagesBetween(fromSeq, toSeq).filter((m) => !m.excluded);
    if (!allowEmpty && !msgs.some((m) => m.kind === 'human')) return null;
    this.running = true;
    this.unseenHuman = 0;
    this.emit({ type: 'facilitator', stats: this.stats() });
    const session = this.db.getSession();
    const decisions = this.db.listDecisions();
    const versions = Object.fromEntries(decisions.map((d) => [d.id, d.version]));
    const passId = this.db.startPass({ fromSeq, toSeq, versions, trigger });
    const participants = new Map(this.db.listParticipants().map((p) => [p.id, p]));
    const result = { candidates: 0, applied: 0 };
    try {
      // When the facilitator's instructions change, start a fresh Claude Code conversation: a resumed
      // thread carries its old behaviour (and old refusals) along with its memory.
      const appendSystem = systemPrompt({ goal: session.goal, policy: session.policy, repo: session.repo, style: this.style(), humans: [...participants.values()].filter((p) => p.kind === 'human').length });
      const promptHash = createHash('sha1').update(appendSystem.replace(/Session goal: .*\n/, '')).digest('hex').slice(0, 12);
      let resume = this.db.getMeta('facilitator_session_id');
      if (resume && this.db.getMeta('facilitator_prompt_hash') !== promptHash) { resume = null; this.db.setMeta('facilitator_session_id', null); }
      const r = await this.driver.run({
        // A fresh conversation opens with a title line: it is what Claude Code's resume picker shows for this session in the repo.
        prompt: (resume ? '' : `Co-work room on ${session.repo.split('/').filter(Boolean).pop()}: ${session.goal || 'no goal yet'} (facilitator${this.o.sessionId ? `, session ${this.o.sessionId}` : ''})\n\n`) + passPrompt({ decisions, messages: msgs, participants, trigger, note: resume ? note : `${note ? note + '\n' : ''}FRESH START: your instructions changed, so this is a new conversation. The decision log and board below are the state of the session.`, board: this.db.listBoard(), files: this.db.listFiles().filter((f) => !f.excluded) }),
        schema: PASS_SCHEMA,
        resume,
        appendSystem,
        extraArgs: this.o.filesDir ? ['--add-dir', this.o.filesDir] : [],
      });
      this.db.setMeta('facilitator_prompt_hash', promptHash);
      if (!r.ok) {
        this.db.finishPass(passId, { error: r.error, costUsd: r.costUsd, durationMs: r.durationMs, agentSessionId: r.sessionId });
        this.addressedSeqs.unshift(...addressed); // still owed a reply; the next pass carries them
        this.failed(r, trigger, extra);
        return null; // 3.4: the next pass covers the gap; the room shows the failure until then.
      }
      this.problem = null;
      if (r.sessionId) this.db.setMeta('facilitator_session_id', r.sessionId);
      const out = r.output ?? { candidates: [], answers: [], open_questions: [], contribution: { kind: 'none', text: '' } };
      result.candidates = (out.candidates ?? []).length;
      result.applied = this.apply(out, { toSeq, versions, participants, passId });
      // Being addressed always gets a reply; silence is the one thing an addressed facilitator may not do.
      const answered = new Set((out.answers ?? []).filter((a) => String(a.conclusion ?? a.text ?? '').trim()).map((a) => a.to_seq));
      for (const seq of addressed) {
        if (answered.has(seq)) continue;
        const m = this.db.message(seq);
        const who = m ? participants.get(m.participantId)?.name : null;
        this.post(`${who ? `@${who} ` : ''}I read that and had no answer to give. Ask me a question, or tell me what you want from me.`, { answerTo: seq, fallback: true });
      }
      this.lastSeenSeq = toSeq;
      this.db.setMeta('facilitator_last_seq', toSeq);
      this.db.finishPass(passId, { ...result, costUsd: r.costUsd, durationMs: r.durationMs, agentSessionId: r.sessionId });
      return out;
    } finally {
      this.running = false;
      this.emit({ type: 'facilitator', stats: this.stats() });
      this.scheduleAsk();
      if (this.pending) { const p = this.pending; this.pending = null; this.schedule(p.trigger, 0, p.extra); }
    }
  }

  // 3.5 stale-pass guard, 3.6 confidence behaviour, 3.10 updates, answers and contributions (3.13).
  apply(out, { toSeq, versions, participants, passId = null }) {
    let applied = 0;
    const notices = [];
    let boardChanged = false;
    for (const c of out.board ?? []) {
      if (!c || !c.key) continue;
      const key = String(c.key).toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 40);
      if (c.remove) { this.db.removeBoard(key); boardChanged = true; continue; }
      if (!c.title || (c.body == null && !c.sections)) continue;
      this.db.upsertBoard({ key, kind: c.kind || (key === 'now' ? 'now' : 'note'), title: c.title, body: c.body ?? '', sections: key === 'now' ? (c.sections ?? null) : null, links: (c.links ?? []).filter((l) => l && l.path) }, passId);
      boardChanged = true;
    }
    if (boardChanged) this.emit({ type: 'board', board: this.db.listBoard(), phase: discussionPhase(this.db) });
    const g = out.goal_update;
    if (g && g.text && g.from_seq) {
      const m = this.db.message(g.from_seq);
      const who = m && m.kind === 'human' && !m.excluded ? participants.get(m.participantId) : null;
      if (who) {
        try {
          const r = setGoal(this.db, who, g.text, { via: 'chat' });
          if (r.changed) { this.emit({ type: 'session', session: publicSessionOf(this.db) }); this.emit({ type: 'message', message: lastMessageOf(this.db) }); }
        } catch { /* not allowed (non-host change): ignore */ }
      }
    }
    for (const cand of out.candidates ?? []) {
      const { evidence, tier, proposerId } = validateEvidence(this.db, cand, { maxSeq: toSeq });
      if (cand.action === 'update' && cand.id) {
        const d = this.db.decision(cand.id);
        if (!d) continue;
        if (versions[d.id] !== undefined && versions[d.id] !== d.version) continue; // changed under the pass: drop, next pass re-evaluates
        const before = d.status;
        const after = applyUpdate(this.db, d, { text: cand.text, type: cand.type, evidence, tier });
        applied += 1;
        if (before !== 'agreed' && after.status === 'agreed') notices.push(`#${after.id} v${after.version} agreed (${tier}): ${after.text}`);
        if (after.evidence.disputed && !d.evidence.disputed) notices.push(`#${after.id} v${after.version} disputed: a later message reversed or objected. It stays ${after.status}; reopen it if that is right.`);
        continue;
      }
      if (tier === 'none') {
        if (evidence.proposerSeq && (evidence.objectors.length || evidence.reversed)) {
          this.db.addQuestion({ text: cand.text, raisedBy: proposerId, raisedSeq: evidence.proposerSeq });
        }
        continue;
      }
      const d = recordNew(this.db, { text: cand.text, type: cand.type, evidence, tier, proposerId });
      applied += 1;
      if (tier === 'high') notices.push(`#${d.id} v1 agreed (high): ${d.text} · ${d.type} · confirm on the card`);
    }
    const qchange = replaceOpen(this.db, out.open_questions ?? [], { raisedBy: (seq) => (seq ? this.db.message(seq)?.participantId ?? null : null) });
    for (const a of out.answers ?? []) {
      const m = a.to_seq ? this.db.message(a.to_seq) : null;
      const who = m ? participants.get(m.participantId)?.name : null;
      const conclusion = String(a.conclusion ?? a.text ?? '').trim();
      if (!conclusion) continue;
      const why = String(a.why ?? '').trim(), detail = String(a.detail ?? '').trim();
      const sources = (a.sources ?? []).map((x) => String(x).trim()).filter((x) => x && !x.split('/').includes('.git')).slice(0, 12);   // git's own files are not evidence a person can open
      const text = `${who ? `@${who} ` : ''}${conclusion}${why ? `\n\n${why}` : ''}${detail ? `\n\n${detail}` : ''}${sources.length ? `\n\nSources: ${sources.join(', ')}` : ''}`;
      this.post(text, { answerTo: a.to_seq ?? null, structured: { conclusion: `${who ? `@${who} ` : ''}${conclusion}`, why, detail, sources } });
    }
    for (const n of notices) this.post(n, { notice: true });
    const c = out.contribution;
    if (c && c.kind && c.kind !== 'none' && c.text && this.style() !== 'quiet') this.post(c.text, { contribution: c.kind });
    if (applied || qchange.added || qchange.updated || qchange.resolved) this.emit({ type: 'decisions', decisions: this.db.listDecisions().map((d) => publicDecision(this.db, d)), questions: this.db.openQuestions(), phase: discussionPhase(this.db) });
    return applied;
  }

  // 3.6 Medium: hold, then ask once at the next natural pause, all pending items in one message.
  scheduleAsk() {
    this.clock.clearTimeout(this.askTimer);
    const pendingMediums = this.db.listDecisions().filter((d) => d.status === 'proposed' && d.confidence === 'medium' && !d.asked);
    if (!pendingMediums.length) return;
    this.askTimer = this.clock.setTimeout(() => this.askPending(), this.o.pauseMs);
    if (this.askTimer.unref) this.askTimer.unref();
  }

  askPending() {
    const items = this.db.listDecisions().filter((d) => d.status === 'proposed' && d.confidence === 'medium' && !d.asked);
    if (!items.length) return;
    for (const d of items) this.db.updateDecision({ ...d, asked: true });
    const list = items.map((d) => `#${d.id} ${d.text}`).join(' · ');
    this.post(`Did you decide ${items.length === 1 ? 'this' : 'these'}? ${list} · confirm, park or reject on the card`, { ask: items.map((d) => d.id) });
    this.emit({ type: 'decisions', decisions: this.db.listDecisions().map((d) => publicDecision(this.db, d)), questions: this.db.openQuestions() });
  }

  stop() { this.clock.clearTimeout(this.timer); this.clock.clearTimeout(this.askTimer); }
}

function publicSessionOf(db) { const { joinToken, hostToken, ...rest } = db.getSession(); return rest; }
function lastMessageOf(db) { const m = db.message(db.maxSeq()); const p = db.participant(m.participantId); return { ...m, name: p ? p.name : m.participantId, role: p ? p.role : null }; }
