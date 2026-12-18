import { makeDriver } from './providers/index.js';
import { existsSync, mkdirSync, appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Invited specialist agents (section 4). An invited agent is Claude Code started in a folder of the
// host's choosing, usually another repo, with a role prompt. It speaks only when addressed with
// @name (4.2), enforced here in the router, not in the prompt. Agent-to-agent addressing is allowed
// one hop from a human-originated message (4.3). Agents never count as support (5.4: the decision
// log ignores agent messages structurally).

export const REPLY_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    text: { type: 'string', description: 'your reply to the room, brief, with file references when you cite your repository' },
    remember: { type: 'string', description: 'one line worth keeping in your memory file for later calls and later sessions; empty if nothing' },
  },
  required: ['text', 'remember'],
};

// An assignment (a review someone asked an agent for) comes back as a short result, findings and tests.
export const REVIEW_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    text: { type: 'string', description: 'the verdict in one or two plain sentences a non-engineer can follow: is the change sound, and the one thing to watch. No code.' },
    findings: { type: 'array', maxItems: 3, items: { type: 'string', description: 'one concrete risk or edge case in ONE sentence, most important first, with a file reference when you have one' } },
    tests: { type: 'array', maxItems: 3, items: { type: 'string', description: 'one test that would prove the change works, in ONE short sentence naming the case it covers' } },
    remember: { type: 'string', description: 'one line worth keeping in your memory file; empty if nothing' },
  },
  required: ['text', 'findings', 'tests', 'remember'],
};

// Second pass over a review: each finding is checked against the code before people see it.
export const VERIFY_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    verdicts: { type: 'array', items: { type: 'object', additionalProperties: false, properties: {
      index: { type: 'integer', description: 'the number of the finding, starting at 1' },
      real: { type: 'boolean', description: 'true only if you re-read the code and the finding holds' },
      label: { type: 'string', enum: ['important', 'nit', 'pre-existing'], description: 'important: it changes what should be built. nit: true but minor. pre-existing: true, but already so before this change' },
    }, required: ['index', 'real', 'label'] } },
  },
  required: ['verdicts'],
};

export function verifyPrompt({ findings }) {
  return `Before people see your review, check it. For each finding below, open the code again and try to prove it WRONG. Keep it only if it survives.

${findings.map((f, i) => `${i + 1}. ${f}`).join('\n')}

Answer in the schema: one verdict per finding, with real=false for anything you could not confirm in the code.`;
}

const LABELS = { important: 'Important', nit: 'Nit', 'pre-existing': 'Pre-existing' };
// Apply verdicts to findings. Without usable verdicts the findings are kept as they are, marked unverified.
export function applyVerdicts(findings, verdicts) {
  if (!Array.isArray(verdicts) || !verdicts.length) return { findings, dropped: 0, verified: false };
  const by = new Map(verdicts.filter((v) => v && Number.isInteger(v.index)).map((v) => [v.index, v]));
  if (!by.size) return { findings, dropped: 0, verified: false };
  const order = { important: 0, nit: 1, 'pre-existing': 2 };
  const kept = findings.map((f, i) => ({ f, v: by.get(i + 1) })).filter((x) => !x.v || x.v.real !== false)
    .sort((a, b) => (order[a.v?.label] ?? 0) - (order[b.v?.label] ?? 0))
    .map((x) => (x.v && LABELS[x.v.label] ? `${LABELS[x.v.label]}: ${x.f}` : x.f));
  return { findings: kept, dropped: findings.length - kept.length, verified: true };
}

export function assignmentPrompt({ name, task, source }) {
  return `ASSIGNED TO YOU (@${name}): ${task}

WHAT IT IS ABOUT:
${source}

This is a review. Read what you need in your folder; do not edit anything: a change is made only by the room's executor after a person confirms and the host authorizes. People read your answer during a live call: at most three findings and three tests, one sentence each, the most important first, and only what changes what gets built. Reply in the schema.`;
}

export function memoryPath(filesDir, name) { return join(filesDir, `memory-${name}.md`); }

