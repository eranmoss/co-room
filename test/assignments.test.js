import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { recordNew, act } from '../src/decisions.js';
import { createSession } from '../src/session.js';
import { startServer } from '../src/server.js';
import { stubExecutor } from '../src/executor.js';
import { fakeDriver } from '../src/facilitator/driver.js';
import { Previews } from '../src/preview.js';

const quiet = () => fakeDriver({ candidates: [], answers: [], open_questions: [], contribution: { kind: 'none', text: '' }, board: [] });
const post = (url, body) => fetch(url, { method: 'POST', body: JSON.stringify(body) });
const until = async (fn, ms = 3000) => { const t0 = Date.now(); for (;;) { const v = fn(); if (v) return v; if (Date.now() - t0 > ms) throw new Error('timed out waiting'); await new Promise((r) => setTimeout(r, 20)); } };

function scratchRepo(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  const repo = join(dir, 'repo');
  execFileSync('git', ['init', '-q', repo]);
  return { dir, repo, dbPath: join(dir, 's.db') };
}

async function people(url, db, session) {
  const host = await (await post(url + '/api/join', { hostToken: session.hostToken, name: 'Alex' })).json();
  const rq = await (await post(url + '/api/request', { joinToken: session.joinToken, name: 'Dana' })).json();
  const pend = db.listEntrants().find((e) => e.kind === 'request' && e.status === 'waiting');
  await post(url + '/api/decide', { token: host.token, id: pend.id, allow: true });
  const guest = await (await fetch(url + '/api/wait?w=' + rq.waitToken)).json();
  return { host, guest };
}

