import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { canMove, validateEvidence, recordNew, applyUpdate, act } from '../src/decisions.js';

function room() {
  const db = openDb(':memory:');
  db.createSession({ goal: 'g', repo: '/tmp/x', policy: 'any', repoConfig: {}, joinToken: 'j', hostToken: 'h' });
  db.insertParticipant({ id: 'facilitator', name: 'facilitator', kind: 'agent', role: 'facilitator' });
  db.insertParticipant({ id: 'alex', name: 'Alex', kind: 'human', token: 't1', isHost: true });
  db.insertParticipant({ id: 'dana', name: 'Dana', kind: 'human', token: 't2' });
  db.insertParticipant({ id: 'bot', name: 'repo-agent', kind: 'agent', role: 'invited' });
  const say = (who, text, extra = {}) => db.insertMessage({ participantId: who, kind: db.participant(who).kind, text, ...extra });
  return { db, say, alex: db.participant('alex'), dana: db.participant('dana'), bot: db.participant('bot') };
}

test('status machine', () => {
  assert.ok(canMove('proposed', 'agreed'));
  assert.ok(canMove('agreed', 'confirmed'));
  assert.ok(canMove('confirmed', 'authorized'));
  assert.ok(!canMove('proposed', 'confirmed'));
  assert.ok(!canMove('rejected', 'confirmed'));
  assert.ok(!canMove('confirmed', 'parked'));
});

test('evidence validation: only human, in-context, distinct, verbatim-quoted support counts', () => {
  const { db, say } = room();
  const s1 = say('alex', 'Let us drop the audio scope for v1');
  const s2 = say('dana', 'Yes, agreed, drop audio');
  const s3 = say('bot', 'I agree too');
  const s4 = say('alex', 'exclude');
  const s5 = say('dana', 'secret agreement', { excluded: true });
  const maxSeq = db.maxSeq();
  const base = { text: 'Drop audio from v1', type: 'RECORD', proposer_seq: s1, objectors: [], reversed: false, model_confidence: 'high' };

  let r = validateEvidence(db, { ...base, supporters: [{ seq: s2, quote: 'agreed, drop audio' }] }, { maxSeq });
  assert.equal(r.tier, 'high');
  assert.equal(r.proposerId, 'alex');
  assert.deepEqual(r.evidence.supporters.map((s) => s.participantId), ['dana']);

  r = validateEvidence(db, { ...base, supporters: [{ seq: s2, quote: 'totally agree' }] }, { maxSeq });
  assert.equal(r.tier, 'low', 'a quote not in the message is discarded');
  assert.match(r.evidence.problems[0], /quote/);

  r = validateEvidence(db, { ...base, supporters: [{ seq: s3, quote: 'I agree too' }] }, { maxSeq });
  assert.equal(r.tier, 'low', 'agents never support');

  r = validateEvidence(db, { ...base, supporters: [{ seq: s1, quote: 'drop the audio' }] }, { maxSeq });
  assert.equal(r.tier, 'low', 'the proposer cannot support themselves');

  r = validateEvidence(db, { ...base, supporters: [{ seq: s5, quote: 'secret' }] }, { maxSeq });
  assert.equal(r.tier, 'low', 'excluded messages are invisible');

  r = validateEvidence(db, { ...base, supporters: [{ seq: 999, quote: 'x' }] }, { maxSeq });
  assert.equal(r.tier, 'low');

  r = validateEvidence(db, { ...base, supporters: [{ seq: s2, quote: 'agreed' }], model_confidence: 'medium' }, { maxSeq });
  assert.equal(r.tier, 'medium', 'weak uptake per the model with one valid supporter');

  r = validateEvidence(db, { ...base, supporters: [{ seq: s2, quote: 'agreed' }], objectors: [s4] }, { maxSeq });
  assert.equal(r.tier, 'none', 'an objection ends the candidate');

  r = validateEvidence(db, { ...base, proposer_seq: s3, supporters: [] }, { maxSeq });
  assert.equal(r.tier, 'none', 'an agent cannot propose');
});

