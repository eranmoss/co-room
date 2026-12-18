import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join as pjoin } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import WebSocket from 'ws';
import { createSession, openSession, join, reconnect, postMessage, closeSession, setGoal, correctMessage, createInvite, requestEntry, decideEntry, entryStatus, pendingEntrants, reopenSession, carryOver, inviteAgent } from '../src/session.js';
import { recordNew, act, discussionPhase } from '../src/decisions.js';
import { parseOverride } from '../src/overrides.js';
import { startServer } from '../src/server.js';
import { fakeDriver } from '../src/facilitator/driver.js';

function letIn(db, session, name, inviteToken = null) {
  const host = db.listParticipants().find((p) => p.isHost);
  const r = requestEntry(db, { joinToken: session.joinToken, inviteToken, name });
  const d = decideEntry(db, host, r.id, true);
  return d.participant;
}

function scratch({ coroomJson = null } = {}) {
  const dir = mkdtempSync(pjoin(tmpdir(), 'coroom-'));
  const repo = pjoin(dir, 'repo');
  execFileSync('git', ['init', '-q', repo]);
  if (coroomJson) writeFileSync(pjoin(repo, '.coroom.json'), JSON.stringify(coroomJson));
  return { dir, repo, dbPath: pjoin(dir, 'session.db'), clean: () => rmSync(dir, { recursive: true, force: true }) };
}

test('override phrases: whole message or prefix only, optional #id', () => {
  assert.deepEqual(parseOverride('lock it #7'), { op: 'confirm', target: '7', rest: '' });
  assert.deepEqual(parseOverride('Decided'), { op: 'confirm', target: null, rest: '' });
  assert.equal(parseOverride("we haven't decided"), null);
  assert.equal(parseOverride('not yet sure about the api').op, 'park', 'prefix match is allowed by the spec; the #id and the one-eligible rule make it precise');
  assert.equal(parseOverride('exclude this bit').op, 'exclude');
  assert.equal(parseOverride('exclude').op, 'exclude');
  assert.equal(parseOverride('include').op, 'include');
  assert.equal(parseOverride('please exclude'), null);
  assert.equal(parseOverride('reopen #12').target, '12');
});

test('session needs a goal, a git repo and a valid policy; reads .coroom.json', () => {
  const s = scratch({ coroomJson: { preview: { command: 'npm start', url: 'http://localhost:3000' }, brief: 'docs/brief.md', junk: 1 } });
  try {
    assert.throws(() => createSession({ dbPath: s.dbPath, goal: 'x', repo: s.dir }), /not a git repository/);
    assert.throws(() => createSession({ dbPath: s.dbPath, goal: 'x', repo: pjoin(s.dir, 'nope') }), /does not exist/);
    assert.throws(() => createSession({ dbPath: s.dbPath, goal: 'x', repo: s.repo, policy: 'majority' }), /policy must be/);
    const { db, session } = createSession({ dbPath: s.dbPath, goal: 'Decide the v2 scope', repo: s.repo, policy: 'all' });
    assert.equal(session.policy, 'all');
    assert.deepEqual(session.repoConfig, { preview: { command: 'npm start', url: 'http://localhost:3000' }, brief: 'docs/brief.md' });
    const ps = db.listParticipants();
    assert.equal(ps.length, 1);
    assert.equal(ps[0].kind, 'agent');
    assert.equal(ps[0].role, 'facilitator');
    assert.throws(() => createSession({ dbPath: s.dbPath, goal: 'again', repo: s.repo }), /already exists/);
    db.close();
  } finally { s.clean(); }
});

