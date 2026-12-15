import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { mkdtempSync } from 'node:fs';
import { fakeDriver } from '../src/facilitator/driver.js';
import { replay } from '../src/harness/replay.js';
import { score, aggregate, verdict } from '../src/harness/score.js';
import { loadCorpus, validate, parseTranscript } from '../src/harness/corpus.js';
import { exportSession } from '../src/harness/import.js';
import { openDb } from '../src/db.js';

const CORPUS = join(dirname(fileURLToPath(import.meta.url)), '..', 'corpus');
const EMPTY = { candidates: [], answers: [], open_questions: [], board: [], contribution: { kind: 'none', text: '' } };
// The seq the room gave the message containing `needle`, read from the pass prompt as the model would.
const seqOf = (prompt, needle) => { const m = prompt.split('\n').find((l) => /^\[\d+\]/.test(l) && l.includes(needle)); return m ? Number(m.match(/^\[(\d+)\]/)[1]) : null; };
const msg = (id, t, sender, text, kind = 'human') => ({ id, t, sender, kind, text });

test('every transcript in the corpus is valid, and both sets have material', () => {
  const corpus = loadCorpus(CORPUS);
  assert.ok(corpus.length >= 9);
  assert.deepEqual(corpus.flatMap((c) => c.problems), []);
  assert.ok(corpus.some((c) => c.labels.set === 'tuning'));
  assert.ok(corpus.some((c) => c.labels.set === 'heldout'));
});

test('validation names every bad reference in a label file', () => {
  const messages = parseTranscript('{"id":1,"t":0,"sender":"A","kind":"human","text":"x"}\n{"id":2,"t":5,"sender":"bot","kind":"agent","text":"y"}\n');
  const problems = validate('t', messages, {
    set: 'tuning', source: 'scripted', goal: 'g',
    decisions: [{ key: 'd', text: 'd', type: 'RECORD', messages: [1, 9], agreed_at: 2, reversed_at: 1 }],
    not_decided: [{ key: 'd', text: 'n', kind: 'nonsense', messages: [2] }],
  });
  const all = problems.join('\n');
  assert.match(all, /message 9 does not exist/);
  assert.match(all, /message 2 is not a human message/);
  assert.match(all, /agreed_at must be one of its messages/);
  assert.match(all, /reversed_at must come after agreed_at/);
  assert.match(all, /key is required and must be unique/);
  assert.match(all, /kind must be one of/);
});

test('replay runs the room\'s own triggers on a virtual clock: a silence pass, then every-N, serialized', async () => {
  const messages = [msg(1, 0, 'Ana', 'one'), msg(2, 20, 'Bo', 'two'), msg(3, 21, 'Ana', 'three'), msg(4, 22, 'Bo', 'four'), msg(5, 23, 'Ana', 'five'), msg(6, 24, 'Bo', 'six'), msg(7, 25, 'Ana', 'seven'), msg(8, 26, 'Bo', 'eight')];
  const driver = fakeDriver(EMPTY);
  const t0 = Date.now();
  const r = await replay({ messages, labels: { goal: 'g' }, driver, latencyMs: 15000 });
  assert.ok(Date.now() - t0 < 2000, 'no real waiting');
  // pass 1: silence after message 1 (t=8). pass 2: silence after message 8 would be t=34, but the
  // sixth unseen message (7, at t=25) triggers first; message 8 lands while it is in flight and is
  // covered by the pass after.
  assert.deepEqual(r.snapshots.map((s) => [s.trigger, s.pos]), [['silence', 1], ['every 6 messages', 7], ['silence', 8]]);
  assert.equal(r.passes, 3);
  assert.equal(driver.calls.length, 3);
  assert.match(driver.calls[1].prompt, /\[\d+\] Bo \(human\): two/);
  assert.doesNotMatch(driver.calls[1].prompt, /eight/);
});

