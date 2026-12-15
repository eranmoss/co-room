import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, existsSync, readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { createWorktree, removeWorktree, createExecutor, stubExecutor, createdThisRun, executionPrompt } from '../src/executor.js';
import { fakeStream, describeTool } from '../src/facilitator/stream.js';
import { openDb } from '../src/db.js';
import { WorkQueue } from '../src/queue.js';
import { recordNew, act } from '../src/decisions.js';
import { createSession, join as joinRoom } from '../src/session.js';
import { startServer } from '../src/server.js';
import { fakeDriver } from '../src/facilitator/driver.js';
import WebSocket from 'ws';

function repoWithCommit(dir) {
  execFileSync('git', ['init', '-q', '-b', 'master', dir]);
  writeFileSync(join(dir, 'README.md'), '# demo\n');
  execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', 'add', '-A']);
  execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'init']);
  return dir;
}
const g = (dir, args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();

test('H7/H9: worktrees only under the room root, never the live checkout; removal only of what this run made, near miss refused', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wt-'));
  const repo = repoWithCommit(join(dir, 'repo'));
  const root = join(dir, 'worktrees');
  try {
    assert.throws(() => createWorktree({ repo, sessionId: 's1', decisionId: 1, version: 1, root: repo }), /outside the room's worktree root|live checkout/);
    const wt = createWorktree({ repo, sessionId: 's1', decisionId: 1, version: 1, root });
    assert.ok(wt.dir.startsWith(root + '/'));
    assert.equal(wt.branch, 'room/s1/1-v1');
    assert.equal(wt.base, 'master');
    assert.equal(g(wt.dir, ['rev-parse', '--abbrev-ref', 'HEAD']), 'room/s1/1-v1');
    assert.equal(g(repo, ['rev-parse', '--abbrev-ref', 'HEAD']), 'master', 'the live checkout stays where it was');
    // near miss: a sibling that looks like ours but this run did not create
    const evil = join(dir, 'worktrees-evil', 's1', '1-v1'); mkdirSync(evil, { recursive: true });
    assert.throws(() => removeWorktree({ repo, dir: evil, root }), /not created by this run/);
    assert.throws(() => removeWorktree({ repo, dir: join(root, 's1', '2-v1'), root }), /not created by this run/);
    assert.ok(existsSync(evil), 'nothing was deleted by a refused removal');
    removeWorktree({ repo, dir: wt.dir, root });
    assert.ok(!existsSync(wt.dir));
    assert.ok(!createdThisRun().includes(wt.dir));
    assert.throws(() => removeWorktree({ repo, dir: wt.dir, root }), /not created by this run/, 'a second removal is refused, not silently ignored');
    assert.match(g(repo, ['branch', '--list', 'room/s1/1-v1']), /room\/s1\/1-v1/, 'the branch outlives the worktree');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the real executor: streams progress, commits to the decision branch, never touches the default branch (H8), removes its worktree', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'exec-'));
  const repo = repoWithCommit(join(dir, 'repo'));
  const root = join(dir, 'worktrees');
  try {
    const stream = fakeStream(async (req) => {
      assert.match(req.prompt, /DECISION #7 v2: Add a CHANGELOG/);
      assert.match(req.prompt, /Do not run git commit/);
      writeFileSync(join(req.cwd, 'CHANGELOG.md'), '# changes\n');
      return { events: [{ kind: 'tool', text: 'writing CHANGELOG.md' }, { kind: 'say', text: 'added a changelog' }], text: 'I added CHANGELOG.md with a heading. Verified by listing the file.', costUsd: 0.7 };
    });
    const ex = createExecutor({ repo, sessionId: 'sess-abc-1', root, stream });
    const progress = [];
    const r = await ex.execute({ id: 7, version: 2, text: 'Add a CHANGELOG' }, { goal: 'g', decisions: [], onProgress: (t) => progress.push(t) });
    assert.equal(r.status, 'completed');
    assert.match(r.summary, /CHANGELOG/);
    assert.equal(r.artifacts.branch, 'room/sess-abc/7-v2');
    assert.equal(r.artifacts.committed, true);
    assert.equal(r.artifacts.pushed, false, 'no remote: not pushed, and that is reported not hidden');
    assert.match(r.artifacts.diffstat, /CHANGELOG\.md/);
    assert.equal(r.artifacts.worktree, null, 'worktree removed after a successful commit');
    assert.ok(progress.some((p) => /writing CHANGELOG/.test(p)) && progress.some((p) => /agent: added a changelog/.test(p)));
    assert.equal(g(repo, ['rev-parse', '--abbrev-ref', 'HEAD']), 'master');
    assert.equal(g(repo, ['log', '--oneline', 'master']).split('\n').length, 1, 'H8: master has no new commit');
    assert.match(g(repo, ['log', '--oneline', 'room/sess-abc/7-v2']), /room: #7 v2: Add a CHANGELOG/);
    assert.ok(!existsSync(join(repo, 'CHANGELOG.md')), 'the live checkout is untouched');
    // a stop mid-run commits work in progress on the branch and reports cancelled
    const slow = fakeStream({ events: [{ kind: 'tool', text: 'editing a.js' }, { kind: 'tool', text: 'editing b.js' }, { kind: 'tool', text: 'editing c.js' }], delayMs: 60, text: 'never' });
    const ex2 = createExecutor({ repo, sessionId: 'sess-abc-1', root, stream: { kind: 'x', run: async (req) => { writeFileSync(join(req.cwd, 'wip.txt'), 'half'); return slow.run(req); } } });
    const ctl = new AbortController();
    setTimeout(() => ctl.abort(), 70);
    const r2 = await ex2.execute({ id: 8, version: 1, text: 'Slow thing' }, { signal: ctl.signal });
    assert.equal(r2.status, 'cancelled');
    assert.match(g(repo, ['log', '--oneline', 'room/sess-abc/8-v1']), /work in progress \(stopped\)/);
    assert.ok(existsSync(r2.artifacts.worktree), 'worktree kept after a stop');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('describeTool is short and plain', () => {
  assert.equal(describeTool('Edit', { file_path: '/a/b/c.js' }), 'editing /a/b/c.js');
  assert.equal(describeTool('Bash', { command: 'npm test' }), 'running npm test');
  assert.equal(describeTool('Grep', { pattern: 'foo' }), 'searching for "foo"');
});

function roomDb() {
  const db = openDb(':memory:');
  db.createSession({ goal: 'g', repo: '/tmp/x', policy: 'any', repoConfig: {}, joinToken: 'j', hostToken: 'h' });
  db.insertParticipant({ id: 'facilitator', name: 'facilitator', kind: 'agent', role: 'facilitator' });
  db.insertParticipant({ id: 'alex', name: 'Alex', kind: 'human', token: 't1', isHost: true });
  db.insertParticipant({ id: 'dana', name: 'Dana', kind: 'human', token: 't2' });
  db.setAuthority('alex');
  const decide = (text, type = 'BUILD') => { const seq = db.insertMessage({ participantId: 'dana', kind: 'human', text }); const d = recordNew(db, { text, type, evidence: { proposerSeq: seq, supporters: [], objectors: [], problems: [] }, tier: 'low', proposerId: 'dana' }); act(db, db.participant('alex'), d.id, 'confirm'); return db.decision(d.id); };
  return { db, alex: db.participant('alex'), dana: db.participant('dana'), decide };
}

test('authorize: BUILD only, authority only, no standing objection; make it BUILD bumps the version', () => {
  const { db, alex, dana, decide } = roomDb();
  const rec = decide('Remember to use SQLite', 'RECORD');
  assert.throws(() => act(db, alex, rec.id, 'authorize'), /RECORD decision/);
  const b = act(db, alex, rec.id, 'build');
  assert.equal(b.type, 'BUILD'); assert.equal(b.version, 2); assert.equal(b.status, 'agreed', 'type change discards confirmation');
  const d = decide('Add a CHANGELOG');
  assert.throws(() => act(db, dana, d.id, 'authorize'), /only Alex can authorize/);
  act(db, dana, d.id, 'object');
  assert.throws(() => act(db, alex, d.id, 'authorize'), /objection from Dana stands/);
  act(db, dana, d.id, 'object');
  assert.equal(act(db, alex, d.id, 'authorize').status, 'authorized');
  assert.equal(db.events(d.id).pop().event, 'authorized');
  db.close();
});

test('queue with the stub: authorized runs to simulated; stale version, objection and semantic conflict are caught before running; stop freezes, resume drains', async () => {
  const { db, alex, dana, decide } = roomDb();
  const posted = [];
  const emitted = [];
  let verdict = { ok: true };
  const q = new WorkQueue({ db, executor: stubExecutor({ delayMs: 30 }), semanticCheck: async () => verdict, session: () => db.getSession(), post: (t, r) => posted.push(t), emit: (e) => emitted.push(e) });
  const d1 = decide('Add a CHANGELOG');
  assert.throws(() => q.enqueue(d1.id, 'alex'), /only authorized work is queued/);
  act(db, alex, d1.id, 'authorize');
  q.enqueue(d1.id, 'alex');
  assert.throws(() => q.enqueue(d1.id, 'alex'), /already queued/);
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(db.work(1).status, 'simulated');
  assert.equal(db.decision(d1.id).status, 'simulated');
  assert.ok(posted.some((t) => /#1 v1 simulated \(stub executor\)/.test(t)));
  assert.ok(db.work(1).progress.some((p) => /would implement #1/.test(p.text)));

  // stale version: the text changed after authorization
  const d2 = decide('Rename the config file');
  act(db, alex, d2.id, 'authorize');
  q.frozen = true; q.enqueue(d2.id, 'alex');
  db.updateDecision({ ...db.decision(d2.id), version: 2, status: 'authorized' });
  q.resume(alex);
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(db.work(2).status, 'cancelled');
  assert.match(db.work(2).summary, /changed to v2/);

  // semantic conflict: a later decision contradicts; the item is not run and the decision drops to confirmed
  const d3 = decide('Store sessions in one shared database');
  act(db, alex, d3.id, 'authorize');
  q.frozen = true; q.enqueue(d3.id, 'alex');
  await new Promise((r) => setTimeout(r, 10));
  decide('Keep one SQLite file per session');
  verdict = { ok: false, reason: 'the later decision keeps one file per session' };
  q.resume(alex);
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(db.work(3).status, 'cancelled');
  assert.match(db.work(3).summary, /conflict/);
  assert.equal(db.decision(d3.id).status, 'confirmed', 'back to confirmed, not silently run');

  // stop mid-run: cancelled, decision back to confirmed, queue frozen until resume
  verdict = { ok: true };
  const d4 = decide('Slow change');
  act(db, alex, d4.id, 'authorize');
  const slowQ = new WorkQueue({ db, executor: stubExecutor({ delayMs: 400 }), session: () => db.getSession(), post: (t) => posted.push(t), emit: () => {} });
  slowQ.enqueue(d4.id, 'alex');
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(db.work(4).status, 'running');
  slowQ.stop(dana);
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(db.work(4).status, 'cancelled');
  assert.equal(db.decision(d4.id).status, 'confirmed');
  assert.equal(slowQ.frozen, true);
  act(db, alex, d4.id, 'authorize');
  slowQ.enqueue(d4.id, 'alex');
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(db.work(5).status, 'queued', 'frozen: nothing runs');
  slowQ.resume(alex);
  await new Promise((r) => setTimeout(r, 500));
  assert.equal(db.work(5).status, 'simulated');
  db.close();
});

test('approval holds: an objection that lands during the semantic check stops the run; one that lands mid-build holds the result until it is withdrawn', async () => {
  const { db, alex, dana, decide } = roomDb();
  const posted = [];
  let started = 0;
  let release;
  const gate = new Promise((res) => { release = res; });
  const executor = { kind: 'stub', async execute() { started += 1; await new Promise((r) => setTimeout(r, 80)); return { status: 'simulated', summary: 'simulated', artifacts: {} }; } };
  const q = new WorkQueue({ db, executor, semanticCheck: async () => { await gate; return { ok: true }; }, session: () => db.getSession(), post: (t) => posted.push(t), emit: () => {} });
  const d1 = decide('Cache the pricing table');
  act(db, alex, d1.id, 'authorize');
  await new Promise((r) => setTimeout(r, 5));
  decide('Unrelated later decision', 'RECORD'); // something later, so the semantic check runs
  q.enqueue(d1.id, 'alex');
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(started, 0, 'the semantic check is in flight');
  act(db, dana, d1.id, 'object');                // the late objection
  release();
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(started, 0, 'the executor never started');
  assert.equal(db.work(1).status, 'cancelled');
  assert.match(db.work(1).summary, /objection from Dana stands/);

  // an objection after the build has started: the build goes on, the result is held
  const d2 = decide('Add a status page');
  act(db, alex, d2.id, 'authorize');
  const q2 = new WorkQueue({ db, executor, session: () => db.getSession(), post: (t) => posted.push(t), emit: () => {} });
  q2.enqueue(d2.id, 'alex');
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(started, 1);
  act(db, dana, d2.id, 'object');
  assert.equal(q2.objected(db.decision(d2.id), dana), true);
  assert.ok(posted.some((t) => /Dana objected to #\d+ while it is building/.test(t)));
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(db.work(2).status, 'simulated', 'the work itself finished');
  assert.equal(db.decision(d2.id).status, 'authorized', 'held: not marked built');
  assert.ok(posted.some((t) => /is built, but Dana objected while it was building/.test(t)));
  assert.equal(q2.settle(d2.id), false, 'still objected');
  act(db, dana, d2.id, 'object');                // withdraw
  assert.equal(q2.settle(d2.id), true);
  assert.equal(db.decision(d2.id).status, 'simulated');
  db.close();
});

test('the executor says what happened: check passed, check failed, nothing changed; setup runs first', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'exec-check-'));
  const repo = repoWithCommit(join(dir, 'repo'));
  const root = join(dir, 'worktrees');
  try {
    const writes = (name) => fakeStream(async (req) => { writeFileSync(join(req.cwd, name), existsSync(join(req.cwd, 'setup-ran')) ? 'with setup\n' : 'no setup\n'); return { events: [], text: 'wrote ' + name }; });
    const ok = await createExecutor({ repo, sessionId: 'sess-chk-1', root, stream: writes('a.txt'), setup: 'touch setup-ran', check: 'test -f a.txt' }).execute({ id: 1, version: 1, text: 'Add a', evidence: { acceptance: ['a.txt exists'] } }, {});
    assert.equal(ok.status, 'completed');
    assert.equal(ok.artifacts.outcome, 'built');
    assert.equal(ok.artifacts.check.ok, true);
    assert.match(ok.artifacts.sha, /^[0-9a-f]{7,}$/);
    assert.equal(g(repo, ['show', 'room/sess-chk/1-v1:a.txt']), 'with setup');
    const bad = await createExecutor({ repo, sessionId: 'sess-chk-1', root, stream: writes('b.txt'), check: 'echo two tests failed; exit 3' }).execute({ id: 2, version: 1, text: 'Add b' }, {});
    assert.equal(bad.status, 'failed');
    assert.equal(bad.artifacts.outcome, 'check_failed');
    assert.match(bad.summary, /check failed \(exit 3\)[\s\S]*two tests failed/);
    assert.match(g(repo, ['log', '--oneline', 'room/sess-chk/2-v1']), /work in progress \(check failed\)/);
    assert.ok(existsSync(bad.artifacts.worktree), 'worktree kept after a failed check');
    const none = await createExecutor({ repo, sessionId: 'sess-chk-1', root, stream: fakeStream({ events: [], text: 'nothing to do' }), check: 'exit 1' }).execute({ id: 3, version: 1, text: 'Nothing' }, {});
    assert.equal(none.status, 'completed');
    assert.equal(none.artifacts.outcome, 'empty');
    assert.equal(none.artifacts.check, null, 'no change, so no check was run');
    assert.match(executionPrompt({ decision: { id: 1, version: 1, text: 'x', evidence: { acceptance: ['a.txt exists'] } }, goal: '', decisions: [], brief: null, check: 'npm test' }), /Done when:\n- a\.txt exists[\s\S]*npm test/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('server: confirming a BUILD decision asks the authority; authorize queues it; a guest cannot authorize; anyone can stop', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'srv-exec-'));
  const repo = repoWithCommit(join(dir, 'repo'));
  try {
    const { db: setup, session } = createSession({ dbPath: join(dir, 's.db'), goal: 'g', repo, style: 'quiet' });
    setup.close();
    const { db, url, close } = await startServer({ dbPath: join(dir, 's.db'), port: 0, driver: fakeDriver({ candidates: [], answers: [], open_questions: [], contribution: { kind: 'none', text: '' }, board: [] }), executor: stubExecutor({ delayMs: 30 }) });
    try {
      const host = await (await fetch(url + '/api/join', { method: 'POST', body: JSON.stringify({ hostToken: session.hostToken, name: 'Alex' }) })).json();
      const rq = await (await fetch(url + '/api/request', { method: 'POST', body: JSON.stringify({ joinToken: session.joinToken, name: 'Dana' }) })).json();
      const pend = db.listEntrants().find((e) => e.kind === 'request' && e.status === 'waiting');
      await fetch(url + '/api/decide', { method: 'POST', body: JSON.stringify({ token: host.token, id: pend.id, allow: true }) });
      const dana = await (await fetch(url + '/api/wait?w=' + rq.waitToken)).json();
      const seq = db.insertMessage({ participantId: dana.participant.id, kind: 'human', text: 'add a changelog' });
      const d = recordNew(db, { text: 'Add a CHANGELOG', type: 'BUILD', evidence: { proposerSeq: seq, supporters: [], objectors: [], problems: [] }, tier: 'low', proposerId: dana.participant.id });
      const c = await fetch(url + '/api/decision', { method: 'POST', body: JSON.stringify({ token: host.token, id: d.id, action: 'confirm' }) });
      assert.equal(c.status, 200);
      const ask = db.messagesAfter(0).find((m) => m.ref && m.ref.authorizeAsk === d.id);
      assert.ok(ask, 'the room asks for authorization');
      assert.match(ask.text, /@Alex, authorize implementation\?/);
      const guest = await fetch(url + '/api/decision', { method: 'POST', body: JSON.stringify({ token: dana.token, id: d.id, action: 'authorize' }) });
      assert.equal(guest.status, 400);
      assert.match((await guest.json()).error, /only Alex can authorize/);
      const auth = await fetch(url + '/api/decision', { method: 'POST', body: JSON.stringify({ token: host.token, id: d.id, action: 'authorize' }) });
      assert.equal(auth.status, 200);
      await new Promise((r) => setTimeout(r, 200));
      const st = await (await fetch(url + '/api/state?token=' + host.token)).json();
      assert.equal(st.work.items.length, 1);
      assert.equal(st.work.items[0].status, 'simulated');
      assert.equal(st.decisions.find((x) => x.id === d.id).status, 'simulated');
      const stop = await fetch(url + '/api/work', { method: 'POST', body: JSON.stringify({ token: dana.token, action: 'stop' }) });
      assert.equal(stop.status, 200);
      assert.equal((await stop.json()).frozen, true);
      const resume = await (await fetch(url + '/api/work', { method: 'POST', body: JSON.stringify({ token: dana.token, action: 'resume' }) })).json();
      assert.equal(resume.frozen, false);
    } finally { close(); }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a failed check sends the agent back to fix it, a bounded number of times; the card gets the test count', async () => {
  const { checkSummary, fixPrompt } = await import('../src/executor.js');
  const dir = mkdtempSync(join(tmpdir(), 'exec-fix-'));
  const repo = repoWithCommit(join(dir, 'repo'));
  const root = join(dir, 'worktrees');
  try {
    // first run writes a wrong file; the fix run (told the check output) writes the right one
    const prompts = [];
    const stream = fakeStream(async (req, n) => { prompts.push(req.prompt); writeFileSync(join(req.cwd, 'a.txt'), n === 1 ? 'wrong\n' : 'right\n'); return { events: [], text: n === 1 ? 'wrote a.txt' : 'the content was wrong; fixed', costUsd: 0.25 }; });
    const check = 'grep -q right a.txt && echo "ℹ pass 3" && echo "ℹ fail 0" || { echo "expected right"; exit 1; }';
    const progress = [];
    const ok = await createExecutor({ repo, sessionId: 'sess-fix-1', root, stream, check, fixAttempts: 2 }).execute({ id: 1, version: 1, text: 'Write right' }, { onProgress: (t) => progress.push(t) });
    assert.equal(ok.status, 'completed'); assert.equal(ok.artifacts.outcome, 'built');
    assert.equal(prompts.length, 2);
    assert.match(prompts[1], /FAILED \(fix attempt 1 of 2\)[\s\S]*expected right/);
    assert.match(prompts[1], /Do not delete or weaken a test/);
    assert.deepEqual([ok.artifacts.check.ok, ok.artifacts.check.fixes, ok.artifacts.check.summary], [true, 1, '3 passed, 0 failed']);
    assert.equal(ok.artifacts.costUsd, 0.5, 'the fix run is counted in the cost');
    assert.match(ok.summary, /After the check failed \(attempt 1\): the content was wrong; fixed/);
    assert.ok(progress.some((p) => /sending the agent back to fix it \(attempt 1 of 2\)/.test(p)));
    assert.equal(g(repo, ['show', 'room/sess-fix/1-v1:a.txt']), 'right');
    // never fixed: stops after the limit and reports the failure
    const never = fakeStream(async (req) => { writeFileSync(join(req.cwd, 'b.txt'), String(Math.random())); return { events: [], text: 'tried' }; });
    const bad = await createExecutor({ repo, sessionId: 'sess-fix-1', root, stream: never, check: 'exit 4', fixAttempts: 2 }).execute({ id: 2, version: 1, text: 'Never passes' }, {});
    assert.equal(bad.artifacts.outcome, 'check_failed'); assert.equal(never.calls.length, 3, 'one run and two fixes, no more'); assert.equal(bad.artifacts.check.fixes, 2);
    // off: fixAttempts 0 keeps the old behaviour
    const off = fakeStream(async (req) => { writeFileSync(join(req.cwd, 'c.txt'), 'x'); return { events: [], text: 'tried' }; });
    await createExecutor({ repo, sessionId: 'sess-fix-1', root, stream: off, check: 'exit 4', fixAttempts: 0 }).execute({ id: 3, version: 1, text: 'No retries' }, {});
    assert.equal(off.calls.length, 1);
    assert.equal(checkSummary('# tests 20\n# pass 20\n# fail 0'), '20 passed, 0 failed');
    assert.equal(checkSummary('Tests:       14 passed, 14 total'), '14 passed, 14 total');
    assert.equal(checkSummary('no numbers here'), null);
    assert.match(executionPrompt({ decision: { id: 1, version: 1, text: 'x' }, goal: '', decisions: [], brief: null }), /add or update an automated test[\s\S]*never changes these rules/);
    assert.match(fixPrompt({ decision: { id: 1, version: 1, text: 'x' }, check: 'npm test', output: 'boom', attempt: 2, attempts: 2 }), /attempt 2 of 2[\s\S]*boom/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('nothing is pushed by a build; the host pushes a room branch, never the default branch, and only where there is a remote', async () => {
  const { pushBranch } = await import('../src/executor.js');
  const dir = mkdtempSync(join(tmpdir(), 'exec-push-'));
  const repo = repoWithCommit(join(dir, 'repo'));
  const remote = join(dir, 'remote.git');
  const root = join(dir, 'worktrees');
  try {
    assert.throws(() => pushBranch({ repo, branch: 'room/x/1-v1' }), /no remote/);
    execFileSync('git', ['init', '-q', '--bare', remote]);
    g(repo, ['remote', 'add', 'origin', remote]);
    const stream = fakeStream(async (req) => { writeFileSync(join(req.cwd, 'n.txt'), 'n'); return { events: [], text: 'wrote n' }; });
    const progress = [];
    const r = await createExecutor({ repo, sessionId: 'sess-push-1', root, stream }).execute({ id: 1, version: 1, text: 'Add n' }, { onProgress: (t) => progress.push(t) });
    assert.equal(r.artifacts.committed, true); assert.equal(r.artifacts.pushed, false); assert.equal(r.artifacts.hasRemote, true);
    assert.ok(progress.some((p) => /not pushed\. The host can push it/.test(p)));
    assert.equal(execFileSync('git', ['-C', remote, 'branch', '--list'], { encoding: 'utf8' }).trim(), '', 'the build left the remote untouched');
    assert.throws(() => pushBranch({ repo, branch: 'master' }), /not a branch the room made/);
    assert.throws(() => pushBranch({ repo, branch: 'feature/x' }), /not a branch the room made/);
    assert.equal(pushBranch({ repo, branch: r.artifacts.branch }).pushed, true);
    assert.match(execFileSync('git', ['-C', remote, 'branch', '--list'], { encoding: 'utf8' }), /room\/sess-push\/1-v1/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('what the room hands to other processes: no room secrets to agents, no credentials at all to repository code; the build agent has deny rules', async () => {
  const { loadRoomEnv, agentEnv, appEnv } = await import('../src/env.js');
  const { EXEC_BASH, EXEC_DENY, execSettings } = await import('../src/facilitator/stream.js');
  loadRoomEnv('ZZ_ROOM_MAIL_THING=abc\nZZ_PLAIN=1\n# comment\n');
  try {
    const src = { ...process.env, PATH: '/bin', HOME: '/h', ANTHROPIC_API_KEY: 'k', CLAUDE_CONFIG_DIR: '/c', NGROK_AUTHTOKEN: 't', COROOM_TURN_PASS: 'p', GITHUB_TOKEN: 'g', DATABASE_URL: 'd', AZURE_CLIENT_SECRET: 's', SSH_AUTH_SOCK: '/s', MY_API_KEY: 'x', LANG: 'C', CLAUDECODE: '1' };
    const a = agentEnv({}, src), b = appEnv({ PORT: '5' }, src);
    assert.deepEqual([a.ZZ_ROOM_MAIL_THING, a.ZZ_PLAIN, a.NGROK_AUTHTOKEN, a.COROOM_TURN_PASS, a.CLAUDECODE], [undefined, undefined, undefined, undefined, undefined], 'agents never get what came from the room .env');
    assert.deepEqual([a.ANTHROPIC_API_KEY, a.CLAUDE_CONFIG_DIR, a.PATH], ['k', '/c', '/bin'], 'agents keep what they need to sign in');
    for (const k of ['ZZ_ROOM_MAIL_THING', 'NGROK_AUTHTOKEN', 'COROOM_TURN_PASS', 'ANTHROPIC_API_KEY', 'CLAUDE_CONFIG_DIR', 'GITHUB_TOKEN', 'DATABASE_URL', 'AZURE_CLIENT_SECRET', 'SSH_AUTH_SOCK', 'MY_API_KEY']) assert.equal(b[k], undefined, `repository code does not get ${k}`);
    assert.deepEqual([b.PATH, b.HOME, b.LANG, b.PORT], ['/bin', '/h', 'C', '5']);
  } finally { delete process.env.ZZ_ROOM_MAIL_THING; delete process.env.ZZ_PLAIN; }
  assert.ok(!EXEC_BASH.some((x) => /^Bash\((node :|cat|curl|rm)/.test(x)), 'no arbitrary code, no cat, in what the build agent may run');
  for (const rule of ['Read(**/.env)', 'Read(~/.ssh/**)', 'Bash(git push:*)', 'Bash(rm:*)', 'Bash(curl:*)', 'WebFetch']) assert.ok(EXEC_DENY.includes(rule), rule);
  assert.ok(!EXEC_DENY.some((x) => /^(Read|Edit)\(~\/(\*\*|\.coroom\/\*\*)\)$/.test(x)), 'worktrees live under ~/.coroom/worktrees and must stay readable and editable');
  assert.deepEqual(execSettings({ sandbox: false }), { permissions: { deny: EXEC_DENY } });
  assert.deepEqual(execSettings({ sandbox: true }).sandbox, { enabled: true });
});