test('join assigns id, kind and token; host is structural; reconnect restores the same participant', () => {
  const s = scratch();
  try {
    const { db, session } = createSession({ dbPath: s.dbPath, goal: 'g', repo: s.repo });
    assert.throws(() => join(db, { joinToken: 'wrong', name: 'x' }), /invalid join link/);
    assert.throws(() => join(db, { joinToken: session.joinToken, name: 'Dana' }), /needs the host/);
    const host = join(db, { hostToken: session.hostToken, name: 'Alex' });
    assert.equal(host.kind, 'human');
    assert.equal(host.isHost, true);
    assert.ok(host.token);
    assert.equal(db.getSession().authorityId, host.id, 'under policy any the host is the authority');
    const dana = letIn(db, session, 'Dana');
    assert.equal(dana.isHost, false);
    const back = join(db, { hostToken: session.hostToken, name: 'Alex on the laptop' });
    assert.equal(back.id, host.id, 'the host link reconnects the existing host from any browser');
    assert.equal(back.token, host.token);
    assert.equal(back.name, 'Alex', 'the original name stands');
    const again = reconnect(db, host.token);
    assert.equal(again.id, host.id);
    assert.equal(db.listParticipants().filter((p) => p.kind === 'human').length, 2, 'reconnect never creates a participant');
    assert.throws(() => reconnect(db, 'nope'), /unknown participant/);
    db.close();
  } finally { s.clean(); }
});

test('messages carry sender id and kind and a sequence; exclude/include flag messages', () => {
  const s = scratch();
  try {
    const { db, session } = createSession({ dbPath: s.dbPath, goal: 'g', repo: s.repo });
    const alex = join(db, { hostToken: session.hostToken, name: 'Alex' });
    const dana = letIn(db, session, 'Dana');
    const m1 = postMessage(db, alex, 'Should we drop the audio scope?');
    assert.equal(m1.message.kind, 'human');
    assert.equal(m1.message.participantId, alex.id);
    assert.equal(m1.message.excluded, false);
    const m2 = postMessage(db, dana, 'exclude');
    assert.equal(m2.effect, 'exclude');
    assert.equal(m2.message.excluded, true);
    const m3 = postMessage(db, alex, 'salary talk');
    assert.equal(m3.message.excluded, true);
    const m4 = postMessage(db, dana, 'include');
    assert.equal(m4.effect, 'include');
    assert.equal(m4.message.excluded, false);
    const m5 = postMessage(db, alex, 'back on');
    assert.equal(m5.message.excluded, false);
    assert.ok(m5.message.seq > m4.message.seq && m4.message.seq > m3.message.seq);
    const lock = postMessage(db, alex, 'lock it #3');
    assert.equal(lock.override.op, 'confirm');
    assert.equal(lock.override.target, '3');
    assert.throws(() => postMessage(db, alex, '   '), /empty/);
    assert.throws(() => postMessage(db, alex, 'x'.repeat(4001)), /too long/);
    db.close();
  } finally { s.clean(); }
});

test('only the host closes; closed sessions refuse joins and messages; state survives reopen', () => {
  const s = scratch();
  try {
    const { db, session } = createSession({ dbPath: s.dbPath, goal: 'g', repo: s.repo });
    const alex = join(db, { hostToken: session.hostToken, name: 'Alex' });
    const dana = letIn(db, session, 'Dana');
    postMessage(db, dana, 'hi');
    assert.throws(() => closeSession(db, dana), /only the host/);
    assert.equal(closeSession(db, alex), true);
    assert.equal(closeSession(db, alex), false, 'idempotent');
    assert.throws(() => requestEntry(db, { joinToken: session.joinToken, name: 'Late' }), /closed/);
    assert.throws(() => postMessage(db, dana, 'anyone?'), /closed/);
    db.close();
    const re = openSession(s.dbPath);
    assert.ok(re.session.closedAt);
    assert.equal(re.db.listParticipants().length, 3);
    assert.ok(re.db.countMessages() >= 4);
    re.db.close();
  } finally { s.clean(); }
});

