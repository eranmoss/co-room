import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { openDb } from '../src/db.js';
import { inviteAgent, dismissAgent } from '../src/session.js';
import { AgentRouter, readMemory, memoryPath } from '../src/agents.js';
import { readFileSync, existsSync } from 'node:fs';
import { fakeDriver } from '../src/facilitator/driver.js';
import { validateEvidence, act } from '../src/decisions.js';

function room() {
  const dir = mkdtempSync(join(tmpdir(), 'agents-'));
  const hubRepo = join(dir, 'hub'); execFileSync('git', ['init', '-q', hubRepo]);
  const uiRepo = join(dir, 'ui'); execFileSync('git', ['init', '-q', uiRepo]);
  const db = openDb(':memory:');
  db.createSession({ goal: 'g', repo: dir, policy: 'any', repoConfig: {}, joinToken: 'j', hostToken: 'h' });
  db.insertParticipant({ id: 'facilitator', name: 'facilitator', kind: 'agent', role: 'facilitator' });
  db.insertParticipant({ id: 'alex', name: 'Alex', kind: 'human', token: 't1', isHost: true });
  db.insertParticipant({ id: 'dana', name: 'Dana', kind: 'human', token: 't2' });
  const alex = db.participant('alex'), dana = db.participant('dana');
  const posted = [];
  const drivers = new Map();
  const filesDir = join(dir, 'files');
  const router = new AgentRouter({
    db, recentN: 5, filesDir,
    makeDriver: (a) => drivers.get(a.name) || fakeDriver({ text: '' }),
    post: (id, text, ref) => { posted.push({ id, text, ref }); return db.insertMessage({ participantId: id, kind: 'agent', text, ref }); },
    emit: () => {},
  });
  const say = (who, text, extra = {}) => { const seq = db.insertMessage({ participantId: who, kind: 'human', text, ...extra }); return db.message(seq); };
  return { db, alex, dana, router, say, posted, drivers, hubRepo, uiRepo, filesDir, clean: () => rmSync(dir, { recursive: true, force: true }) };
}

test('invite: name rules, a real git folder, a role; dismiss keeps history', () => {
  const r = room();
  try {
    assert.throws(() => inviteAgent(r.db, r.alex, { name: 'my hub', cwd: r.hubRepo, role: 'x' }), /no spaces/);
    assert.throws(() => inviteAgent(r.db, r.alex, { name: 'facilitator', cwd: r.hubRepo, role: 'x' }), /taken/);
    assert.throws(() => inviteAgent(r.db, r.alex, { name: 'Dana', cwd: r.hubRepo, role: 'x' }), /already in the room/);
    assert.throws(() => inviteAgent(r.db, r.alex, { name: 'hub', cwd: '/nonexistent', role: 'x' }), /does not exist/);
    assert.throws(() => inviteAgent(r.db, r.alex, { name: 'hub', cwd: r.hubRepo, role: '  ' }), /role/);
    assert.throws(() => inviteAgent(r.db, db_agent(r), { name: 'hub', cwd: r.hubRepo, role: 'x' }), /only people/);
    const a = inviteAgent(r.db, r.alex, { name: '@hub', cwd: r.hubRepo, role: 'answers for the billing hub' });
    assert.equal(a.name, 'hub');
    assert.equal(r.db.participant(a.participantId).kind, 'agent');
    assert.match(r.db.message(r.db.maxSeq()).text, /invited agent @hub/);
    dismissAgent(r.db, r.dana, a.participantId);
    assert.ok(r.db.agent(a.participantId).dismissedAt);
    assert.throws(() => dismissAgent(r.db, r.dana, a.participantId), /already dismissed/);
    assert.equal(r.db.listParticipants().some((p) => p.id === a.participantId), true, 'the participant record stays');
  } finally { r.clean(); }
});
function db_agent(r) { return r.db.participant('facilitator'); }