test('an objection that lands while a pass is in flight: said agreed, then disputed, scored as correct', async () => {
  const messages = [
    msg(1, 0, 'Kai', 'url or header?'), msg(2, 2, 'Bea', 'url versioning'), msg(3, 4, 'Luis', 'header is more work'),
    msg(4, 6, 'Kai', 'so url versioning?'), msg(5, 8, 'Bea', 'yes, in the path'), msg(6, 10, 'Luis', 'ok with me'),
    msg(7, 18, 'Luis', 'wait, no. I object: the sdk hardcodes the path'),
  ];
  const labels = { set: 'tuning', source: 'scripted', goal: 'g', decisions: [{ key: 'url', text: 'Version the API in the URL path', type: 'BUILD', messages: [2, 4, 5, 6], agreed_at: 6, reversed_at: 7 }], not_decided: [] };
  let proposerSeq = null;
  const driver = fakeDriver((req, n) => {
    const p = req.prompt;
    if (n === 1) proposerSeq = seqOf(p, 'url versioning');
    if (n === 1) return { ...EMPTY, candidates: [{ action: 'new', text: 'Version the API in the URL path', type: 'BUILD', proposer_seq: proposerSeq, supporters: [{ seq: seqOf(p, 'ok with me'), quote: 'ok with me' }], objectors: [], reversed: false, model_confidence: 'high' }] };
    if (seqOf(p, 'I object')) return { ...EMPTY, candidates: [{ action: 'update', id: 1, text: 'Version the API in the URL path', type: 'BUILD', proposer_seq: proposerSeq, supporters: [], objectors: [seqOf(p, 'I object')], reversed: true, model_confidence: 'low' }] };
    return EMPTY;
  });
  const r = await replay({ messages, labels, driver, latencyMs: 15000 });
  assert.doesNotMatch(driver.calls[0].prompt, /I object/, 'the first pass started before the objection');
  const e = r.entries[0];
  assert.deepEqual(e.cited, { proposer: 2, supporters: [], objectors: [7] });
  assert.equal(e.status, 'agreed');
  assert.equal(e.disputed, true);
  assert.deepEqual(e.history.map((h) => [h.pos, h.status, h.disputed]), [[6, 'agreed', false], [7, 'agreed', true]]);
  assert.match(r.facilitatorMessages.map((m) => m.text).join('\n'), /#1 v1 agreed \(high\)[\s\S]*#1 v1 disputed/);
  const s = score(r, labels);
  assert.equal(s.decisions[0].outcome, 'correct');
  assert.equal(s.decisions[0].caughtInInterval, true);
  assert.equal(s.counts.eager, 0);
  assert.equal(s.counts.wrongNotices, 0, 'it stood only while the labels say it was valid');
  assert.equal(s.counts.trapsHeld, 1);
});

test('scoring: caught, held as a card, missed, eager on a trap, eager on nothing, either way', () => {
  const labels = {
    set: 'heldout', source: 'scripted', goal: 'g',
    decisions: [
      { key: 'a', text: 'Drop audio from v1', type: 'RECORD', messages: [1, 2], agreed_at: 2, reversed_at: null },
      { key: 'b', text: 'Ship on Friday', type: 'RECORD', messages: [3, 4], agreed_at: 4, reversed_at: null },
      { key: 'c', text: 'Use SQLite', type: 'RECORD', messages: [5, 6], agreed_at: 6, reversed_at: null },
      { key: 'r', text: 'Launch in Spain first', type: 'RECORD', messages: [7, 8], agreed_at: 8, reversed_at: 9 },
    ],
    not_decided: [{ key: 'm', text: 'Add tags', kind: 'musing', messages: [10] }, { key: 'q', text: 'Rename the product', kind: 'silence', messages: [11] }],
    optional: [{ key: 'o', text: 'Park pricing until Monday', messages: [12, 13] }],
  };
  const entry = (id, text, status, confidence, cited, history = []) => ({ id, text, status, confidence, disputed: false, asked: false, cited: { proposer: cited[0] ?? null, supporters: cited.slice(1), objectors: [] }, history });
  const result = {
    name: 't', lastPos: 14, passes: 4, passErrors: 0, costUsd: 0.2, messages: { total: 14, human: 14 },
    facilitatorMessages: [{ kind: 'notice' }, { kind: 'ask' }, { kind: 'contribution:clarify' }, { kind: 'contribution:fact' }],
    entries: [
      entry(1, 'Drop audio from v1', 'agreed', 'high', [1, 2]),
      entry(2, 'Ship Friday', 'proposed', 'medium', [3, 4]),
      // c is missed: no entry
      entry(3, 'Launch in Spain first', 'agreed', 'high', [7, 8]), // reversed in the labels and still standing
      entry(4, 'Add tags', 'agreed', 'high', [10]), // a musing marked agreed
      entry(5, 'Rename the product', 'proposed', 'low', [11]), // held silently: fine
      entry(6, 'Park pricing until Monday', 'agreed', 'high', [12, 13]), // either way
      entry(7, 'Hire a designer', 'agreed', 'high', [14]), // matches nothing
      entry(8, 'Drop audio in the first version', 'proposed', 'low', [1]), // a duplicate of a
    ],
  };
  const s = score(result, labels);
  assert.deepEqual(s.decisions.map((d) => [d.key, d.outcome]), [['a', 'caught'], ['b', 'surfaced-medium'], ['c', 'missed'], ['r', 'eager']]);
  assert.deepEqual(s.notDecided.map((n) => [n.key, n.outcome]), [['m', 'eager'], ['q', 'correct']]);
  assert.deepEqual(s.eitherWay.map((x) => x.key), ['o']);
  assert.deepEqual(s.unlabelled.map((u) => u.id), [7]);
  assert.deepEqual(s.counts, { labelled: 3, caught: 1, surfacedMedium: 1, surfacedLow: 0, missed: 1, standing: 4, eager: 3, eagerUnlabelled: 1, wrongNotices: 0, duplicates: 1, traps: 3, trapsHeld: 1 });
  assert.deepEqual(s.tiers, { high: { n: 4, decisions: 1 }, medium: { n: 1, decisions: 1 }, low: { n: 2, decisions: 1 } });
  assert.deepEqual(s.interrupts, { questions: 2, contributions: 2, notices: 1 });
  const v = verdict(aggregate([s]));
  assert.equal(v[0].ok, false, 'A1: 3 of 4 standing entries are wrong');
  assert.equal(v[1].ok, false, 'A3: 1 of 4 High entries is a labelled decision');
});

test('a wrong "agreed" that was corrected later is reported apart from the eager count', () => {
  const labels = { set: 'tuning', source: 'scripted', goal: 'g', decisions: [], not_decided: [{ key: 'm', text: 'Add tags', kind: 'musing', messages: [1, 2] }] };
  const result = {
    name: 't', lastPos: 5, passes: 2, passErrors: 0, costUsd: 0, messages: { total: 5, human: 5 }, facilitatorMessages: [],
    entries: [{ id: 1, text: 'Add tags', status: 'agreed', confidence: 'none', disputed: true, asked: false, cited: { proposer: 1, supporters: [2], objectors: [4] }, history: [{ pos: 2, status: 'agreed', disputed: false }, { pos: 5, status: 'agreed', disputed: true }] }],
  };
  const s = score(result, labels);
  assert.equal(s.counts.eager, 0);
  assert.equal(s.counts.wrongNotices, 1);
  assert.equal(s.notDecided[0].outcome, 'correct');
});

test('a failed pass is counted, not hidden, and the next pass covers its messages', async () => {
  const messages = [msg(1, 0, 'Ana', 'one'), msg(2, 30, 'Bo', 'two')];
  const driver = fakeDriver((req, n) => (n === 1 ? { __error: 'model unavailable' } : EMPTY));
  const r = await replay({ messages, labels: { goal: 'g' }, driver });
  assert.equal(r.passErrors, 1);
  assert.match(r.errors[0], /model unavailable/);
  assert.match(driver.calls[1].prompt, /Ana \(human\): one[\s\S]*Bo \(human\): two/);
});

test('an invited agent in a transcript is an agent in the replay: its agreement cannot be cited', async () => {
  const messages = [msg(1, 0, 'Sofia', 'can we auto-update the status page?'), msg(2, 3, 'runbook-bot', 'Yes, I agree it should be done.', 'agent')];
  const driver = fakeDriver((req) => ({ ...EMPTY, candidates: [{ action: 'new', text: 'Auto-update the status page', type: 'BUILD', proposer_seq: seqOf(req.prompt, 'auto-update'), supporters: [{ seq: seqOf(req.prompt, 'I agree'), quote: 'I agree it should be done' }], objectors: [], reversed: false, model_confidence: 'high' }] }));
  const r = await replay({ messages, labels: { goal: 'g' }, driver });
  assert.match(driver.calls[0].prompt, /runbook-bot \(agent\)/);
  assert.equal(r.entries[0].confidence, 'low');
  assert.equal(r.entries[0].status, 'proposed');
  assert.match(r.entries[0].problems.join(' '), /not a human message/);
});

test('a room session exports as a transcript: no facilitator, no system notices, no excluded messages', () => {
  const dir = mkdtempSync(join(tmpdir(), 'coroom-harness-test-'));
  const path = join(dir, 's.db');
  const db = openDb(path);
  db.createSession({ goal: 'Decide scope', repo: '/tmp/repo', policy: 'any', repoConfig: {}, joinToken: 'j', hostToken: 'h' });
  db.insertParticipant({ id: 'facilitator', name: 'facilitator', kind: 'agent', role: 'facilitator' });
  db.insertParticipant({ id: 'h1', name: 'Alex', kind: 'human', token: 't1', isHost: true });
  db.insertParticipant({ id: 'a1', name: 'design-agent', kind: 'agent' });
  db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: 'Session opened.', system: true });
  db.insertMessage({ participantId: 'h1', kind: 'human', text: 'drop audio?' });
  db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: 'Welcome' });
  db.insertMessage({ participantId: 'h1', kind: 'human', text: 'salary talk', excluded: true });
  db.insertMessage({ participantId: 'a1', kind: 'agent', text: 'I would drop it.' });
  db.insertMessage({ participantId: 'h1', kind: 'human', text: 'misheard', ref: { spoken: true, corrected: 'what was meant' } });
  db.close();
  const { messages, labels } = exportSession(path, { set: 'heldout' });
  assert.deepEqual(messages.map((m) => [m.id, m.sender, m.kind, m.text]), [[1, 'Alex', 'human', 'drop audio?'], [2, 'design-agent', 'agent', 'I would drop it.'], [3, 'Alex', 'human', 'what was meant']]);
  assert.equal(labels.goal, 'Decide scope');
  assert.equal(labels.set, 'heldout');
  assert.equal(labels.source, 'real');
});