test('server: join over HTTP, talk over WebSocket, everyone sees it, reconnect resumes since a seq', async () => {
  const s = scratch();
  try {
    const { db: setup, session } = createSession({ dbPath: s.dbPath, goal: 'ws', repo: s.repo });
    setup.close();
    const { db, url, close } = await startServer({ dbPath: s.dbPath, port: 0, driver: fakeDriver({ candidates: [], answers: [], open_questions: [] }) });
    try {
      const page = await (await fetch(url + '/join?t=x')).text();
      assert.match(page, /<title>Co-work room<\/title>/);
      const j1 = await (await fetch(url + '/api/join', { method: 'POST', body: JSON.stringify({ hostToken: session.hostToken, name: 'Alex' }) })).json();
      const rq = await (await fetch(url + '/api/request', { method: 'POST', body: JSON.stringify({ joinToken: session.joinToken, name: 'Dana' }) })).json();
      assert.ok(rq.waitToken);
      assert.deepEqual(await (await fetch(url + '/api/wait?w=' + rq.waitToken)).json(), { status: 'waiting' });
      assert.equal((await fetch(url + '/api/state')).status, 400, 'state needs a participant token');
      const pend = await (await fetch(url + '/api/state?token=' + j1.token)).json();
      assert.ok(pend.session);
      const pid = db.listEntrants().find((e) => e.kind === 'request').id;
      const dec = await fetch(url + '/api/decide', { method: 'POST', body: JSON.stringify({ token: j1.token, id: pid, allow: true }) });
      assert.equal(dec.status, 200);
      const w = await (await fetch(url + '/api/wait?w=' + rq.waitToken)).json();
      assert.equal(w.status, 'approved');
      const j2 = { token: w.token };
      assert.equal(j1.participant.isHost, true);
      assert.ok(j1.token && j2.token);
      const bad = await fetch(url + '/api/join', { method: 'POST', body: JSON.stringify({ joinToken: session.joinToken, name: 'x' }) });
      assert.equal(bad.status, 400, 'the join endpoint is for the host only');
      const refused = await fetch(url + '/api/invite', { method: 'POST', body: JSON.stringify({ token: j1.token, email: 'guest@example.com' }) });
      assert.equal(refused.status, 400, 'a local-only link is not emailed');
      const inv = await (await fetch(url + '/api/invite', { method: 'POST', body: JSON.stringify({ token: j1.token, email: 'guest@example.com', local: true }) })).json();
      assert.match(inv.link, /\/join\?i=/);

      const wsUrl = url.replace('http', 'ws') + '/ws?token=';
      const a = await open(wsUrl + j1.token);
      const b = await open(wsUrl + j2.token);
      const helloA = await next(a);
      assert.equal(helloA.type, 'hello');
      assert.equal(helloA.you.name, 'Alex');
      assert.ok(helloA.messages.length >= 3, 'opening + two joins');
      await next(b); // hello
      await drain(a); await drain(b);

      a.send(JSON.stringify({ type: 'message', text: 'Hello Dana' }));
      const gotB = await waitFor(b, (m) => m.type === 'message' && m.message.text === 'Hello Dana');
      assert.equal(gotB.message.name, 'Alex');
      assert.equal(gotB.message.kind, 'human');
      const gotA = await waitFor(a, (m) => m.type === 'message' && m.message.text === 'Hello Dana');
      const seq = gotA.message.seq;

      b.send(JSON.stringify({ type: 'message', text: 'exclude' }));
      await waitFor(a, (m) => m.type === 'excluded' && m.excluded === true);
      b.send(JSON.stringify({ type: 'message', text: 'secret' }));
      const sec = await waitFor(a, (m) => m.type === 'message' && m.message.text === 'secret');
      assert.equal(sec.message.excluded, true);

      b.close();
      const c = await open(wsUrl + j2.token + '&since=' + seq);
      const helloC = await next(c);
      assert.equal(helloC.you.name, 'Dana');
      assert.deepEqual(helloC.messages.map((m) => m.text), ['exclude', 'secret'], 'resume delivers only what came after seq');
      assert.equal(db.listParticipants().filter((p) => p.kind === 'human').length, 2);

      const closeRes = await fetch(url + '/api/close', { method: 'POST', body: JSON.stringify({ token: j2.token }) });
      assert.equal(closeRes.status, 400, 'non-host cannot close');
      const closeOk = await fetch(url + '/api/close', { method: 'POST', body: JSON.stringify({ token: j1.token }) });
      assert.equal(closeOk.status, 200);
      await waitFor(a, (m) => m.type === 'closed');
      a.close(); c.close();
    } finally { close(); }
  } finally { s.clean(); }
});

