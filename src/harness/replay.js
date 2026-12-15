import { openDb } from '../db.js';
import { Facilitator } from '../facilitator/index.js';
import { postMessage } from '../session.js';

// Replay (section 8.3): feed a transcript to the real Facilitator on a virtual clock, so its own
// debounce, every-N trigger, serialized stamped passes and Medium ask run exactly as they do in a
// room, without waiting in real time. Model calls are real (or a test driver); only time is simulated.
//
// A pass that starts at virtual time T is in flight until T + latency. Transcript messages that fall
// inside that window are posted before the pass's result is applied, which is how "an objection lands
// while a pass is in flight" is reproduced deterministically.

class World {
  constructor(messages) {
    this.now = 0;
    this.timers = [];
    this.msgs = messages; // [{ at (ms), m }]
    this.cursor = 0;
    this.api = {
      setTimeout: (fn, ms) => { const h = { at: this.now + Math.max(0, ms || 0), fn, unref() {} }; this.timers.push(h); return h; },
      clearTimeout: (h) => { const i = this.timers.indexOf(h); if (i >= 0) this.timers.splice(i, 1); },
    };
  }

  // The next thing that happens at or before `limit`. A message and a timer due at the same instant:
  // the message goes first (in a room it would reset the timer).
  next(limit) {
    const msg = this.cursor < this.msgs.length ? this.msgs[this.cursor] : null;
    let timer = null;
    for (const h of this.timers) if (!timer || h.at < timer.at) timer = h;
    const mAt = msg ? msg.at : Infinity, tAt = timer ? timer.at : Infinity;
    if (Math.min(mAt, tAt) > limit) return null;
    if (mAt <= tAt) { this.cursor += 1; return { type: 'message', at: mAt, m: msg.m }; }
    this.api.clearTimeout(timer);
    return { type: 'timer', at: tAt, fn: timer.fn };
  }
}

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';