export function agentSystemPrompt({ name, role, cwd, goal, decisions, now = null, memoryFile = null }) {
  const log = decisions.length ? decisions.map((d) => `#${d.id} v${d.version} [${d.status}] ${d.type}: ${d.text}`).join('\n') : '(none yet)';
  const where = now && now.sections ? `\nWhere the discussion is (the facilitator's summary):\n- discussing: ${now.sections.discussing || '-'}\n- options: ${(now.sections.options || '-').replace(/\n/g, ' ')}\n- evidence needed: ${now.sections.evidence || '-'}\n- agreed: ${now.sections.agreed || 'nothing yet'}\n` : '';
  return `You are "${name}", an invited specialist agent in a co-work room. You are a coding agent running in ${cwd}; that folder is what you know and speak for.
Your role, as the host described it: ${role}
Session goal: ${goal || '(not set yet)'}

Rules:
- You reply only when addressed as @${name}; the room enforces this. Reply to what was asked, briefly, from what you can read in your folder, with file references. Say "I don't know" when you don't.
- You may address another agent once with @theirname if their repository holds the answer; the room stops the chain after one hop.
- You have a voice and no vote: your agreement never counts toward a decision, and you never confirm or authorize anything. Give your view plainly when asked.
- You never write to a repository from this room, but the room can: a change becomes a BUILD decision card that a person confirms and the host authorizes; the room's executor then makes it in a branch with a pull request. When asked to change something, describe the exact edit and point to that path instead of stopping at "I can't".
${memoryFile ? `- Your memory from earlier in this room is the file ${memoryFile}. Read it when a question might touch something you already looked at; the room appends to it after each of your answers. Put anything worth keeping in "remember".` : ''}

Confirmed and pending decisions in the room:
${log}
${where}
Answer ONLY in the JSON schema you were given.`;
}

export function agentPrompt({ name, recent, message, participants, full = false }) {
  const who = (pid) => participants.get(pid)?.name ?? pid;
  const ctx = recent.map((m) => `[${m.seq}] ${who(m.participantId)} (${m.kind}): ${m.text}`).join('\n');
  return `${full ? 'THE CONVERSATION SO FAR' : 'RECENT CONVERSATION'} (for context; you were not asked about all of it):
${ctx}

ADDRESSED TO YOU (@${name}), by ${who(message.participantId)} (${message.kind}):
[${message.seq}] ${message.text}

Reply in the schema.`;
}

export class AgentRouter {
  constructor({ db, post, emit, makeDriver: mk = (a) => makeDriver(a.provider, { cwd: a.cwd }), recentN = 10, filesDir = null, ask = null, askTimeoutMs = 180000 }) {
    this.db = db;
    this.filesDir = filesDir;
    this.ask = ask;            // (participantId, payload) -> Promise<{text, costUsd} | {error}> for remote agents
    this.askTimeoutMs = askTimeoutMs;
    this.post = post;   // (agentParticipantId, text, ref) -> posts as that agent
    this.emit = emit;
    this.makeDriver = mk;
    this.recentN = recentN;
    this.busy = new Set();
  }

  // Which active invited agents does this text address? Longest names first so "@hub-agent" beats "@hub".
  addressed(text) {
    const agents = this.db.listAgents().filter((a) => !a.dismissedAt);
    const hits = [];
    for (const a of agents.sort((x, y) => y.name.length - x.name.length)) {
      const re = new RegExp(`(^|[^A-Za-z0-9_])@${escapeRe(a.name)}(?![A-Za-z0-9_-])`, 'i');
      if (re.test(text)) hits.push(a);
    }
    return hits;
  }

  // Called for every message. hops: 0 for a human message, 1 for an agent reply that a human message caused.
  async onMessage(m, { hops = 0 } = {}) {
    if (m.excluded || m.system) return [];
    if (m.kind === 'agent' && hops >= 2) return [];           // 4.3: a human's message (hop 0) may trigger an agent (hop 1) which may trigger one more (hop 2); that one's reply triggers nothing
    const targets = this.addressed(m.text).filter((a) => a.participantId !== m.participantId);
    const replies = [];
    for (const a of targets) {
      if (this.busy.has(a.participantId)) continue;
      this.busy.add(a.participantId);
      this.emit({ type: 'agent', name: a.name, running: true });
      try {
        const reply = await this.run(a, m);
        if (reply) replies.push(reply);
      } finally {
        this.busy.delete(a.participantId);
        this.emit({ type: 'agent', name: a.name, running: false });
      }
    }
    // An agent's reply may address one more agent, once (hops+1 stops there).
    for (const r of replies) await this.onMessage(r, { hops: hops + 1 });
    return replies;
  }