function open(u) { return new Promise((res, rej) => { const w = new WebSocket(u); w.queue = []; w.waiters = []; w.on('message', (d) => { const m = JSON.parse(d); const wt = w.waiters.shift(); if (wt) wt(m); else w.queue.push(m); }); w.on('open', () => res(w)); w.on('error', rej); }); }
function next(w) { return new Promise((res) => { const m = w.queue.shift(); if (m) res(m); else w.waiters.push(res); }); }
async function drain(w) { await new Promise((r) => setTimeout(r, 30)); w.queue.length = 0; }
async function waitFor(w, pred, tries = 20) { for (let i = 0; i < tries; i++) { const m = await Promise.race([next(w), new Promise((r) => setTimeout(() => r(null), 500))]); if (m && pred(m)) return m; if (m === null) throw new Error('timed out waiting'); } throw new Error('no matching message'); }

test('goal: optional at start; any human sets an unset goal; only the host changes a set one', () => {
  const s = scratch();
  try {
    const { db, session } = createSession({ dbPath: s.dbPath, repo: s.repo });
    assert.equal(session.goal, '');
    const alex = join(db, { hostToken: session.hostToken, name: 'Alex' });
    const dana = letIn(db, session, 'Dana');
    assert.throws(() => setGoal(db, dana, '   '), /cannot be empty/);
    assert.equal(setGoal(db, dana, 'Decide the v1 scope', { via: 'chat' }).changed, true);
    assert.equal(db.getSession().goal, 'Decide the v1 scope');
    assert.throws(() => setGoal(db, dana, 'Something else'), /only the host/);
    assert.equal(setGoal(db, alex, 'Decide the v1 scope').changed, false, 'same goal is a no-op');
    assert.equal(setGoal(db, alex, 'Decide the v2 scope').changed, true);
    assert.match(db.message(db.maxSeq()).text, /^Goal updated \(page, Alex\): Decide the v2 scope/);
    db.close();
  } finally { s.clean(); }
});

test('waiting room: requests wait, the host lets in or denies, personal invites carry the email and are single use', () => {
  const s = scratch();
  try {
    const { db, session } = createSession({ dbPath: s.dbPath, goal: 'g', repo: s.repo });
    const alex = join(db, { hostToken: session.hostToken, name: 'Alex' });
    assert.throws(() => createInvite(db, alex, 'nope'), /valid email/);
    const inv = createInvite(db, alex, 'Dana@Example.com');
    assert.equal(inv.email, 'dana@example.com');
    assert.equal(inv.existing, false);
    const again = createInvite(db, alex, 'dana@example.com');
    assert.equal(again.existing, true);
    assert.equal(again.token, inv.token, 're-inviting reuses the open invitation');
    assert.throws(() => requestEntry(db, { inviteToken: 'bad', name: 'x' }), /invalid invitation/);
    assert.throws(() => requestEntry(db, { joinToken: 'bad', name: 'x' }), /invalid join link/);
    const r1 = requestEntry(db, { inviteToken: inv.token, name: 'Dana' });
    const r2 = requestEntry(db, { joinToken: session.joinToken, name: 'Stranger' });
    assert.deepEqual(pendingEntrants(db).map((p) => [p.name, p.email]), [['Dana', 'dana@example.com'], ['Stranger', null]]);
    assert.deepEqual(entryStatus(db, r1.waitToken), { status: 'waiting' });
    assert.equal(db.listParticipants().filter((p) => p.kind === 'human').length, 1, 'nobody is in yet');
    const dana = requestEntry(db, { inviteToken: inv.token, name: 'Dana again' });
    assert.throws(() => decideEntry(db, db.participant('facilitator'), r1.id, true), /only the host/);
    const ok = decideEntry(db, alex, r1.id, true);
    assert.equal(ok.status, 'approved');
    assert.equal(ok.participant.name, 'Dana');
    const st = entryStatus(db, r1.waitToken);
    assert.equal(st.status, 'approved');
    assert.equal(st.token, ok.participant.token);
    assert.throws(() => requestEntry(db, { inviteToken: inv.token, name: 'Dana third' }), /already used/);
    assert.equal(decideEntry(db, alex, r2.id, false).status, 'denied');
    assert.deepEqual(entryStatus(db, r2.waitToken), { status: 'denied' });
    assert.throws(() => decideEntry(db, alex, r2.id, true), /already denied/);
    assert.throws(() => entryStatus(db, 'zzz'), /unknown request/);
    assert.equal(pendingEntrants(db).length, 1, 'the duplicate Dana request still waits');
    assert.equal(decideEntry(db, alex, dana.id, false).status, 'denied');
    db.close();
  } finally { s.clean(); }
});

