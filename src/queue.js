import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pushBranch } from './executor.js';
import { preparedFor } from './decisions.js';
import { verdictLine } from './verify.js';

// The work queue (section 6). Authorized BUILD decisions enter it; items run one at a time; before
// each run the item is re-checked against current state in three parts: a catch-up facilitator pass,
// the deterministic check (still authorized at that version, no objection), and the semantic check
// (did anything decided since contradict it). Stop halts the running item and freezes the queue.

export class WorkQueue {
  constructor({ db, executor, facilitator = null, semanticCheck = null, previews = null, budget = null, post, emit, session }) {
    this.previews = previews; this.budget = budget;
    this.db = db; this.executor = executor; this.facilitator = facilitator; this.semanticCheck = semanticCheck;
    this.post = post; this.emit = emit; this.session = session;
    this.running = null;         // { item, controller }
    this.frozen = false;
    this.draining = false;
  }

  state() {
    return { items: this.db.listWork().map((w) => ({ ...w, progress: (w.progress || []).slice(-40), preview: this.previews ? this.previews.get(w.id) : null })), frozen: this.frozen, running: this.running ? this.running.item.id : null, executor: this.executor.kind, base: this.previews ? this.previews.get('base') : null };
  }

  enqueue(decisionId, by, { prepared = false } = {}) {
    const d = this.db.decision(decisionId);
    if (!d) throw new Error('unknown decision');
    if (d.status !== 'authorized') throw new Error(`#${d.id} is ${d.status}; only authorized work is queued`);
    if (this.db.listWork().some((w) => w.decisionId === d.id && w.version === d.version && ['queued', 'running'].includes(w.status))) throw new Error(`#${d.id} v${d.version} is already queued`);
    if (prepared && !preparedFor(this.db, d)) throw new Error(`#${d.id} v${d.version} has no prepared result`);
    const id = this.db.insertWork({ decisionId: d.id, version: d.version, by });
    if (prepared) this.db.setWorkArtifacts(id, { prepared: true });
    this.post(`#${d.id} v${d.version} ${prepared ? 'will show the result prepared in advance, not a live build' : 'queued for implementation'}${this.frozen ? ' (the queue is stopped; resume to run it)' : ''}.`, { work: id });
    this.emit({ type: 'work', ...this.state() });
    this.drain();
    return id;
  }

  async drain() {
    if (this.draining || this.frozen || this.running) return;
    this.draining = true;
    try {
      for (;;) {
        const next = this.db.listWork().find((w) => w.status === 'queued');
        if (!next || this.frozen) break;
        // Whatever goes wrong in here ends as a failed item with its reason, never as one that stays queued or running.
        try { await this.runItem(next); } catch (e) { this.running = null; this.giveUp(next, e.message); }
      }
    } finally { this.draining = false; }
  }

  giveUp(item, reason) {
    try {
      this.db.finishWork(item.id, { status: 'failed', summary: reason });
      this.post(`#${item.decisionId} v${item.version} failed: ${reason}`, { work: item.id, decision: item.decisionId });
      this.emit({ type: 'work', ...this.state() });
    } catch { /* the room closed while this was running */ }
  }

  // After a restart: nothing from the last process is still running. What was building is marked failed so it
  // can be retried, and what was waiting stays stopped until a person resumes it, because builds cost money.
  recover() {
    const items = this.db.listWork();
    for (const w of items.filter((x) => x.status === 'running')) this.giveUp(w, 'the room stopped while this was building. Retry builds it again.');
    if (items.some((x) => x.status === 'queued')) this.frozen = true;
  }