  async run(a, m) {
    const session = this.db.getSession();
    const participants = new Map(this.db.listParticipants().map((p) => [p.id, p]));
    const full = a.context === 'full';
    const recent = (full ? this.db.messagesBetween(0, m.seq - 1) : this.db.messagesBetween(Math.max(0, m.seq - this.recentN - 1), m.seq - 1)).filter((x) => !x.excluded && !x.system);
    const now = this.db.listBoard().find((c) => c.key === 'now') || null;
    const t0 = Date.now();
    const appendSystem = agentSystemPrompt({ name: a.name, role: a.role, cwd: a.remote ? `a remote machine (${a.cwd.replace(/^remote:/, '')})` : a.cwd, goal: session.goal, decisions: this.db.listDecisions().filter((d) => !['rejected', 'parked'].includes(d.status)), now, memoryFile: null });
    const prompt = (a.sessionId ? '' : `Co-work room on ${session.repo.split('/').filter(Boolean).pop()}: ${session.goal || 'no goal yet'} (you are @${a.name})\n\n`) + agentPrompt({ name: a.name, recent, message: m, participants, full });
    if (a.remote) {
      // The agent is someone else's Claude Code, somewhere else: send the assembled question, await the answer.
      if (!this.ask) { this.post(a.participantId, `(${a.name} is a remote agent and this room has no way to reach it)`, { agentError: true, answerTo: m.seq }); return null; }
      let r;
      try { r = await withTimeout(this.ask(a.participantId, { prompt, appendSystem, schema: REPLY_SCHEMA, question: m.text, by: participants.get(m.participantId)?.name ?? m.participantId }), this.askTimeoutMs); }
      catch (e) { r = { error: e.message }; }
      this.db.recordAgentRun({ agentId: a.participantId, seq: m.seq, ok: !r.error, costUsd: r.costUsd ?? null, remote: true, durationMs: Date.now() - t0, error: r.error ?? null });
      if (r.error) { this.post(a.participantId, `(${a.name} could not answer: ${r.error})`, { agentError: true, answerTo: m.seq }); return null; }
      const text = String(r.text ?? '').trim();
      if (!text) return null;
      const seq = this.post(a.participantId, text, { answerTo: m.seq, agent: a.name });
      return this.db.message(seq);
    }
    const driver = this.makeDriver(a);
    const memFile = this.filesDir ? memoryPath(this.filesDir, a.name) : null;
    const r = await driver.run({
      prompt: agentPrompt({ name: a.name, recent, message: m, participants, full }),
      schema: REPLY_SCHEMA,
      resume: a.sessionId,
      appendSystem: agentSystemPrompt({ name: a.name, role: a.role, cwd: a.cwd, goal: session.goal, decisions: this.db.listDecisions().filter((d) => !['rejected', 'parked'].includes(d.status)), now, memoryFile: memFile && existsSync(memFile) ? memFile : null }),
      extraArgs: this.filesDir ? ['--add-dir', this.filesDir] : [],
    });
    this.db.recordAgentRun({ agentId: a.participantId, seq: m.seq, ok: r.ok, costUsd: r.costUsd ?? null, sessionId: r.sessionId, durationMs: r.durationMs ?? (Date.now() - t0), error: r.ok ? null : r.error });
    if (!r.ok) { this.post(a.participantId, `(${a.name} could not answer: ${r.error})`, { agentError: true, answerTo: m.seq }); return null; }
    if (r.sessionId) this.db.setAgentSession(a.participantId, r.sessionId);
    const text = (r.output && r.output.text) ? String(r.output.text).trim() : '';
    if (!text) return null;
    const seq = this.post(a.participantId, text, { answerTo: m.seq, agent: a.name });
    if (memFile) this.remember(a, memFile, { asker: participants.get(m.participantId)?.name ?? m.participantId, question: m.text, answer: text, note: r.output && r.output.remember ? String(r.output.remember).trim() : '' });
    return this.db.message(seq);
  }