test('reopen a closed session; a new session carries over goal, confirmed decisions and board', () => {
  const s = scratch();
  try {
    const { db, session } = createSession({ dbPath: s.dbPath, goal: 'Decide v1', repo: s.repo });
    const alex = join(db, { hostToken: session.hostToken, name: 'Alex' });
    const dana = letIn(db, session, 'Dana');
    const seq = postMessage(db, alex, 'ship friday').message.seq;
    const d1 = recordNew(db, { text: 'Ship on Friday', type: 'BUILD', evidence: { proposerSeq: seq, supporters: [], objectors: [], problems: [] }, tier: 'low', proposerId: alex.id });
    act(db, dana, d1.id, 'confirm');
    recordNew(db, { text: 'Maybe Postgres', type: 'RECORD', evidence: { proposerSeq: seq, supporters: [], objectors: [], problems: [] }, tier: 'low', proposerId: alex.id });
    db.upsertBoard({ key: 'structure', kind: 'structure', title: 'Storage today', body: 'one file', links: [] }, null);
    closeSession(db, alex);
    assert.throws(() => postMessage(db, dana, 'x'), /closed/);
    assert.equal(reopenSession(db), true);
    assert.equal(db.getSession().closedAt, null);
    assert.equal(reopenSession(db), false, 'idempotent');
    postMessage(db, dana, 'we are back');

    const next = pjoin(s.dir, 'next.db');
    const { db: db2 } = createSession({ dbPath: next, repo: s.repo });
    inviteAgent(db, alex, { name: 'hub', cwd: s.repo, role: 'hub things', context: 'full' });
    db.setAgentSession(db.listAgents()[0].participantId, 'claude-session-abc');
    const r = carryOver(db2, db, { label: 'session one' });
    assert.deepEqual(r, { decisions: 1, cards: 1, agents: 1 });
    const hub2 = db2.listAgents()[0];
    assert.equal(hub2.name, 'hub'); assert.equal(hub2.sessionId, 'claude-session-abc', 'the agent keeps its memory'); assert.equal(hub2.context, 'full');
    assert.ok(db2.listParticipants().some((p) => p.id === hub2.participantId && p.kind === 'agent'));
    assert.equal(db2.getSession().goal, 'Decide v1', 'goal carried when none given');
    const ds = db2.listDecisions();
    assert.equal(ds.length, 1, 'only confirmed decisions carry over');
    assert.equal(ds[0].status, 'confirmed');
    assert.equal(ds[0].carriedOver, true);
    assert.equal(ds[0].evidence.carriedFrom, 'session one #1');
    assert.equal(db2.listBoard()[0].key, 'structure');
    assert.match(db2.message(db2.maxSeq()).text, /Carried over from session one: 1 decision, 1 board card, 1 invited agent with their memory, the goal/);
    const host2 = join(db2, { hostToken: db2.getSession().hostToken, name: 'Alex' });
    assert.equal(act(db2, host2, ds[0].id, 'reopen').status, 'reopened', 'carried decisions are reopenable');
    db.close(); db2.close();
  } finally { s.clean(); }
});

