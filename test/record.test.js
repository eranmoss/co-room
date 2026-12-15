import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { openDb } from '../src/db.js';
import { buildRecord, writeRecordToRepo, writeMemoryNote, memoryDirFor } from '../src/record.js';
import { recordNew, act } from '../src/decisions.js';
import { createSession } from '../src/session.js';
import { startServer } from '../src/server.js';
import { fakeDriver } from '../src/facilitator/driver.js';
import { stubExecutor } from '../src/executor.js';

function repoWithCommit(dir) {
  execFileSync('git', ['init', '-q', '-b', 'master', dir]);
  writeFileSync(join(dir, 'README.md'), '# demo\n');
  execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', 'add', '-A']);
  execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'init']);
  return dir;
}
const g = (dir, args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();

function populated(repo) {
  const db = openDb(':memory:');
  db.createSession({ goal: 'Decide v1 storage', repo, policy: 'any', repoConfig: {}, joinToken: 'j', hostToken: 'h' });
  db.insertParticipant({ id: 'facilitator', name: 'facilitator', kind: 'agent', role: 'facilitator' });
  db.insertParticipant({ id: 'alex', name: 'Alex', kind: 'human', token: 't1', isHost: true });
  db.insertParticipant({ id: 'dana', name: 'Dana', kind: 'human', token: 't2' });
  db.setAuthority('alex');
  db.insertParticipant({ id: 'a_hub', name: 'hub', kind: 'agent', role: 'remote' });
  db.insertAgent({ participantId: 'a_hub', name: 'hub', cwd: 'remote:billing-api', role: 'answers for the hub', remote: true, owner: 'Sam' });
  const s1 = db.insertMessage({ participantId: 'dana', kind: 'human', text: 'one sqlite file per session' });
  const s2 = db.insertMessage({ participantId: 'alex', kind: 'human', text: 'agreed, one file per session' });
  const d1 = recordNew(db, { text: 'One SQLite file per session', type: 'BUILD', evidence: { proposerSeq: s1, supporters: [{ seq: s2, participantId: 'alex', quote: 'agreed' }], objectors: [], problems: [] }, tier: 'high', proposerId: 'dana' });
  act(db, db.participant('alex'), d1.id, 'confirm');
  act(db, db.participant('alex'), d1.id, 'authorize');
  db.updateDecision({ ...db.decision(d1.id), status: 'implemented' });
  const w = db.insertWork({ decisionId: d1.id, version: 1, by: 'alex' }); db.startWork(w); db.finishWork(w, { status: 'completed', summary: 'done', artifacts: { branch: 'room/x/1-v1', pushed: true, compareUrl: 'https://github.com/o/r/compare/room%2Fx%2F1-v1?expand=1' }, costUsd: 0.3 });
  const d2 = recordNew(db, { text: 'Maybe Postgres later', type: 'RECORD', evidence: { proposerSeq: s1, supporters: [], objectors: [], problems: [] }, tier: 'low', proposerId: 'dana' });
  act(db, db.participant('alex'), d2.id, 'park');
  db.setReview(d1.id, 'alex', 'yes'); db.setReview(d1.id, 'dana', 'yes');
  db.upsertBoard({ key: 'now', kind: 'now', title: 'Now', body: '', sections: { discussing: 'storage', options: '- one file\n- one db', evidence: 'none', agreed: '#1 confirmed', phase: 'confirmed' } }, null);
  db.upsertBoard({ key: 'structure', kind: 'structure', title: 'Storage today', body: 'one file per session', links: [{ label: 'db', path: 'src/db.js' }] }, null);
  db.upsertBoard({ key: 'diagram', kind: 'diagram', title: 'Flow', body: 'graph TD; A-->B' }, null);
  return db;
}

test('the record reads as a document: people, agents, where it ended, decisions with votes and branches, board, open questions', () => {
  const db = populated('/tmp/repo');
  const md = buildRecord(db, { sessionId: 'repo-abc-20260924-1000' });
  assert.match(md, /^# Co-work room record: Decide v1 storage/);
  assert.match(md, /- Alex \(host\)\n- Dana/);
  assert.match(md, /@hub \(agent, remote, Sam's, billing-api\): answers for the hub/);
  assert.match(md, /\*\*Agreed:\*\* #1 confirmed/);
  assert.match(md, /### Implemented\n\n- \*\*#1 v1\*\* \(BUILD, implemented\) One SQLite file per session\n  proposed by Dana; agreed by Alex · review: 2 yes, 0 no, 0 unsure\n  implemented on branch `room\/x\/1-v1` · \[open a pull request\]/);
  assert.match(md, /### Parked or rejected\n\n- \*\*#2 v1\*\* \(RECORD, parked\) Maybe Postgres later/);
  assert.match(md, /## Still open\n\n- Maybe Postgres later \(raised by Alex\)/);
  assert.match(md, /### Storage today \(structure\)\n\none file per session\n\nSources: `src\/db.js`/);
  assert.match(md, /```mermaid\ngraph TD; A-->B\n```/);
  assert.match(md, /- #1 v1: completed, \$0.30, `room\/x\/1-v1`/);
  db.close();
});

test('on close the record lands in the repo on a branch, never on master, and the repo memory gets a pointer', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rec-'));
  const repo = repoWithCommit(join(dir, 'repo'));
  const home = join(dir, 'home');
  try {
    const db = populated(repo);
    const r = writeRecordToRepo({ db, repo, sessionId: 'repo-abc-20260924-1000', root: join(dir, 'wt') });
    assert.equal(r.path, 'docs/coroom/repo-abc-20260924-1000.md');
    assert.equal(r.branch, 'room/repo-abc/record-v1');
    assert.equal(r.pushed, false);
    assert.match(g(repo, ['log', '--oneline', r.branch]), /room: session record repo-abc-20260924-1000/);
    assert.equal(g(repo, ['log', '--oneline', 'master']).split('\n').length, 1, 'master untouched');
    assert.ok(!existsSync(join(repo, 'docs')), 'live checkout untouched');
    assert.match(g(repo, ['show', `${r.branch}:${r.path}`]), /# Co-work room record: Decide v1 storage/);
    const r2 = writeRecordToRepo({ db, repo, sessionId: 'repo-abc-20260924-1000', root: join(dir, 'wt') });
    assert.equal(r2.branch, 'room/repo-abc/record-v2', 'a second close writes a second version');
    const n = writeMemoryNote({ db, repo, sessionId: 'repo-abc-20260924-1000', record: r, home });
    assert.equal(n.file, join(memoryDirFor(repo, home), 'coroom-sessions.md'));
    const note = readFileSync(n.file, 'utf8');
    assert.match(note, /^---\nname: coroom-sessions/);
    assert.match(note, /## \d{4}-\d{2}-\d{2} · Decide v1 storage \(repo-abc-20260924-1000\)\n\nRecord: `docs\/coroom\/repo-abc-20260924-1000.md` on branch `room\/repo-abc\/record-v1`/);
    assert.match(note, /- Implemented: #1 One SQLite file per session/);
    assert.match(note, /- Still open: Maybe Postgres later/);
    assert.match(readFileSync(n.index, 'utf8'), /\[Co-work room sessions\]\(coroom-sessions.md\)/);
    writeMemoryNote({ db, repo, sessionId: 'x', record: r, home });
    assert.equal((readFileSync(n.index, 'utf8').match(/coroom-sessions.md/g) || []).length, 1, 'the index pointer is added once');
    db.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('server: closing opens the review first; the host finishes; the record is written and announced', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'close-'));
  const repo = repoWithCommit(join(dir, 'repo'));
  const prevHome = process.env.HOME;
  try {
    const { db: setup, session } = createSession({ dbPath: join(dir, 's.db'), goal: 'g', repo, style: 'quiet' });
    setup.close();
    const { db, url, close } = await startServer({ dbPath: join(dir, 's.db'), port: 0, driver: fakeDriver({ candidates: [], answers: [], open_questions: [], contribution: { kind: 'none', text: '' }, board: [] }), executor: stubExecutor() });
    try {
      const host = await (await fetch(url + '/api/join', { method: 'POST', body: JSON.stringify({ hostToken: session.hostToken, name: 'Alex' }) })).json();
      const seq = db.insertMessage({ participantId: host.participant.id, kind: 'human', text: 'x' });
      const d = recordNew(db, { text: 'Use SQLite', type: 'RECORD', evidence: { proposerSeq: seq, supporters: [], objectors: [], problems: [] }, tier: 'high', proposerId: host.participant.id });
      const first = await (await fetch(url + '/api/close', { method: 'POST', body: JSON.stringify({ token: host.token }) })).json();
      assert.equal(first.review, true, 'first press opens the review');
      assert.equal(db.getSession().closedAt, null);
      const rv = await fetch(url + '/api/review', { method: 'POST', body: JSON.stringify({ token: host.token, votes: { [d.id]: 'yes', 999: 'no' } }) });
      assert.equal(rv.status, 200);
      assert.deepEqual(db.listReviews().map((r) => [r.decision_id, r.vote]), [[d.id, 'yes']]);
      process.env.HOME = join(dir, 'home');
      const done = await (await fetch(url + '/api/close', { method: 'POST', body: JSON.stringify({ token: host.token, reviewed: true }) })).json();
      assert.equal(done.ok, true);
      assert.ok(done.record, done.error);
      assert.match(done.record.path, /^docs\/coroom\/s\.md$/);
      assert.ok(db.getSession().closedAt);
      assert.match(g(repo, ['show', `${done.record.branch}:${done.record.path}`]), /Use SQLite/);
      assert.match(db.message(db.maxSeq()).text, /Record written to `docs\/coroom\/s\.md` on branch/);
    } finally { close(); }
  } finally { process.env.HOME = prevHome; rmSync(dir, { recursive: true, force: true }); }
});

test('the record is committed on close and pushed only when the host chose to push', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rec-push-'));
  const repo = repoWithCommit(join(dir, 'repo'));
  const remote = join(dir, 'remote.git');
  try {
    execFileSync('git', ['init', '-q', '--bare', remote]);
    execFileSync('git', ['-C', repo, 'remote', 'add', 'origin', remote]);
    const branches = () => execFileSync('git', ['-C', remote, 'branch', '--list'], { encoding: 'utf8' }).trim();
    const db = populated(repo);
    const kept = writeRecordToRepo({ db, repo, sessionId: 'repo-abc-20260924-1100', root: join(dir, 'wt') });
    assert.equal(kept.pushed, false);
    assert.equal(branches(), '', 'commit only is the default: the remote is untouched');
    assert.match(execFileSync('git', ['-C', repo, 'log', '--oneline', kept.branch], { encoding: 'utf8' }), /session record/);
    const sent = writeRecordToRepo({ db, repo, sessionId: 'repo-abc-20260924-1100', root: join(dir, 'wt'), push: true });
    assert.equal(sent.pushed, true);
    assert.match(branches(), /record/);
    db.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