test('assignments: a guest assigns the built-in reviewer to one exact decision version; the result comes back with findings and tests, linked to its source', async () => {
  const s = scratchRepo('assign-');
  try {
    const { db: setup, session } = createSession({ dbPath: s.dbPath, goal: 'g', repo: s.repo, style: 'quiet' });
    setup.close();
    const asked = [];
    const verifying = [];
    const reviewer = fakeDriver((req) => { if (/try to prove it WRONG/.test(req.prompt)) { verifying.push(req); return { verdicts: [{ index: 1, real: true, label: 'important' }] }; } asked.push(req); return { text: 'Sound, with one gap.', findings: ['reopened and unassigned items are not covered (src/triage.js:8)'], tests: ['reopened + assigned returns to triage'], remember: '' }; });
    const { db, url, close } = await startServer({ dbPath: s.dbPath, port: 0, driver: quiet(), agentDriver: reviewer, executor: stubExecutor() });
    try {
      const { host, guest } = await people(url, db, session);
      const seq = db.insertMessage({ participantId: guest.participant.id, kind: 'human', text: 'reopened items should come back to triage' });
      const d = recordNew(db, { text: 'Reopened items return to triage', type: 'BUILD', evidence: { proposerSeq: seq, supporters: [], objectors: [], problems: [], acceptance: ['FB-104 shows in Needs triage after Reopen'] }, tier: 'low', proposerId: guest.participant.id });

      const r = await post(url + '/api/assign', { token: guest.token, assignee: 'reviewer', decisionId: d.id });
      assert.equal(r.status, 200, 'a guest can assign; no agent of their own is needed');
      const a = (await r.json()).assignment;
      assert.equal(a.decisionId, d.id); assert.equal(a.decisionVersion, d.version);
      const done = await until(() => { const x = db.assignment(a.id); return x.status === 'done' ? x : null; });
      assert.equal(done.result, 'Sound, with one gap.');
      assert.equal(done.findings.length, 1); assert.equal(done.tests.length, 1);
      assert.equal(verifying.length, 1, 'each finding is checked on a second pass before people see it');
      assert.match(done.findings[0], /^Important: reopened and unassigned/, 'a confirmed finding carries its label');
      assert.equal(done.verified, true); assert.equal(done.dropped, 0);
      const reply = db.message(done.resultSeq);
      assert.equal(reply.ref.assignment, a.id, 'the result in the conversation points back at the assignment');
      assert.match(reply.text, /^Sound, with one gap\.\nMain finding: Important: reopened and unassigned.*\n1 finding and 1 test on the assignments panel\.$/, 'the conversation gets the short version');
      assert.match(asked[0].prompt, /Decision #1 v1 \[proposed\] BUILD: Reopened items return to triage/);
      assert.match(asked[0].prompt, /Done when:\n- FB-104 shows/);
      assert.match(asked[0].prompt, /Dana: "reopened items should come back to triage"/, 'the reviewer is given what was actually said');
      assert.match(asked[0].prompt, /do not edit anything/);
      assert.equal(db.listAgents().filter((x) => x.name === 'reviewer').length, 1);
      assert.equal(db.decision(d.id).status, 'proposed', 'a review never moves a decision');

      // the same reviewer is reused; a message can be the source
      const r2 = await post(url + '/api/assign', { token: host.token, assignee: 'reviewer', seq, task: 'Is this what the tests say today?' });
      const a2 = (await r2.json()).assignment;
      assert.equal(a2.sourceSeq, seq); assert.equal(a2.decisionId, null);
      await until(() => db.assignment(a2.id).status === 'done');
      assert.equal(db.listAgents().filter((x) => x.name === 'reviewer').length, 1);
      assert.match(asked[1].prompt, /Is this what the tests say today\?/);

      // when the decision moves to a new version, the finding is marked as about the old one
      act(db, db.participant(host.participant.id), d.id, 'confirm');
      const st = await (await fetch(url + '/api/state?token=' + host.token)).json();
      assert.equal(st.assignments.length, 2);
      assert.equal(st.assignments[0].stale, false);
      assert.equal(st.assignments[0].assigneeName, 'reviewer');
      db.updateDecision({ ...db.decision(d.id), version: 2 });
      assert.equal((await (await fetch(url + '/api/state?token=' + host.token)).json()).assignments[0].stale, true);

      // refusals
      assert.equal((await post(url + '/api/assign', { token: host.token, assignee: 'nobody', decisionId: d.id })).status, 400);
      assert.equal((await post(url + '/api/assign', { token: host.token, assignee: 'reviewer', decisionId: 99 })).status, 400);
      assert.equal((await post(url + '/api/assign', { token: 'x', assignee: 'reviewer', decisionId: d.id })).status, 400);
    } finally { close(); }
  } finally { rmSync(s.dir, { recursive: true, force: true }); }
});

test('assignments: a reviewer that fails leaves a failed assignment with the reason, not a silent gap', async () => {
  const s = scratchRepo('assign-fail-');
  try {
    const { db: setup, session } = createSession({ dbPath: s.dbPath, goal: 'g', repo: s.repo, style: 'quiet' });
    setup.close();
    const { db, url, close } = await startServer({ dbPath: s.dbPath, port: 0, driver: quiet(), agentDriver: fakeDriver({ __error: 'model unavailable' }), executor: stubExecutor() });
    try {
      const { host } = await people(url, db, session);
      const seq = db.insertMessage({ participantId: host.participant.id, kind: 'human', text: 'x' });
      const a = (await (await post(url + '/api/assign', { token: host.token, assignee: 'reviewer', seq })).json()).assignment;
      const failed = await until(() => { const x = db.assignment(a.id); return x.status === 'failed' ? x : null; });
      assert.match(failed.result, /model unavailable/);
    } finally { close(); }
  } finally { rmSync(s.dir, { recursive: true, force: true }); }
});

test('the original app runs beside candidates, is never replaced by one, and both are reachable through the room address', async () => {
  const s = scratchRepo('orig-');
  const app = "require('http').createServer((q, r) => r.end(process.env.LABEL + ' ' + q.method + ' ' + q.url)).listen(process.env.PORT, '127.0.0.1');\n";
  const cand = [1, 2, 3].map((n) => { const d = join(s.dir, 'cand' + n); execFileSync('mkdir', [d]); writeFileSync(join(d, 'app.js'), app.replace('process.env.LABEL', `'candidate${n}'`)); return d; });
  writeFileSync(join(s.repo, 'app.js'), app.replace('process.env.LABEL', "'original'"));
  try {
    const { db: setup } = createSession({ dbPath: s.dbPath, goal: 'g', repo: s.repo, style: 'quiet' });
    setup.close();
    const { url, close, previews, queue } = await startServer({ dbPath: s.dbPath, port: 0, driver: quiet(), executor: stubExecutor(), previewConfig: { command: 'node app.js', url: 'http://127.0.0.1:{port}/' } });
    try {
      const base = await until(() => { const b = previews.get('base'); return b && b.status === 'ready' ? b : null; }, 8000);
      assert.equal(queue.state().base.status, 'ready', 'the page is told about the original app');
      assert.equal(await (await fetch(`${url}/preview/${base.slug}/api/items?x=1`)).text(), 'original GET /api/items?x=1', 'the prefix is stripped, path and query kept');
      assert.equal(await (await fetch(`${url}/preview/${base.slug}/api/reset`, { method: 'POST', body: 'y' })).text(), 'original POST /api/reset');
      const bare = await fetch(`${url}/preview/${base.slug}`, { redirect: 'manual' });
      assert.equal(bare.status, 302); assert.equal(bare.headers.get('location'), `${base.slug}/`);
      assert.equal((await fetch(`${url}/preview/not-a-slug/`)).status, 404);

      const p1 = await previews.start({ key: 1, dir: cand[0] });
      const p2 = await previews.start({ key: 2, dir: cand[1] });
      const p3 = await previews.start({ key: 3, dir: cand[2] });
      assert.equal(previews.get('base').status, 'ready', 'three candidates later the original is still running');
      assert.equal(previews.get(1).status, 'stopped', 'the oldest candidate made room');
      assert.equal(await (await fetch(`${url}/preview/${p3.slug}/`)).text(), 'candidate3 GET /');
      assert.equal(await (await fetch(`${url}/preview/${p2.slug}/`)).text(), 'candidate2 GET /');
      assert.equal(await (await fetch(`${url}/preview/${base.slug}/`)).text(), 'original GET /');
      assert.equal((await fetch(`${url}/preview/${p1.slug}/`)).status, 404, 'a stopped preview is not served');
      assert.notEqual(p2.slug, p3.slug);
    } finally { close(); }
  } finally { rmSync(s.dir, { recursive: true, force: true }); }
});

test('previews without a declared command start nothing, original included', () => {
  const pv = new Previews({ config: null });
  assert.equal(pv.enabled, false); assert.equal(pv.get('base'), null);
  pv.stopAll();
});

test('review verification: unconfirmed findings are dropped, the rest are labelled and ordered; no verdicts means unverified', async () => {
  const { applyVerdicts } = await import('../src/agents.js');
  const f = ['a nit', 'not real', 'the real one', 'old problem'];
  const r = applyVerdicts(f, [{ index: 1, real: true, label: 'nit' }, { index: 2, real: false, label: 'nit' }, { index: 3, real: true, label: 'important' }, { index: 4, real: true, label: 'pre-existing' }]);
  assert.deepEqual(r, { findings: ['Important: the real one', 'Nit: a nit', 'Pre-existing: old problem'], dropped: 1, verified: true });
  assert.deepEqual(applyVerdicts(f, null), { findings: f, dropped: 0, verified: false });
  assert.deepEqual(applyVerdicts(f, [{ nonsense: true }]), { findings: f, dropped: 0, verified: false });
  assert.deepEqual(applyVerdicts(['x'], [{ index: 1, real: false, label: 'nit' }]), { findings: [], dropped: 1, verified: true });
});

test('closing: the host chooses. Commit only leaves the remote untouched; commit and push sends the built branches; validation can be skipped', async () => {
  const { execFileSync } = await import('node:child_process');
  const git = (cwd, ...a) => execFileSync('git', ['-C', cwd, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const before = process.env.COROOM_NO_RECORD; process.env.COROOM_NO_RECORD = '1';   // the record writer is tested in record.test.js
  const run = async (choice) => {
    const s = scratchRepo('coroom-close-');
    const remote = s.repo + '-remote.git';
    execFileSync('git', ['init', '-q', '--bare', remote]);
    git(s.repo, 'remote', 'add', 'origin', remote);
    git(s.repo, '-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-q', '--allow-empty', '-m', 'first');
    git(s.repo, 'branch', 'room/x/1-v1');
    const { db: setup, session } = createSession({ dbPath: s.dbPath, goal: 'g', repo: s.repo, style: 'quiet' });
    setup.close();
    const { db, url, close } = await startServer({ dbPath: s.dbPath, port: 0, driver: quiet(), agentDriver: quiet(), executor: stubExecutor() });
    try {
      const { host, guest } = await people(url, db, session);
      const d = recordNew(db, { text: 'Add a thing', type: 'BUILD', evidence: { proposerSeq: null, supporters: [], objectors: [], problems: [], acceptance: [] }, tier: 'low', proposerId: guest.participant.id });
      db.updateDecision({ ...db.decision(d.id), status: 'implemented' });
      const w = db.insertWork({ decisionId: d.id, version: 1, by: host.participant.id });
      db.finishWork(w, { status: 'completed', summary: 'done', artifacts: { branch: 'room/x/1-v1', committed: true, pushed: false, hasRemote: true } });
      assert.equal((await fetch(url + '/api/close-info?token=' + guest.token)).status, 403, 'only the host is shown the close dialog');
      const info = await (await fetch(url + '/api/close-info?token=' + host.token)).json();
      assert.deepEqual([info.hasRemote, info.reviewable, info.unpushed.map((x) => x.branch)], [true, 1, ['room/x/1-v1']]);
      const first = await (await post(url + '/api/close', { token: host.token, ...choice })).json();
      if (choice.validate !== false) {
        assert.equal(first.review, true, 'validation opens the review for everyone first');
        assert.equal(db.getSession().closedAt, null);
        assert.equal((await post(url + '/api/close', { token: host.token, reviewed: true })).status, 200, 'the push choice is remembered for the finishing press');
      } else assert.equal(first.ok, true, 'without validation it closes at once');
      assert.ok(db.getSession().closedAt);
      const said = db.messagesAfter(0, 1000).map((m) => m.text).join('\n');
      return { branches: execFileSync('git', ['-C', remote, 'branch', '--list'], { encoding: 'utf8' }).trim(), pushed: db.listWork()[0].artifacts.pushed, said };
    } finally { await close(); rmSync(s.dir, { recursive: true, force: true }); }
  };
  try {
    const keep = await run({ validate: false, push: false });
    assert.equal(keep.branches, '', 'commit only: nothing left the machine');
    assert.equal(keep.pushed, false);
    assert.match(keep.said, /Built and committed on this machine, not pushed: room\/x\/1-v1/);
    const sent = await run({ validate: true, push: true });
    assert.match(sent.branches, /room\/x\/1-v1/, 'commit and push: the built branch is on the remote');
    assert.equal(sent.pushed, true);
    assert.match(sent.said, /Pushed: room\/x\/1-v1/);
  } finally { if (before === undefined) delete process.env.COROOM_NO_RECORD; else process.env.COROOM_NO_RECORD = before; }
});