test('files: upload stores beside the session, posts a message, is served to participants only, and reaches the facilitator prompt', async () => {
  const s = scratch();
  try {
    const { db: setup, session } = createSession({ dbPath: s.dbPath, goal: 'files', repo: s.repo });
    setup.close();
    const seen = [];
    const { db, url, close, facilitator } = await startServer({ dbPath: s.dbPath, port: 0, driver: fakeDriver((req) => { seen.push(req); return { candidates: [], answers: [], open_questions: [], contribution: { kind: 'none', text: '' }, board: [] }; }) });
    try {
      const j1 = await (await fetch(url + '/api/join', { method: 'POST', body: JSON.stringify({ hostToken: session.hostToken, name: 'Alex' }) })).json();
      const up = await fetch(url + '/api/upload?token=' + j1.token + '&name=' + encodeURIComponent('POI spec v2.md'), { method: 'POST', headers: { 'content-type': 'text/markdown' }, body: '# spec\nreuse the registry\n' });
      const f = await up.json();
      assert.equal(up.status, 200, JSON.stringify(f));
      assert.equal(f.name, 'POI spec v2.md');
      const m = db.message(db.maxSeq());
      assert.match(m.text, /^shared a file: POI spec v2.md/);
      assert.equal(m.ref.file, f.id);
      const rec = db.file(f.id);
      assert.ok(rec.path.startsWith(s.dbPath.replace(/[.]db$/, '') + '-files/'), 'stored beside the session, not in the repo');
      assert.equal((await fetch(url + '/files/' + f.id)).status, 400, 'download needs a participant token');
      const dl = await fetch(url + '/files/' + f.id + '?token=' + j1.token);
      assert.equal(dl.status, 200);
      assert.equal(await dl.text(), '# spec\nreuse the registry\n');
      assert.equal((await fetch(url + '/files/nope?token=' + j1.token)).status, 404);
      const big = await fetch(url + '/api/upload?token=' + j1.token + '&name=big.bin', { method: 'POST', body: Buffer.alloc(26 * 1024 * 1024) }).catch(() => ({ status: 0 }));
      assert.notEqual(big.status, 200, 'over the size limit is refused');
      facilitator.stop();
      await facilitator.runPass('t');
      const last = seen[seen.length - 1];
      assert.match(last.prompt, /FILES PEOPLE SHARED[^]*POI spec v2.md \(text\/markdown, 26 bytes\) at /);
      assert.ok(last.extraArgs.includes('--add-dir'), 'the facilitator gets the files folder');
    } finally { close(); }
  } finally { s.clean(); }
});

test("discussion phase: the facilitator's read, advanced by the log", () => {
  const s = scratch();
  try {
    const { db, session } = createSession({ dbPath: s.dbPath, goal: 'g', repo: s.repo });
    const alex = join(db, { hostToken: session.hostToken, name: 'Alex' });
    const dana = letIn(db, session, 'Dana');
    assert.equal(discussionPhase(db), 'exploring');
    db.upsertBoard({ key: 'now', kind: 'now', title: 'Now', body: '', sections: { discussing: 'x', options: '-', evidence: '-', agreed: 'nothing yet', phase: 'comparing' } }, null);
    assert.equal(discussionPhase(db), 'comparing');
    const seq = postMessage(db, alex, 'use sqlite').message.seq;
    const d = recordNew(db, { text: 'Use SQLite', type: 'RECORD', evidence: { proposerSeq: seq, supporters: [], objectors: [], problems: [] }, tier: 'high', proposerId: alex.id });
    assert.equal(discussionPhase(db), 'proposed', 'an agreed card moves the state to proposed');
    act(db, dana, d.id, 'confirm');
    assert.equal(discussionPhase(db), 'confirmed');
    db.close();
  } finally { s.clean(); }
});