  async runItem(item) {
    const say = (text) => { this.db.appendProgress(item.id, text); this.emit({ type: 'work', ...this.state() }); };
    // 6.2 part one: catch up so a late objection is never missed because detection was pending.
    const live = !(item.artifacts || {}).prepared;
    if (live && this.facilitator) { say('checking the conversation for late objections'); try { await this.facilitator.runPass('pre-execution'); } catch { /* a failed pass is skipped; the checks below still run */ } }
    // part two: deterministic
    // The deterministic check runs twice: here, and again after the semantic check, which is a model call
    // that takes seconds. Nothing asynchronous happens between the second check and the start of the run.
    const stale = () => {
      const d = this.db.decision(item.decisionId);
      return { d, reason: staleReason(d) };
    };
    const staleReason = (d) => !d ? 'decision gone' : d.status !== 'authorized' ? `#${d.id} is now ${d.status}` : d.version !== item.version ? `#${d.id} changed to v${d.version} since it was authorized as v${item.version}` : d.objectionBy ? `an objection from ${this.db.participant(d.objectionBy)?.name ?? 'someone'} stands` : null;
    const refuse = (reason) => { this.db.finishWork(item.id, { status: 'cancelled', summary: `not run: ${reason}` }); this.post(`#${item.decisionId} v${item.version} not run: ${reason}. Authorize the current version to run it.`, { work: item.id }); this.emit({ type: 'work', ...this.state() }); };
    let { d, reason } = stale();
    if (reason) return refuse(reason);
    // part three: semantic, against decisions confirmed or reopened after the authorization
    if (live && this.semanticCheck) {
      const authorizedAt = this.db.events(d.id).filter((e) => e.event === 'authorized').pop()?.created_at || d.updatedAt;
      const later = this.db.listDecisions().filter((x) => x.id !== d.id && ['confirmed', 'authorized', 'reopened', 'implemented'].includes(x.status) && x.updatedAt > authorizedAt);
      if (later.length) {
        let verdict;
        try { verdict = await this.semanticCheck({ decision: d, later }); } catch (e) { verdict = { ok: true, note: `semantic check skipped: ${e.message}` }; }
        if (verdict && verdict.note) say(`could not compare with later decisions (${verdict.note}); going on without it`);
        if (verdict && verdict.ok === false) {
          this.db.finishWork(item.id, { status: 'cancelled', summary: `conflict: ${verdict.reason}` });
          this.db.updateDecision({ ...d, status: 'confirmed' }); this.db.addEvent({ decisionId: d.id, version: d.version, event: 'de-authorized', from: 'authorized', to: 'confirmed', who: 'room', note: `conflict before execution: ${verdict.reason}` });
          this.post(`#${d.id} v${d.version} was not run: a later decision may contradict it (${verdict.reason}; see ${later.map((x) => '#' + x.id).join(', ')}). It is back to confirmed; authorize again if it still stands.`, { work: item.id, decision: d.id });
          this.emit({ type: 'work', ...this.state() }); this.emit({ type: 'decisions_changed' });
          return;
        }
      }
    }
    // An objection, a new version or a reopen that landed while the semantic check was in flight.
    ({ d, reason } = stale());
    if (reason) return refuse(reason);
    const prepared = live ? null : preparedFor(this.db, d);
    let hold = null;
    if (live && this.budget) { try { hold = this.budget.build(); } catch (e) { return this.giveUp(item, e.message); } }
    // run
    const controller = new AbortController();
    this.running = { item, controller };
    this.db.startWork(item.id);
    this.post(`#${d.id} v${d.version}: implementation started.`, { work: item.id });
    this.emit({ type: 'work', ...this.state() });
    let r;
    try {
      r = await this.executor.execute(d, { signal: controller.signal, goal: this.session().goal, decisions: this.db.listDecisions(), brief: this.brief(), onProgress: say, prepared, ...(hold ? { budgetUsd: hold.usd } : {}) });
    } catch (e) { r = { status: 'failed', summary: e.message, artifacts: {} }; }
    finally { if (hold) hold.release(); }
    this.running = null;
    // The test output can be long: it is stored beside the result and fetched when someone opens it.
    if (r.artifacts && 'logs' in r.artifacts) { const { logs, ...rest } = r.artifacts; r.artifacts = rest; this.db.saveCheckLogs(item.id, logs); }
    this.db.finishWork(item.id, { status: r.status, summary: r.summary, artifacts: r.artifacts, costUsd: r.artifacts?.costUsd ?? null });
    const dd = this.db.decision(d.id);
    const outcome = r.artifacts?.outcome || null;
    // An objection made while the build ran: the result is kept on its branch and held, not marked
    // implemented, until the objection is withdrawn (settle) or the decision is reopened.
    const objector = dd.objectionBy ? (this.db.participant(dd.objectionBy)?.name ?? 'someone') : null;
    const held = !!objector && dd.status === 'authorized' && (r.status === 'completed' || r.status === 'simulated') && outcome !== 'empty';
    if (held) this.db.addEvent({ decisionId: d.id, version: d.version, event: 'built, held', from: 'authorized', to: 'authorized', who: 'room', note: `objection from ${objector} while building` });
    if (r.status === 'completed' && outcome === 'empty' && dd.status === 'authorized') { this.db.updateDecision({ ...dd, status: 'confirmed' }); this.db.addEvent({ decisionId: d.id, version: d.version, event: 'de-authorized', from: 'authorized', to: 'confirmed', who: 'room', note: 'the run changed nothing' }); }
    else if (held) { /* stays authorized */ }
    else if (r.status === 'completed' && dd.status === 'authorized') { this.db.updateDecision({ ...dd, status: 'implemented' }); this.db.addEvent({ decisionId: d.id, version: d.version, event: 'implemented', from: 'authorized', to: 'implemented', who: 'room', note: r.artifacts?.branch || '' }); }
    if (!held && r.status === 'simulated' && dd.status === 'authorized') { this.db.updateDecision({ ...dd, status: 'simulated' }); this.db.addEvent({ decisionId: d.id, version: d.version, event: 'simulated', from: 'authorized', to: 'simulated', who: 'room' }); }
    if (r.status === 'cancelled' && dd.status === 'authorized') { this.db.updateDecision({ ...dd, status: 'confirmed' }); this.db.addEvent({ decisionId: d.id, version: d.version, event: 'de-authorized', from: 'authorized', to: 'confirmed', who: 'room', note: 'stopped; authorize again to resume' }); }
    const a = r.artifacts || {};
    const links = [a.branch ? `branch ${a.branch}` : null, a.compareUrl ? `open a pull request: ${a.compareUrl}` : (a.pushed ? 'pushed' : (a.branch ? (a.hasRemote ? 'not pushed: the host can push it from the work card' : 'local branch, no remote') : null))].filter(Boolean).join(' · ');
    // The chat gets a few lines; the executor's full report stays in the build log.
    const firstLine = r.status === 'completed' ? String(r.summary || '').split('\n').map((l) => l.replace(/[*`#]/g, '').trim()).find(Boolean) || '' : '';
    const gist = firstLine.length > 220 ? `${firstLine.slice(0, 217)}...` : firstLine;
    const changed = String(a.diffstat || '').trim().split('\n').pop().trim();
    const now = this.db.decision(d.id).status;
    const done = r.status === 'completed' || r.status === 'simulated';
    const head = held ? `#${d.id} v${d.version} is built, but ${objector} objected while it was building. It is held, not marked implemented: withdraw the objection to accept it, or reopen the decision.`
      : r.status === 'completed' && outcome === 'empty' ? `#${d.id} v${d.version} ran and changed nothing. It is back to confirmed; the report in the build log, under Activity, says why.`
      : done && !['implemented', 'simulated'].includes(now) ? `#${d.id} v${d.version} is built, but the decision is now ${now}, so it is not marked implemented.`
      : r.status === 'completed' ? `#${d.id} v${d.version} ${prepared ? 'shown from the result prepared in advance (not built live just now).' : 'implemented.'}` : r.status === 'simulated' ? `#${d.id} v${d.version} simulated (stub executor).` : r.status === 'cancelled' ? `#${d.id} v${d.version} stopped; work in progress is on the branch.` : `#${d.id} v${d.version} failed: ${String(r.summary).split('\n')[0]}. The output is in the build log, under Activity; the host can try again.`;
    const proof = a.check && ['completed', 'failed'].includes(r.status) ? verdictLine(a.check) : '';
    this.post(`${head}${proof ? `\n${proof}` : ''}${links ? `\n${links}` : ''}${gist ? `\n${gist}` : ''}${changed ? `\n${changed}` : ''}${r.status === 'completed' && r.summary ? '\nThe full report is in the build log, under Activity.' : ''}`, { work: item.id, decision: d.id, result: r.status, artifacts: a });
    this.emit({ type: 'work', ...this.state() }); this.emit({ type: 'decisions_changed' });
    // AV-7: a built, checked change is started as a preview from its worktree. Not awaited: the queue moves on.
    if (r.status === 'completed' && outcome === 'built') this.preview(item.id);
  }

  // Start the updated app of a finished item, or start it again after it stopped or the room restarted.
  preview(workId) {
    const item = this.db.listWork().find((w) => w.id === workId);
    const a = item?.artifacts || {};
    const d = item && this.db.decision(item.decisionId);
    if (!this.previews || !this.previews.enabled || !item || !a.worktree) return false;
    const say = (text) => { this.db.appendProgress(item.id, text); this.emit({ type: 'work', ...this.state() }); };
    if (!existsSync(a.worktree)) { say('preview not available: its folder is gone'); return false; }
    say('starting preview');
    this.previews.start({ key: item.id, dir: a.worktree, sha: a.sha || null }).then((p) => {
      if (!p) return;
      say(p.status === 'ready' ? `preview ready at ${p.url}` : `preview not available: ${p.reason}`);
      if (p.status === 'ready') this.post(`#${d.id} v${d.version}: the updated app is running${a.sha ? ` (commit ${a.sha})` : ''}. Preview shows it beside the original.`, { work: item.id, decision: d.id, preview: p.url });
    }).catch((e) => { try { say(`preview not available: ${e.message}`); } catch { /* the room closed */ } });
    return true;
  }

  // An objection recorded while its decision is building (the rule: the build goes on, the result is held).
  objected(d, by) {
    if (!this.running || this.running.item.decisionId !== d.id) return false;
    this.post(`${by.name} objected to #${d.id} while it is building. The build continues; its result will be held, not marked implemented, until the objection is withdrawn or the decision is reopened. Anyone can stop the build.`, { work: this.running.item.id, decision: d.id });
    return true;
  }

  // After an objection is withdrawn: a result that was held becomes implemented.
  settle(decisionId) {
    const d = this.db.decision(decisionId);
    if (!d || d.status !== 'authorized' || d.objectionBy) return false;
    const w = this.db.listWork().filter((x) => x.decisionId === d.id && x.version === d.version).pop();
    if (!w || !['completed', 'simulated'].includes(w.status) || (w.artifacts || {}).outcome === 'empty') return false;
    const to = w.status === 'simulated' ? 'simulated' : 'implemented';
    this.db.updateDecision({ ...d, status: to });
    this.db.addEvent({ decisionId: d.id, version: d.version, event: to, from: 'authorized', to, who: 'room', note: 'objection withdrawn; the held result is accepted' });
    this.post(`#${d.id} v${d.version}: the objection is withdrawn, so the held result is accepted (${to}).`, { work: w.id, decision: d.id });
    this.emit({ type: 'work', ...this.state() }); this.emit({ type: 'decisions_changed' });
    return true;
  }

  brief() {
    try {
      const s = this.session();
      const b = s.repoConfig && s.repoConfig.brief;
      if (!b) return null;
      // A path to a file in the repo, or the brief itself written straight into .coroom.json.
      const file = /^[^\n]{1,200}$/.test(b) && !b.includes(' ') ? join(s.repo, b) : null;
      return file && existsSync(file) ? readFileSync(file, 'utf8').slice(0, 20000) : String(b).slice(0, 20000);
    } catch { return null; }
  }

  // Pushing leaves the machine and cannot be taken back, so it is never automatic: the host does it,
  // for a branch the room built and committed.
  push(workId, by) {
    const w = this.db.listWork().find((x) => x.id === workId);
    if (!w) throw new Error('unknown work item');
    const a = w.artifacts || {};
    if (!a.branch || !a.committed) throw new Error('nothing was committed for this item');
    if (a.pushed) throw new Error(`${a.branch} is already pushed`);
    const r = pushBranch({ repo: this.session().repo, branch: a.branch });
    this.db.setWorkArtifacts(w.id, { ...a, pushed: true, compareUrl: r.compareUrl });
    this.post(`${by.name} pushed ${a.branch}.${r.compareUrl ? ` Open a pull request: ${r.compareUrl}` : ''}`, { work: w.id, decision: w.decisionId });
    this.emit({ type: 'work', ...this.state() });
    return true;
  }

  // What closing would leave behind: branches the room built and committed that are still only on this machine.
  unpushed() { return this.db.listWork().filter((w) => (w.artifacts || {}).committed && !(w.artifacts || {}).pushed && (w.artifacts || {}).branch); }

  // 6.4: any human. Halts the running item; the queue stays frozen until a human resumes.
  stop(by) {
    this.frozen = true;
    if (this.running) { this.running.controller.abort(); this.post(`${by.name} stopped the work in progress; the queue is frozen until someone resumes it.`, { workStop: true }); }
    else this.post(`${by.name} froze the work queue; nothing runs until someone resumes it.`, { workStop: true });
    this.emit({ type: 'work', ...this.state() });
  }

  resume(by) {
    this.frozen = false;
    this.post(`${by.name} resumed the work queue.`, { workResume: true });
    this.emit({ type: 'work', ...this.state() });
    this.drain();
  }
}