test('routing: only when addressed with @name, from a human; one hop agent-to-agent; dismissed agents are silent', async () => {
  const r = room();
  try {
    const hub = inviteAgent(r.db, r.alex, { name: 'hub', cwd: r.hubRepo, role: 'hub' });
    const ui = inviteAgent(r.db, r.alex, { name: 'ui', cwd: r.uiRepo, role: 'ui' });
    const hubDrv = fakeDriver((req) => { const asked = req.prompt.split('ADDRESSED TO YOU')[1] || ''; return { text: /crosswalk/.test(asked) ? 'The hub expects rates in POST /v1/billing/rates:bulk-publish. @ui does the UI send currency?' : 'hub says hi' }; });
    const uiDrv = fakeDriver({ text: 'UI sends ISO-4217 currency. @hub thanks.' });
    r.drivers.set('hub', hubDrv); r.drivers.set('ui', uiDrv);

    await r.router.onMessage(r.say('alex', 'we should talk about the hub and the ui but I am not addressing them'));
    assert.equal(hubDrv.calls.length + uiDrv.calls.length, 0, 'mentioning the subject is not addressing');
    await r.router.onMessage(r.say('alex', 'email me at team@hub.example'));
    assert.equal(hubDrv.calls.length, 0, 'an email address is not an @mention');

    const replies = await r.router.onMessage(r.say('dana', '@hub what does the crosswalk need from you?'));
    assert.equal(hubDrv.calls.length, 1, 'hub answered the human');
    assert.equal(uiDrv.calls.length, 1, 'hub addressed ui: one hop allowed');
    assert.equal(replies.length, 1);
    assert.equal(hubDrv.calls.length, 1, 'ui addressed hub back, but that is a second hop: stopped');
    assert.match(r.posted[0].text, /bulk-publish/);
    assert.equal(r.posted[0].id, hub.participantId);
    assert.equal(r.posted[1].id, ui.participantId);
    assert.match(hubDrv.calls[0].appendSystem, /You are "hub"/);
    assert.match(hubDrv.calls[0].appendSystem, new RegExp(r.hubRepo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(hubDrv.calls[0].prompt, /ADDRESSED TO YOU \(@hub\), by Dana/);
    assert.equal(r.db.agentStats()[hub.participantId].runs, 1);

    await r.router.onMessage(r.say('alex', '@hub @ui both of you: status?'));
    assert.equal(uiDrv.calls.length, 2, 'ui answered the human');
    assert.equal(hubDrv.calls.length, 3, 'hub answered the human, then ui (whose reply the human caused) addressed @hub: one hop, allowed');

    await r.router.onMessage(r.say('alex', '@hub secret', { excluded: true }));
    assert.equal(hubDrv.calls.length, 3, 'excluded messages never reach agents');

    dismissAgent(r.db, r.alex, ui.participantId);
    await r.router.onMessage(r.say('alex', '@ui are you there?'));
    assert.equal(uiDrv.calls.length, 2, 'dismissed: silent');

    // 5.4: what the agents said can never support a decision
    const seqH = r.say('alex', 'let us adopt ISO currency everywhere').seq;
    const agentMsg = r.db.messagesAfter(0).find((m) => m.participantId === ui.participantId);
    const v = validateEvidence(r.db, { text: 'Adopt ISO currency', type: 'RECORD', proposer_seq: seqH, supporters: [{ seq: agentMsg.seq, quote: 'ISO-4217' }], objectors: [], reversed: false, model_confidence: 'high' }, { maxSeq: r.db.maxSeq() });
    assert.equal(v.tier, 'low');
    assert.throws(() => act(r.db, r.db.participant(hub.participantId), 1, 'confirm'), /voice but not a vote|unknown decision/);
  } finally { r.clean(); }
});

test('a failing agent run is reported in its name and does not stop the room', async () => {
  const r = room();
  try {
    const hub = inviteAgent(r.db, r.alex, { name: 'hub', cwd: r.hubRepo, role: 'hub' });
    r.drivers.set('hub', fakeDriver({ __error: 'budget exceeded' }));
    const replies = await r.router.onMessage(r.say('alex', '@hub hello'));
    assert.equal(replies.length, 0);
    assert.match(r.posted[0].text, /hub could not answer: budget exceeded/);
    assert.equal(r.db.agentStats()[hub.participantId].runs, 1);
  } finally { r.clean(); }
});

test('context: recent window by default, the whole conversation on request; the board summary rides along', async () => {
  const r = room();
  try {
    r.db.upsertBoard({ key: 'now', kind: 'now', title: 'Now', body: '', sections: { discussing: 'reuse the registry?', options: '- a' + String.fromCharCode(10) + '- b', evidence: 'x', agreed: 'nothing yet', phase: 'comparing' } }, null);
    const near = inviteAgent(r.db, r.alex, { name: 'near', cwd: r.hubRepo, role: 'r' });
    const far = inviteAgent(r.db, r.alex, { name: 'far', cwd: r.uiRepo, role: 'r', context: 'full' });
    const nd = fakeDriver({ text: 'ok' }), fd = fakeDriver({ text: 'ok' });
    r.drivers.set('near', nd); r.drivers.set('far', fd);
    for (let i = 1; i <= 12; i++) r.say('dana', 'message number ' + i);
    await r.router.onMessage(r.say('alex', '@near @far hello'));
    assert.ok(nd.calls[0].prompt.indexOf('message number 12') >= 0 && nd.calls[0].prompt.indexOf('message number 1' + String.fromCharCode(10)) < 0, 'near sees a recent window only');
    assert.ok(fd.calls[0].prompt.indexOf('message number 1' + String.fromCharCode(10)) >= 0, 'far sees the whole conversation');
    assert.match(fd.calls[0].prompt, /THE CONVERSATION SO FAR/);
    assert.match(nd.calls[0].appendSystem, /discussing: reuse the registry\?[^]*options: - a - b/);
    assert.equal(r.db.agent(far.participantId).context, 'full');
    assert.equal(r.db.agent(near.participantId).context, 'recent');
  } finally { r.clean(); }
});

test('memory file: appended after each answer, offered to the agent on the next call', async () => {
  const r = room();
  try {
    const hub = inviteAgent(r.db, r.alex, { name: 'hub', cwd: r.hubRepo, role: 'hub' });
    const drv = fakeDriver((req, n) => ({ text: 'answer ' + n, remember: n === 1 ? 'rates go through bulk-publish' : '' }));
    r.drivers.set('hub', drv);
    await r.router.onMessage(r.say('alex', '@hub one'));
    assert.doesNotMatch(drv.calls[0].appendSystem, /Your memory from earlier/, 'no memory yet on the first call');
    const f = memoryPath(r.filesDir, 'hub');
    assert.ok(existsSync(f));
    const m1 = readFileSync(f, 'utf8');
    assert.match(m1, /# Memory of @hub in this room/);
    assert.match(m1, /asked by Alex[^]*Q: @hub one[^]*A: answer 1[^]*Remember: rates go through bulk-publish/);
    await r.router.onMessage(r.say('dana', '@hub two'));
    assert.match(drv.calls[1].appendSystem, new RegExp('Your memory from earlier in this room is the file ' + f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.ok(drv.calls[1].extraArgs.includes('--add-dir'));
    const m2 = readMemory(r.filesDir, 'hub');
    assert.match(m2, /Q: @hub two[^]*A: answer 2/);
    assert.doesNotMatch(m2.split('Q: @hub two')[1], /Remember:/, 'empty remember writes no line');
  } finally { r.clean(); }
});