test('media: rtc signalling is relayed to one participant only, media state rides on presence, spoken messages are marked', async () => {
  const s = scratch();
  try {
    const { db: setup, session } = createSession({ dbPath: s.dbPath, goal: 'media', repo: s.repo });
    setup.close();
    const { url, close } = await startServer({ dbPath: s.dbPath, port: 0, driver: fakeDriver({ candidates: [], answers: [], open_questions: [], contribution: { kind: 'none', text: '' }, board: [] }) });
    try {
      const j1 = await (await fetch(url + '/api/join', { method: 'POST', body: JSON.stringify({ hostToken: session.hostToken, name: 'Alex' }) })).json();
      const rq = await (await fetch(url + '/api/request', { method: 'POST', body: JSON.stringify({ joinToken: session.joinToken, name: 'Dana' }) })).json();
      const pid = (await (await fetch(url + '/api/state?token=' + j1.token)).json()).participants.length; // just to touch state
      const eid = setupEntrant(s.dbPath);
      await fetch(url + '/api/decide', { method: 'POST', body: JSON.stringify({ token: j1.token, id: eid, allow: true }) });
      const w = await (await fetch(url + '/api/wait?w=' + rq.waitToken)).json();
      const rq2 = await (await fetch(url + '/api/request', { method: 'POST', body: JSON.stringify({ joinToken: session.joinToken, name: 'Sam' }) })).json();
      await fetch(url + '/api/decide', { method: 'POST', body: JSON.stringify({ token: j1.token, id: setupEntrant(s.dbPath), allow: true }) });
      const w2 = await (await fetch(url + '/api/wait?w=' + rq2.waitToken)).json();
      const wsUrl = url.replace('http', 'ws') + '/ws?token=';
      const a = await open(wsUrl + j1.token), b = await open(wsUrl + w.token), c = await open(wsUrl + w2.token);
      const ha = await next(a); await next(b); await next(c);
      await drain(a); await drain(b); await drain(c);
      const danaId = w.participant.id;
      a.send(JSON.stringify({ type: 'rtc', to: danaId, data: { description: { type: 'offer', sdp: 'x' } } }));
      const gotB = await waitFor(b, (m) => m.type === 'rtc');
      assert.equal(gotB.from, ha.you.id);
      assert.deepEqual(gotB.data, { description: { type: 'offer', sdp: 'x' } });
      let leaked = null; try { leaked = await waitFor(c, (m) => m.type === 'rtc', 2); } catch { /* expected: nothing */ }
      assert.equal(leaked, null, 'signalling is not broadcast');
      b.send(JSON.stringify({ type: 'media', mic: true, voice: false, camera: true, screen: true }));
      const pr = await waitFor(a, (m) => m.type === 'presence' && m.media && m.media[danaId]);
      assert.deepEqual(pr.media[danaId], { mic: true, voice: false, camera: true, screen: true });
      b.send(JSON.stringify({ type: 'message', text: 'we should ship friday', spoken: true }));
      const sp = await waitFor(a, (m) => m.type === 'message' && m.message.text === 'we should ship friday');
      assert.deepEqual(sp.message.ref, { spoken: true, lang: null });
      a.close(); b.close(); c.close();
    } finally { close(); }
  } finally { s.clean(); }
});
function setupEntrant(dbPath) { const { db } = openSession(dbPath); const e = db.listEntrants().filter((x) => x.kind === 'request' && x.status === 'waiting').pop(); db.close(); return e.id; }

