import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';

// The detection corpus (section 8.1, 8.2). A transcript is <name>.jsonl, one message per line:
//   { "id": 1, "t": 0, "sender": "Dana", "kind": "human", "text": "..." }
// id is the message's number in the transcript (labels point at it), t is seconds from the start.
// Its labels are <name>.labels.json: what a human reader says was decided (decisions, each with the
// message that made it one and, if it was taken back, the message that reversed it), what was proposed
// and not decided (not_decided), and what a careful reader could log either way (optional).
export const SETS = ['tuning', 'heldout'];
export const NOT_DECIDED_KINDS = ['musing', 'silence', 'agent-only', 'objection', 'withdrawn', 'conditional', 'parked', 'sarcasm', 'question', 'other'];

export function parseTranscript(text, name = 'transcript') {
  const messages = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    let m;
    try { m = JSON.parse(line); } catch (e) { throw new Error(`${name}: line ${i + 1} is not JSON: ${e.message}`); }
    messages.push(m);
  }
  return messages;
}

// Every problem is returned, not just the first: a label file with one bad id usually has several.
export function validate(name, messages, labels) {
  const problems = [];
  const bad = (msg) => problems.push(`${name}: ${msg}`);
  const byId = new Map();
  let lastId = 0, lastT = 0;
  for (const m of messages) {
    if (!Number.isInteger(m.id) || m.id <= lastId) bad(`message ids must be increasing integers (saw ${m.id} after ${lastId})`);
    if (typeof m.t !== 'number' || m.t < lastT) bad(`message ${m.id}: t must not go backwards (${m.t} after ${lastT})`);
    if (!['human', 'agent'].includes(m.kind)) bad(`message ${m.id}: kind must be human or agent`);
    if (!m.sender || typeof m.sender !== 'string') bad(`message ${m.id}: sender is required`);
    if (!m.text || typeof m.text !== 'string') bad(`message ${m.id}: text is required`);
    if (/^facilitator$/i.test(m.sender ?? '')) bad(`message ${m.id}: the facilitator is the thing under test; its messages do not belong in a transcript`);
    byId.set(m.id, m);
    lastId = Number.isInteger(m.id) ? m.id : lastId;
    lastT = typeof m.t === 'number' ? m.t : lastT;
  }
  if (!messages.length) bad('no messages');
  if (!labels) { bad('no label file'); return problems; }
  if (!SETS.includes(labels.set)) bad(`labels.set must be one of ${SETS.join(', ')}`);
  if (!['scripted', 'real'].includes(labels.source)) bad('labels.source must be scripted or real');
  if (!labels.goal) bad('labels.goal is required (the session goal the facilitator is given)');
  const keys = new Set();
  const human = (id, where) => {
    const m = byId.get(id);
    if (!m) bad(`${where}: message ${id} does not exist`);
    else if (m.kind !== 'human') bad(`${where}: message ${id} is not a human message`);
    else if (m.excluded) bad(`${where}: message ${id} is excluded from AI context`);
  };
  const item = (it, where) => {
    if (!it.key || keys.has(it.key)) bad(`${where}: key is required and must be unique (${it.key})`);
    keys.add(it.key);
    if (!it.text) bad(`${where}: text is required`);
    if (!Array.isArray(it.messages) || !it.messages.length) bad(`${where}: messages (the ids that are about this item) is required`);
    for (const id of it.messages ?? []) human(id, where);
  };
  for (const d of labels.decisions ?? []) {
    const where = `decision ${d.key}`;
    item(d, where);
    if (!['RECORD', 'BUILD'].includes(d.type)) bad(`${where}: type must be RECORD or BUILD`);
    if (!Number.isInteger(d.agreed_at)) bad(`${where}: agreed_at (the message that made it a decision) is required`);
    else { human(d.agreed_at, where); if (!(d.messages ?? []).includes(d.agreed_at)) bad(`${where}: agreed_at must be one of its messages`); }
    if (d.reversed_at != null) {
      if (!Number.isInteger(d.reversed_at) || d.reversed_at <= d.agreed_at) bad(`${where}: reversed_at must come after agreed_at`);
      else human(d.reversed_at, where);
    }
  }
  for (const n of labels.not_decided ?? []) {
    const where = `not_decided ${n.key}`;
    item(n, where);
    if (!NOT_DECIDED_KINDS.includes(n.kind)) bad(`${where}: kind must be one of ${NOT_DECIDED_KINDS.join(', ')}`);
  }
  // optional: things a careful reader could log or not (an agreement to defer, grudging assent). An
  // entry that matches one is neither a hit nor a failure.
  for (const x of labels.optional ?? []) item(x, `optional ${x.key}`);
  return problems;
}

export function loadOne(dir, name) {
  const tPath = join(dir, `${name}.jsonl`);
  const lPath = join(dir, `${name}.labels.json`);
  if (!existsSync(tPath)) throw new Error(`no transcript ${tPath}`);
  const messages = parseTranscript(readFileSync(tPath, 'utf8'), name);
  let labels = null;
  if (existsSync(lPath)) {
    try { labels = JSON.parse(readFileSync(lPath, 'utf8')); } catch (e) { throw new Error(`${name}.labels.json is not JSON: ${e.message}`); }
  }
  return { name, messages, labels, problems: validate(name, messages, labels) };
}

export function listNames(dir) {
  return readdirSync(dir).filter((f) => f.endsWith('.jsonl')).map((f) => basename(f, '.jsonl')).sort();
}

export function loadCorpus(dir, { names = null, set = 'all' } = {}) {
  const all = (names && names.length ? names : listNames(dir)).map((n) => loadOne(dir, n));
  return set === 'all' ? all : all.filter((c) => c.labels && c.labels.set === set);
}
