import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, chmodSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import WebSocket from 'ws';
import { createSession, openSession, join as joinRoom } from '../src/session.js';
import { act } from '../src/decisions.js';
import { startServer } from '../src/server.js';
import { Budget } from '../src/budget.js';
import { WorkQueue } from '../src/queue.js';
import { createExecutor } from '../src/executor.js';
import { GuestAccess } from '../src/tunnel.js';
import { exec } from '../src/facilitator/launch.js';
import { claudeStream, fakeStream } from '../src/facilitator/stream.js';
import { fakeDriver } from '../src/facilitator/driver.js';
import { prepare, latest } from '../interview/seed.js';
import { DECISIONS } from '../interview/scenario.js';

// Each test breaks one thing on purpose and checks that the room says so and can go on.
const scratch = () => mkdtempSync(join(tmpdir(), 'coroom-reliability-'));
const until = async (fn, ms = 8000) => { const t0 = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t0 > ms) throw new Error(`nothing after ${ms} ms: ${fn}`); await new Promise((r) => setTimeout(r, 20)); } };
const EMPTY = { candidates: [], answers: [], open_questions: [] };
function newRoom() {
  const dir = scratch();
  execFileSync('git', ['init', '-q', dir]);
  const dbPath = join(dir, 's.db');
  const { db, session } = createSession({ dbPath, goal: 'g', repo: dir });
  return { dir, dbPath, db, session };
}
const script = (dir, name, body) => { const p = join(dir, name); writeFileSync(p, `#!/bin/sh\n${body}\n`); chmodSync(p, 0o755); return p; };
const post = async (url, path, body) => { const r = await fetch(url + path, { method: 'POST', body: JSON.stringify(body) }); return { status: r.status, ...(await r.json()) }; };

test('spend cap: what is spent plus what is held never passes the cap, and every refusal says why', async () => {
  const { db } = newRoom();
  const b = new Budget({ db, capUsd: 2 });
  const build = b.build();
  assert.equal(build.usd, 1.5, 'a build leaves a quarter for the conversation');
  const seen = [];
  const paid = { kind: 'x', run: async (req) => { seen.push(req.budgetUsd); db.recordSpend('t', { costUsd: req.budgetUsd }); return { ok: true, costUsd: req.budgetUsd }; } };
  for (let i = 0; i < 12; i++) { await b.guard(paid).run({}); assert.ok(b.left() >= -1e-9, 'never below zero'); }
  assert.ok(db.spent() + build.usd <= 2);
  const refused = await b.guard(paid).run({});
  assert.match(refused.error, /held by work that is running/);
  build.release();
  db.recordSpend('build', { costUsd: 1.5 });
  assert.match((await b.guard(paid).run({})).error, /spend limit is reached .* the host can raise it/);
  assert.throws(() => b.build(), /limit is reached/);
  assert.equal(b.state().reached, true);
  b.raise(2);
  assert.equal(b.state().capUsd, 4);
  assert.ok(b.build().usd > 1);
  assert.throws(() => b.raise(-1)); assert.throws(() => b.raise('x'));
  assert.equal(new Budget({ db, capUsd: 2 }).cap(), 4, 'a raised cap survives a restart');
  db.close();
});

test('spend cap: a killed call with no price is estimated, and a guest agent does not use up the host\'s cap', async () => {
  const { db } = newRoom();
  const b = new Budget({ db, capUsd: 5 });
  const r = await b.guard({ run: async () => ({ ok: false, error: 'no answer', durationMs: 60000 }) }).run({});
  assert.equal(r.costUsd, 0.4);
  db.recordAgentRun({ agentId: 'theirs', ok: true, costUsd: 999, remote: true });
  assert.equal(db.spent(), 0);
  db.close();
});