test('spoken messages keep their language; a correction keeps the original; repo files are viewable inside the repo only', async () => {
  const s = scratch();
  try {
    const { db, session } = createSession({ dbPath: s.dbPath, goal: 'g', repo: s.repo });
    const alex = join(db, { hostToken: session.hostToken, name: 'Alex' });
    const dana = letIn(db, session, 'Dana');
    const m = postMessage(db, alex, 'use the recall dot j s', { spoken: true, lang: 'en-GB' }).message;
    assert.deepEqual(m.ref, { spoken: true, lang: 'en-GB' });
    assert.throws(() => correctMessage(db, dana, m.seq, 'x'), /your own/);
    const typed = postMessage(db, alex, 'typed').message;
    assert.throws(() => correctMessage(db, alex, typed.seq, 'x'), /only spoken/);
    const c = correctMessage(db, alex, m.seq, 'use src/recall.js');
    assert.equal(c.text, 'use the recall dot j s', 'original wording stays');
    assert.equal(c.ref.corrected, 'use src/recall.js');
    db.close();
    writeFileSync(pjoin(s.repo, 'a.txt'), 'hello');
    const { url, close } = await startServer({ dbPath: s.dbPath, port: 0, driver: fakeDriver({ candidates: [], answers: [], open_questions: [], contribution: { kind: 'none', text: '' }, board: [] }) });
    try {
      const tok = (await (await fetch(url + '/api/join', { method: 'POST', body: JSON.stringify({ hostToken: session.hostToken, name: 'Alex' }) })).json()).token;
      assert.equal(await (await fetch(url + '/api/repofile?token=' + tok + '&path=a.txt:1')).text(), 'hello');
      assert.equal((await fetch(url + '/api/repofile?token=' + tok + '&path=../session.db')).status, 400);
      assert.equal((await fetch(url + '/api/repofile?token=' + tok + '&path=nope.txt')).status, 404);
      assert.equal((await fetch(url + '/api/repofile?path=a.txt')).status, 400, 'participants only');
    } finally { close(); }
  } finally { s.clean(); }
});

test('a spreadsheet upload gets CSV companions the agents can read', async () => {
  const s = scratch();
  try {
    const { db: setup, session } = createSession({ dbPath: s.dbPath, goal: 'xlsx', repo: s.repo });
    setup.close();
    const seen = [];
    const { db, url, close, facilitator } = await startServer({ dbPath: s.dbPath, port: 0, driver: fakeDriver((req) => { seen.push(req); return { candidates: [], answers: [], open_questions: [], contribution: { kind: 'none', text: '' }, board: [] }; }) });
    try {
      const j1 = await (await fetch(url + '/api/join', { method: 'POST', body: JSON.stringify({ hostToken: session.hostToken, name: 'Alex' }) })).json();
      const { createRequire } = await import('node:module');
      const X = createRequire(import.meta.url)('xlsx');
      const wb = X.utils.book_new();
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['poi', 'reason'], ['Colosseum', 'ok'], ['Louvre', 'excluded: no price']]), 'Sourcing');
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['k', 'v'], ['coverage', 0.8]]), 'Summary');
      const buf = X.write(wb, { type: 'buffer', bookType: 'xlsx' });
      const up = await (await fetch(url + '/api/upload?token=' + j1.token + '&name=' + encodeURIComponent('POI sourcing.xlsx'), { method: 'POST', headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }, body: buf })).json();
      assert.deepEqual(up.derived, ['POI sourcing.Sourcing.csv', 'POI sourcing.Summary.csv']);
      const files = db.listFiles();
      assert.equal(files.length, 3);
      const csv = files.find((f) => f.name === 'POI sourcing.Sourcing.csv');
      assert.equal(csv.derived_from, up.id);
      assert.match(await (await fetch(url + '/files/' + csv.id + '?token=' + j1.token)).text(), /Louvre,excluded: no price/);
      const m = db.message(db.maxSeq());
      assert.equal(m.ref.derived.length, 2);
      facilitator.stop();
      await facilitator.runPass('t');
      const last = seen[seen.length - 1].prompt;
      assert.match(last, /POI sourcing.Sourcing.csv \(text\/csv[^]*text version of an uploaded spreadsheet; read this one/);
    } finally { close(); }
  } finally { s.clean(); }
});