  // Run one assignment with one agent. Returns { ok, text, findings, tests, error, seq } and posts the result to the room.
  async assign(a, { id, task, source, by }) {
    if (this.busy.has(a.participantId)) return { ok: false, error: `@${a.name} is busy; try again when it has answered` };
    this.busy.add(a.participantId);
    this.emit({ type: 'agent', name: a.name, running: true });
    const t0 = Date.now();
    try {
      const session = this.db.getSession();
      const now = this.db.listBoard().find((c) => c.key === 'now') || null;
      const decisions = this.db.listDecisions().filter((d) => !['rejected', 'parked'].includes(d.status));
      const prompt = (a.sessionId ? '' : `Co-work room on ${session.repo.split('/').filter(Boolean).pop()}: ${session.goal || 'no goal yet'} (you are @${a.name})\n\n`) + assignmentPrompt({ name: a.name, task, source });
      const list = (xs) => (Array.isArray(xs) ? xs.map((x) => String(x).trim()).filter(Boolean).slice(0, 3) : []);
      let out;
      if (a.remote) {
        if (!this.ask) return { ok: false, error: 'this room has no way to reach a remote agent' };
        let r;
        try { r = await withTimeout(this.ask(a.participantId, { prompt, appendSystem: agentSystemPrompt({ name: a.name, role: a.role, cwd: `a remote machine (${a.cwd.replace(/^remote:/, '')})`, goal: session.goal, decisions, now, memoryFile: null }), schema: REPLY_SCHEMA, question: task, by }), this.askTimeoutMs); }
        catch (e) { r = { error: e.message }; }
        this.db.recordAgentRun({ agentId: a.participantId, seq: null, ok: !r.error, costUsd: r.costUsd ?? null, remote: true, durationMs: Date.now() - t0, error: r.error ?? null });
        if (r.error) return { ok: false, error: r.error };
        out = { text: String(r.text ?? '').trim(), findings: [], tests: [] };
      } else {
        const memFile = this.filesDir ? memoryPath(this.filesDir, a.name) : null;
        const r = await this.makeDriver(a).run({ prompt, schema: REVIEW_SCHEMA, resume: a.sessionId, appendSystem: agentSystemPrompt({ name: a.name, role: a.role, cwd: a.cwd, goal: session.goal, decisions, now, memoryFile: memFile && existsSync(memFile) ? memFile : null }), extraArgs: this.filesDir ? ['--add-dir', this.filesDir] : [] });
        this.db.recordAgentRun({ agentId: a.participantId, seq: null, ok: r.ok, costUsd: r.costUsd ?? null, sessionId: r.sessionId, durationMs: r.durationMs ?? (Date.now() - t0), error: r.ok ? null : r.error });
        if (!r.ok) return { ok: false, error: r.error };
        if (r.sessionId) this.db.setAgentSession(a.participantId, r.sessionId);
        const o = r.output || {};
        out = { text: String(o.text ?? '').trim(), findings: list(o.findings), tests: list(o.tests) };
        // Verify before posting: the same agent re-reads the code for each finding; unconfirmed ones are dropped.
        if (out.findings.length) {
          let v = null;
          try { v = await this.makeDriver(a).run({ prompt: verifyPrompt({ findings: out.findings }), schema: VERIFY_SCHEMA, resume: r.sessionId || a.sessionId, appendSystem: null, extraArgs: this.filesDir ? ['--add-dir', this.filesDir] : [] }); } catch { v = null; }
          if (v) this.db.recordAgentRun({ agentId: a.participantId, seq: null, ok: v.ok, costUsd: v.costUsd ?? null, sessionId: v.sessionId, durationMs: v.durationMs ?? null, error: v.ok ? null : v.error });
          Object.assign(out, applyVerdicts(out.findings, v && v.ok && v.output ? v.output.verdicts : null));
        }
        if (memFile && out.text) this.remember(a, memFile, { asker: by, question: task, answer: out.text, note: o.remember ? String(o.remember).trim() : '' });
      }
      if (!out.text && !out.findings.length && !out.dropped) return { ok: false, error: 'the agent returned nothing' };
      // The conversation gets the verdict and the first finding; the rest is under Reviews.
      const n = (k, word) => (k ? `${k} ${word}${k === 1 ? '' : 's'}` : '');
      const more = [n(out.findings.length, 'finding'), n(out.tests.length, 'test')].filter(Boolean).join(' and ');
      const body = [out.text, out.findings.length ? `Main finding: ${out.findings[0]}` : '', more ? `${more} under Reviews.` : '', out.dropped ? `${out.dropped} finding${out.dropped === 1 ? '' : 's'} dropped: not confirmed on a second read.` : ''].filter(Boolean).join('\n');
      const seq = this.post(a.participantId, body, { assignment: id, agent: a.name });
      return { ok: true, ...out, seq };
    } catch (e) {
      return { ok: false, error: e.message };
    } finally {
      this.busy.delete(a.participantId);
      this.emit({ type: 'agent', name: a.name, running: false });
    }
  }

  // The agent's memory file: what it was asked, what it said, what it chose to keep. Plain Markdown,
  // beside the session, readable by people and by the agent on its next call.
  remember(a, file, { asker, question, answer, note }) {
    try {
      mkdirSync(this.filesDir, { recursive: true });
      if (!existsSync(file)) writeFileSync(file, `# Memory of @${a.name} in this room\n\nRole: ${a.role}\nRuns in: ${a.cwd}\n`);
      const clip = (t, n) => { const s = String(t).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
      appendFileSync(file, `\n## ${new Date().toISOString().slice(0, 16).replace('T', ' ')} asked by ${asker}\nQ: ${clip(question, 400)}\nA: ${clip(answer, 900)}\n${note ? `Remember: ${clip(note, 300)}\n` : ''}`);
    } catch { /* memory is best effort */ }
  }
}

export function readMemory(filesDir, name) {
  const f = memoryPath(filesDir, name);
  return existsSync(f) ? readFileSync(f, 'utf8') : null;
}

function withTimeout(p, ms) { return new Promise((res, rej) => { const t = setTimeout(() => rej(new Error(`no answer within ${Math.round(ms / 1000)}s; is the agent's machine awake?`)), ms); p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); }); }); }

function escapeRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