test('spend cap over HTTP: only the host raises it, and a build past the cap fails with a reason and can be retried', async () => {
  const dir = scratch();
  const run = prepare({ root: dir, id: 'interview-x' });
  const stream = fakeStream((req) => { writeFileSync(join(req.cwd, 'x.txt'), 'x'); return { text: 'built' }; });
  const s = await startServer({ dbPath: run.dbPath, port: 0, capUsd: 0.01, driver: fakeDriver(EMPTY), previewConfig: null, executor: createExecutor({ repo: run.repo, sessionId: 'interview-x', root: join(dir, 'worktrees'), stream }) });
  try {
    const host = await post(s.url, '/api/join', { hostToken: s.db.getSession().hostToken, name: 'Host' });
    const act1 = (action) => post(s.url, '/api/decision', { token: host.token, id: 1, action });
    await act1('confirm'); await act1('authorize');
    const w = await until(() => s.db.listWork().find((x) => x.status === 'failed'));
    assert.match(w.summary, /spend limit is reached/);
    assert.equal(stream.calls.length, 0, 'nothing was started');
    assert.equal(s.db.decision(1).status, 'authorized', 'still authorized, so it can be tried again');
    const guestId = 'h_sample_dana';
    s.db.raw.prepare('UPDATE participants SET token = ? WHERE id = ?').run('guest-token', guestId);
    assert.equal((await post(s.url, '/api/budget', { token: 'guest-token', byUsd: 50 })).status, 403);
    assert.equal((await post(s.url, '/api/budget', { token: host.token, byUsd: 5 })).capUsd, 5.01);
    await post(s.url, '/api/work', { token: host.token, action: 'retry', id: 1 });
    await until(() => s.db.decision(1).status === 'implemented');
    assert.ok(stream.calls[0].budgetUsd <= 5.01 * 0.75, 'the build got a limit of its own, inside the cap');
  } finally { s.close(); }
});

test('launch: a command that is missing for a moment (the CLI updating itself) is started again', async () => {
  const dir = scratch(), bin = join(dir, 'agent');
  setTimeout(() => script(dir, 'agent', 'echo hello'), 700);
  const r = await exec(bin, [], { cwd: dir, timeoutMs: 10000 });
  assert.equal(r.code, 0); assert.match(r.stdout, /hello/);
  assert.match((await exec('/nonexistent/agent', [], { cwd: '/nonexistent-dir', timeoutMs: 5000 })).error, /folder .* does not exist/);
});

test('launch: a call that ignores the stop signal still ends at its time limit', async () => {
  const dir = scratch(), bin = script(dir, 'agent', 'trap "" TERM\nwhile true; do sleep 0.1; done');
  const t0 = Date.now();
  const r = await exec(bin, [], { cwd: dir, timeoutMs: 400 });
  assert.equal(r.timedOut, true); assert.match(r.error, /no answer after/);
  assert.ok(Date.now() - t0 < 3000);
});

test('build: an agent that goes silent is stopped, with a reason and a cost', async () => {
  const dir = scratch(), bin = script(dir, 'agent', 'echo \'{"type":"system","session_id":"s"}\'\nexec sleep 30');
  const r = await claudeStream({ bin, stallMs: 300, timeoutMs: 20000 }).run({ cwd: dir, prompt: 'x' });
  assert.equal(r.ok, false); assert.match(r.error, /went silent/); assert.ok(r.costUsd > 0);
});

test('restart: a build that was running is marked failed and retryable; waiting builds wait for a person', () => {
  const { db, session } = newRoom();
  const host = joinRoom(db, { hostToken: session.hostToken, name: 'Host' });
  const w1 = db.insertWork({ decisionId: 1, version: 1, by: host.id }); db.startWork(w1);
  db.insertWork({ decisionId: 2, version: 1, by: host.id });
  const q = new WorkQueue({ db, executor: { kind: 'x' }, post: () => {}, emit: () => {}, session: () => session });
  q.recover();
  assert.match(db.work(w1).summary, /the room stopped while this was building/);
  assert.equal(db.work(w1).status, 'failed');
  assert.equal(q.frozen, true);
  assert.equal(db.listWork()[1].status, 'queued');
  db.close();
});

