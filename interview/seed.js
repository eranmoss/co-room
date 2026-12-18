import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createSession } from '../src/session.js';
import { validateEvidence, recordNew } from '../src/decisions.js';
import { GOAL, PEOPLE, NOTE, MESSAGES, DECISIONS } from './scenario.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = join(HERE, 'app');
const ROOT = join(homedir(), '.coroom');
const PREPARED_NOTE = 'This result was built by the room in an earlier run of the same decision and kept. It was not built live just now. Its check was run again now, on this copy.';
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);

// A reset is a new copy, never a delete: each run gets its own repo, database and branches.
export function prepare({ root = ROOT, id = `interview-${stamp()}` } = {}) {
  const repo = join(root, 'interview', id, 'on-call-triage');
  const dbPath = join(root, 'sessions', `${id}.db`);
  if (existsSync(dirname(repo)) || existsSync(dbPath)) throw new Error(`${id} already exists; wait a second and start again`);
  mkdirSync(repo, { recursive: true });
  mkdirSync(dirname(dbPath), { recursive: true });
  cpSync(APP, repo, { recursive: true });
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { stdio: ['ignore', 'ignore', 'pipe'] });
  git('init', '-q', '-b', 'main');
  // Its own identity, so commits made on screen never carry the host's.
  git('config', 'user.name', 'co-room demo'); git('config', 'user.email', 'demo@example.com');
  git('add', '-A'); git('commit', '-q', '-m', 'On-Call Triage: sample app');
  const { db } = createSession({ dbPath, goal: GOAL, repo });
  seed(db);
  db.close();
  return { id, repo, dbPath };
}

// The latest interview room on this machine, to bring back after the terminal or the machine went down.
export function latest({ root = ROOT } = {}) {
  const dir = join(root, 'sessions');
  const id = (existsSync(dir) ? readdirSync(dir) : []).filter((f) => /^interview-.*\.db$/.test(f)).sort().pop();
  return id ? { id: id.replace(/\.db$/, ''), dbPath: join(dir, id) } : null;
}

export function seed(db) {
  db.transaction(() => {
    for (const p of PEOPLE) db.insertParticipant({ id: `h_sample_${p.key}`, name: p.name, kind: 'human', isHost: false, role: 'sample' });
    db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: NOTE, system: true });
    const seq = {};
    for (const m of MESSAGES) seq[m.key] = db.insertMessage({ participantId: `h_sample_${m.by}`, kind: 'human', text: m.text });
    const prepared = {};
    for (const d of DECISIONS) {
      const { evidence, tier, proposerId } = validateEvidence(db, { proposer_seq: seq[d.proposer], supporters: d.supporters.map((s) => ({ seq: seq[s.message], quote: s.quote })), model_confidence: 'high', acceptance: d.acceptance }, { maxSeq: db.maxSeq() });
      if (tier !== 'high') throw new Error(`scenario decision "${d.key}" has weak evidence: ${evidence.problems.join('; ') || tier}`);
      const made = recordNew(db, { text: d.text, type: 'BUILD', evidence, tier, proposerId });
      prepared[made.id] = { version: made.version, patch: readFileSync(join(HERE, 'prepared', `${d.key}.patch`), 'utf8'), note: PREPARED_NOTE };
    }
    db.setMeta('prepared', prepared);   // a known-good result of each, to show if a live build fails
    // The facilitator starts after the sample conversation, so it does not detect the same decisions again.
    db.setMeta('facilitator_last_seq', db.maxSeq());
  });
}