test('record, update, version bump on text change, dispute flag', () => {
  const { db, say } = room();
  const s1 = say('alex', 'ship on Friday');
  const s2 = say('dana', 'ok ship friday');
  const maxSeq = db.maxSeq();
  const v = validateEvidence(db, { text: 'Ship on Friday', type: 'BUILD', proposer_seq: s1, supporters: [{ seq: s2, quote: 'ship friday' }], objectors: [], reversed: false, model_confidence: 'high' }, { maxSeq });
  const d = recordNew(db, { text: 'Ship on Friday', type: 'BUILD', ...v });
  assert.equal(d.status, 'agreed');
  assert.equal(d.version, 1);
  const d2 = applyUpdate(db, d, { text: 'Ship on Friday, EU only', type: 'BUILD', evidence: v.evidence, tier: 'high' });
  assert.equal(d2.version, 2);
  assert.equal(d2.status, 'agreed');
  const c = act(db, db.participant('dana'), d2.id, 'confirm');
  assert.equal(c.status, 'confirmed');
  const d3 = applyUpdate(db, c, { text: 'Ship on Monday', type: 'BUILD', evidence: v.evidence, tier: 'high' });
  assert.equal(d3.version, 3);
  assert.equal(d3.status, 'agreed', 'a text change discards confirmation (5.8)');
  const d4 = applyUpdate(db, d3, { text: d3.text, type: 'BUILD', evidence: { ...v.evidence, reversed: true }, tier: 'none' });
  assert.equal(d4.status, 'agreed', 'a reversal only flags a dispute');
  assert.equal(d4.evidence.disputed, true);
  assert.ok(db.events(d.id).length >= 5);
});

test('human acts: policy any, proposer cannot confirm, objections block, park creates a question, agents cannot act', () => {
  const { db, say, alex, dana, bot } = room();
  const s1 = say('alex', 'use sqlite');
  const maxSeq = db.maxSeq();
  const v = validateEvidence(db, { text: 'Use SQLite', type: 'RECORD', proposer_seq: s1, supporters: [], objectors: [], reversed: false, model_confidence: 'low' }, { maxSeq });
  const d = recordNew(db, { text: 'Use SQLite', type: 'RECORD', ...v });
  assert.equal(d.status, 'proposed');
  assert.throws(() => act(db, alex, d.id, 'confirm'), /proposer cannot confirm/);
  assert.throws(() => act(db, bot, d.id, 'confirm'), /voice but not a vote/);
  act(db, alex, d.id, 'object');
  assert.throws(() => act(db, dana, d.id, 'confirm'), /objection from Alex stands/);
  act(db, alex, d.id, 'object'); // withdraw
  const c = act(db, dana, d.id, 'confirm');
  assert.equal(c.status, 'confirmed', 'proposed -> agreed -> confirmed in one human act');
  assert.throws(() => act(db, dana, d.id, 'park'), /cannot park/);
  const r = act(db, dana, d.id, 'reopen');
  assert.equal(r.status, 'reopened');
  assert.equal(act(db, dana, d.id, 'confirm').status, 'confirmed', 'a reopened decision can be confirmed again');
  act(db, dana, d.id, 'reopen');
  assert.ok(canMove('reopened', 'parked'), 'a reopened decision can be parked');
  assert.throws(() => act(db, dana, 999, 'confirm'), /unknown decision/);

  const s2 = say('dana', 'maybe postgres later');
  const v2 = validateEvidence(db, { text: 'Postgres later', type: 'RECORD', proposer_seq: s2, supporters: [], objectors: [], reversed: false, model_confidence: 'low' }, { maxSeq: db.maxSeq() });
  const d2 = recordNew(db, { text: 'Postgres later', type: 'RECORD', ...v2 });
  const p = act(db, alex, d2.id, 'park');
  assert.equal(p.status, 'parked');
  assert.equal(db.openQuestions().length, 1);
  assert.equal(act(db, alex, d2.id, 'unpark').status, 'proposed');
  assert.equal(act(db, alex, d2.id, 'reject').status, 'rejected');
});

test('solo session: the only person may confirm their own proposal; agents still cannot', () => {
  const db = openDb(':memory:');
  db.createSession({ goal: 'g', repo: '/tmp/x', policy: 'any', repoConfig: {}, joinToken: 'j', hostToken: 'h' });
  db.insertParticipant({ id: 'facilitator', name: 'facilitator', kind: 'agent', role: 'facilitator' });
  db.insertParticipant({ id: 'alex', name: 'Alex', kind: 'human', token: 't1', isHost: true });
  db.insertParticipant({ id: 'hub', name: 'hub', kind: 'agent', role: 'invited' });
  const alex = db.participant('alex');
  const seq = db.insertMessage({ participantId: 'alex', kind: 'human', text: 'decision: use sqlite' });
  const d = recordNew(db, { text: 'Use SQLite', type: 'RECORD', evidence: { proposerSeq: seq, supporters: [], objectors: [], problems: [] }, tier: 'low', proposerId: 'alex' });
  assert.throws(() => act(db, db.participant('hub'), d.id, 'confirm'), /voice but not a vote/);
  const c = act(db, alex, d.id, 'confirm');
  assert.equal(c.status, 'confirmed');
  assert.match(db.events(d.id).pop().note, /solo session/);
  db.close();
});