test('prepared results: each one applies to the sample app, passes its tests, makes no model call and is labelled', async () => {
  const dir = scratch();
  const run = prepare({ root: dir, id: 'interview-p' });
  const { db, session } = openSession(run.dbPath);
  const host = joinRoom(db, { hostToken: session.hostToken, name: 'Host' });
  const stream = fakeStream({ error: 'the model is down' });
  const posts = [];
  const q = new WorkQueue({ db, executor: createExecutor({ repo: run.repo, sessionId: 'interview-p', root: join(dir, 'worktrees'), stream, check: 'node --test', keepWorktree: true }), post: (t) => posts.push(t), emit: () => {}, session: () => session });
  for (let id = 1; id <= DECISIONS.length; id++) {
    act(db, host, id, 'confirm'); act(db, host, id, 'authorize');
    q.enqueue(id, host.id);
    await until(() => db.listWork().some((w) => w.decisionId === id && w.status === 'failed'), 20000);
    q.enqueue(id, host.id, { prepared: true });
    const w = await until(() => db.listWork().find((x) => x.decisionId === id && x.status === 'completed'), 30000);
    assert.equal(w.artifacts.prepared, true); assert.equal(w.artifacts.check.ok, true); assert.equal(w.costUsd, 0);
    assert.equal(w.artifacts.check.verdict, 'verified', JSON.stringify(w.artifacts.check)); assert.ok(w.artifacts.check.passed > w.artifacts.check.existing);
    console.log(`#${id}: ${posts.filter((p) => /Verified/.test(p)).pop().split('\n')[1]} (${w.artifacts.check.existing} before) ${JSON.stringify(w.artifacts.check.proof.tests)}`);
    assert.ok(db.checkLogs(w.id).length === 3);
    assert.match(w.summary, /not built live just now/);
    assert.ok(existsSync(w.artifacts.worktree));
    assert.equal(db.decision(id).status, 'implemented');
  }
  assert.equal(stream.calls.length, DECISIONS.length, 'only the failed live builds reached the model');
  assert.ok(posts.some((p) => /prepared in advance \(not built live/.test(p)));
  assert.throws(() => q.enqueue(99, host.id, { prepared: true }));
  db.close();
  assert.equal(latest({ root: dir }).id, 'interview-p');
});

test('guest link: when the address stops answering the room says so, and a new one can be opened', async () => {
  let up = true, n = 0, stopped = 0;
  const g = new GuestAccess({ port: 1, everyMs: 20, check: async () => up, open: async () => ({ url: `https://t${++n}.example.com`, stop: async () => { stopped++; } }) });
  const seen = []; g.onChange((s) => seen.push(s.status));
  await g.open(); assert.equal(g.url, 'https://t1.example.com');
  up = false; await until(() => g.status === 'down'); assert.match(g.error, /stopped answering/);
  up = true; await until(() => g.status === 'open');
  up = false; await until(() => g.status === 'down'); up = true;
  await g.open(); assert.equal(g.url, 'https://t2.example.com'); assert.equal(stopped, 1);
  await g.close(); assert.equal(g.url, null); assert.equal(g.status, 'closed');
  assert.deepEqual(seen, ['opening', 'open', 'down', 'open', 'down', 'opening', 'open', 'closed']);
  const bad = new GuestAccess({ port: 1, open: async () => { throw new Error('no provider'); } });
  await assert.rejects(bad.open()); assert.deepEqual(bad.state(), { status: 'closed', url: null, error: 'no provider' });
});

test('a guest whose network dies without a goodbye is noticed, and the facilitator\'s failure is shown until it works again', async () => {
  const { dbPath, db: d0, session } = newRoom(); d0.close();
  let broken = true;
  const s = await startServer({ dbPath, port: 0, heartbeatMs: 60, previewConfig: null, driver: fakeDriver(() => (broken ? { __error: 'model unavailable' } : EMPTY)), facilitatorOptions: { retryMs: 30 } });
  try {
    const { token } = await post(s.url, '/api/join', { hostToken: session.hostToken, name: 'Host' });
    const stats = async () => (await (await fetch(`${s.url}/api/state?token=${token}`)).json()).facilitator;
    const p = await until(async () => { const f = await stats(); return f.problem && !f.problem.retrying && f; });
    assert.match(p.problem.error, /model unavailable/); assert.equal(p.passes, 2, 'tried once more by itself');
    broken = false;
    await post(s.url, '/api/pass', { token });
    await until(async () => !(await stats()).problem);
    const ws = new WebSocket(`${s.url.replace('http', 'ws')}/ws?token=${token}`, { autoPong: false });
    await until(() => s.onlineCount() === 1);
    await until(() => s.onlineCount() === 0);
    await until(() => ws.readyState === WebSocket.CLOSED);
  } finally { s.close(); }
});