export async function replay({ name = 'transcript', messages, labels = {}, driver, dbPath = ':memory:', repo = '/harness', latencyMs = 15000, style = 'active', tailMs = 90000, facilitatorOptions = {}, onPass = null }) {
  const db = openDb(dbPath);
  if (db.getSession()) throw new Error(`${dbPath} already holds a session; a replay needs a fresh database`);
  db.createSession({ goal: labels.goal ?? '', repo, policy: 'any', repoConfig: {}, joinToken: 'harness', hostToken: 'harness' });
  db.setMeta('style', style);
  db.insertParticipant({ id: 'facilitator', name: 'facilitator', kind: 'agent', role: 'facilitator' });
  const people = new Map();
  for (const m of messages) {
    const key = `${m.kind}:${m.sender}`;
    if (people.has(key)) continue;
    const id = `${m.kind === 'human' ? 'h' : 'a'}_${slug(m.sender)}`;
    const firstHuman = m.kind === 'human' && ![...people.values()].some((p) => p.kind === 'human');
    db.insertParticipant({ id, name: m.sender, kind: m.kind, token: `harness-${id}`, isHost: firstHuman });
    if (firstHuman) db.setAuthority(id);
    people.set(key, db.participant(id));
  }

  const world = new World(messages.map((m) => ({ at: Math.round(m.t * 1000), m })));
  const idOfSeq = new Map();
  const seqOfId = new Map();
  const snapshots = [];
  const inflight = new Set();
  let f;

  const post = (m) => {
    const p = people.get(`${m.kind}:${m.sender}`);
    const { message } = postMessage(db, p, m.text);
    idOfSeq.set(message.seq, m.id);
    seqOfId.set(m.id, message.seq);
    f.onMessage(message);
  };
  // The transcript position a seq corresponds to: the last transcript message at or before it.
  const posOfSeq = (seq) => { let pos = 0; for (const [s, id] of idOfSeq) if (s <= seq && id > pos) pos = id; return pos; };

  const fire = (ev) => { world.now = ev.at; if (ev.type === 'message') post(ev.m); else ev.fn(); };
  const drainInFlight = (limit) => { for (let ev; (ev = world.next(limit));) fire(ev); world.now = Math.max(world.now, limit); };
  const settle = async () => { while (inflight.size) await Promise.allSettled([...inflight]); };
  const drain = async (limit) => {
    for (let ev; (ev = world.next(limit));) { fire(ev); await settle(); }
    world.now = Math.max(world.now, limit);
  };

  const timed = {
    kind: driver.kind,
    calls: driver.calls,
    async run(req) {
      const start = world.now;
      const r = await driver.run(req);
      drainInFlight(start + (latencyMs === 'real' ? (r.durationMs ?? 0) : latencyMs));
      return r;
    },
  };

  f = new Facilitator({
    db, driver: timed,
    options: { sessionId: `harness ${name}`, ...facilitatorOptions, timers: world.api },
    post: (text, ref) => { db.insertMessage({ participantId: 'facilitator', kind: 'agent', text, ref: ref ?? null }); },
    emit: () => {},
  });

  const snapshot = () => {
    const pass = db.lastPass();
    if (!pass || !pass.finished_at || (snapshots.length && snapshots[snapshots.length - 1].passId === pass.id)) return;
    const s = {
      passId: pass.id, trigger: pass.trigger, at: world.now / 1000, pos: posOfSeq(pass.to_seq), error: pass.error ?? null,
      entries: db.listDecisions().map((d) => ({ id: d.id, status: d.status, confidence: d.confidence, disputed: !!d.evidence.disputed })),
    };
    snapshots.push(s);
    if (onPass) onPass(s);
  };
  const runPass = f.runPass.bind(f);
  f.runPass = (...a) => {
    const p = runPass(...a).then((out) => { snapshot(); return out; });
    inflight.add(p);
    p.then(() => inflight.delete(p), () => inflight.delete(p));
    return p;
  };

  const lastAt = world.msgs.length ? world.msgs[world.msgs.length - 1].at : 0;
  await drain(lastAt + tailMs);
  // The room's own catch-up (6.2) would evaluate anything still unseen before acting; so does the replay.
  if (f.lastSeenSeq < db.maxSeq()) { await f.runPass('harness catch-up'); await settle(); await drain(world.now + tailMs); }
  f.stop();

  const idsOf = (list) => (list ?? []).map((x) => idOfSeq.get(x.seq)).filter((x) => x != null);
  const entries = db.listDecisions().map((d) => ({
    id: d.id, version: d.version, text: d.text, type: d.type, status: d.status, confidence: d.confidence,
    disputed: !!d.evidence.disputed, asked: d.asked, modelConfidence: d.evidence.modelConfidence ?? null, problems: d.evidence.problems ?? [],
    cited: { proposer: idOfSeq.get(d.evidence.proposerSeq) ?? null, supporters: idsOf(d.evidence.supporters), objectors: idsOf(d.evidence.objectors) },
    history: snapshots.map((s) => ({ pos: s.pos, ...(s.entries.find((e) => e.id === d.id) ?? { status: null }) })).filter((h) => h.status),
  }));
  const said = db.messagesAfter(0, 100000).filter((m) => m.participantId === 'facilitator' && !m.system);
  const kindOf = (m) => { const r = m.ref || {}; return r.ask ? 'ask' : r.notice ? 'notice' : r.contribution ? `contribution:${r.contribution}` : r.answerTo != null ? 'answer' : 'other'; };
  const facilitatorMessages = said.map((m) => ({ seq: m.seq, after: posOfSeq(m.seq), kind: kindOf(m), text: m.text }));
  const passes = db.raw.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(cost_usd), 0) AS cost, COALESCE(SUM(CASE WHEN error IS NOT NULL THEN 1 ELSE 0 END), 0) AS errors FROM passes').get();
  const errors = db.raw.prepare('SELECT error FROM passes WHERE error IS NOT NULL').all().map((r) => r.error);
  // Claude Code reports a resumed conversation's cost as a running total, so adding the passes up
  // counts the early ones many times over. Where a conversation's figures only ever rise, the last
  // one is its cost; otherwise they are per call and are summed.
  const bySession = new Map();
  for (const r of db.raw.prepare('SELECT agent_session_id AS sid, cost_usd AS c FROM passes WHERE cost_usd IS NOT NULL ORDER BY id').all()) { if (!bySession.has(r.sid)) bySession.set(r.sid, []); bySession.get(r.sid).push(r.c); }
  let cost = 0;
  for (const cs of bySession.values()) cost += cs.length > 1 && cs.every((c, i) => i === 0 || c >= cs[i - 1]) ? cs[cs.length - 1] : cs.reduce((x, y) => x + y, 0);
  const result = {
    name, entries, snapshots, facilitatorMessages,
    openQuestions: db.openQuestions().map((q) => q.text),
    passes: passes.n, passErrors: passes.errors, errors, costUsd: Math.round(cost * 1000) / 1000, costAsSummedByTheRoomUsd: Math.round(passes.cost * 1000) / 1000,
    messages: { total: messages.length, human: messages.filter((m) => m.kind === 'human').length },
    lastPos: messages.length ? messages[messages.length - 1].id : 0,
  };
  db.close();
  return result;
}
