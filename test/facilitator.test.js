import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { Facilitator } from '../src/facilitator/index.js';
import { fakeDriver } from '../src/facilitator/driver.js';

function room(reply, options = {}) {
  const db = openDb(':memory:');
  db.createSession({ goal: options.goal ?? 'Decide v1 scope', repo: '/tmp/repo', policy: 'any', repoConfig: {}, joinToken: 'j', hostToken: 'h' });
  db.insertParticipant({ id: 'facilitator', name: 'facilitator', kind: 'agent', role: 'facilitator' });
  db.insertParticipant({ id: 'alex', name: 'Alex', kind: 'human', token: 't1', isHost: true });
  db.insertParticipant({ id: 'dana', name: 'Dana', kind: 'human', token: 't2' });
  const posted = [];
  const emitted = [];
  const driver = fakeDriver(reply);
  const f = new Facilitator({
    db, driver, options: { silenceMs: 50, everyN: 3, pauseMs: 30, ...options },
    post: (text, ref) => { posted.push(text); db.insertMessage({ participantId: 'facilitator', kind: 'agent', text, ref }); },
    emit: (e) => emitted.push(e),
  });
  const say = (who, text) => { const seq = db.insertMessage({ participantId: who, kind: 'human', text }); const m = db.message(seq); f.onMessage(m); return seq; };
  return { db, f, say, posted, emitted, driver };
}

test('a high-confidence candidate becomes agreed with a quiet notice; the pass is stamped and costed', async () => {
  let seqs = {};
  const { db, f, say, posted, driver } = room((req) => ({
    candidates: [{ action: 'new', text: 'Drop audio from v1', type: 'RECORD', proposer_seq: seqs.a, supporters: [{ seq: seqs.b, quote: 'agreed, drop audio' }], objectors: [], reversed: false, model_confidence: 'high' }],
    answers: [], open_questions: [], contribution: { kind: 'fact', text: 'FYI the audio path is not wired: src/audio.js is a stub.' },
  }));
  f.stop();
  seqs.a = say('alex', 'Let us drop the audio scope for v1');
  seqs.b = say('dana', 'Yes, agreed, drop audio');
  f.stop();
  const out = await f.runPass('test');
  assert.ok(out);
  const ds = db.listDecisions();
  assert.equal(ds.length, 1);
  assert.equal(ds[0].status, 'agreed');
  assert.equal(ds[0].confidence, 'high');
  assert.equal(ds[0].proposerId, 'alex');
  assert.match(posted[0], /^#1 v1 agreed \(high\): Drop audio from v1/);
  assert.equal(posted[1], 'FYI the audio path is not wired: src/audio.js is a stub.', 'one contribution per pass, after the notices');
  assert.equal(driver.calls.length, 1);
  assert.match(driver.calls[0].prompt, /\[1\] Alex \(human\)/);
  assert.match(driver.calls[0].appendSystem, /FACILITATOR/);
  assert.equal(driver.calls[0].resume, null);
  const pass = db.lastPass();
  assert.equal(pass.from_seq, 0);
  assert.equal(pass.to_seq, 2);
  assert.equal(pass.applied, 1);
  assert.equal(pass.cost_usd, 0.01);
  assert.equal(db.getMeta('facilitator_session_id'), 'fake-session');
  // a second pass with nothing new does nothing and costs nothing
  assert.equal(await f.runPass('test'), null);
  assert.equal(driver.calls.length, 1);
});

test('the model cannot inflate confidence: a bad quote drops to low and is held silently; medium is asked once at the pause', async () => {
  let seqs = {};
  const { db, f, say, posted } = room((req, n) => n === 1 ? ({
    candidates: [
      { action: 'new', text: 'Use SQLite', type: 'RECORD', proposer_seq: seqs.a, supporters: [{ seq: seqs.b, quote: 'absolutely yes' }], objectors: [], reversed: false, model_confidence: 'high' },
      { action: 'new', text: 'Ship Friday', type: 'BUILD', proposer_seq: seqs.a, supporters: [{ seq: seqs.b, quote: 'ok' }], objectors: [], reversed: false, model_confidence: 'medium' },
    ],
    answers: [], open_questions: [{ raised_seq: seqs.a, text: 'Which Postgres later?' }],
  }) : ({ candidates: [], answers: [], open_questions: [] }));
  f.stop();
  seqs.a = say('alex', 'use sqlite and ship friday');
  seqs.b = say('dana', 'ok');
  f.stop();
  await f.runPass('test');
  const ds = db.listDecisions();
  assert.equal(ds.length, 2);
  assert.equal(ds[0].confidence, 'low');
  assert.equal(ds[0].status, 'proposed');
  assert.equal(ds[1].confidence, 'medium');
  assert.equal(ds[1].status, 'proposed');
  assert.equal(posted.length, 0, 'low and medium post nothing at pass time');
  assert.equal(db.openQuestions().length, 1);
  f.askPending();
  assert.equal(posted.length, 1);
  assert.match(posted[0], /^Did you decide this\? #2 Ship Friday/);
  assert.equal(db.decision(2).asked, true);
  f.askPending();
  assert.equal(posted.length, 1, 'asked once');
});

test('answers are posted to the asker; a failed pass is silent and the next one covers the gap', async () => {
  let seqs = {};
  const { db, f, say, posted, driver } = room((req, n) => n === 1 ? { __error: 'boom' } : ({
    candidates: [], answers: [{ to_seq: seqs.q, conclusion: 'The recall is in src/recall.js and is not wired yet.', why: 'Nothing calls it, so turning it on is a change, not a switch.', detail: 'recall() is exported but has no caller; see the grep.', sources: ['src/recall.js:12'] }], open_questions: [],
  }));
  f.stop();
  seqs.q = say('alex', '@facilitator what is the status of the recall?');
  f.stop();
  await f.runPass('addressed');
  assert.equal(posted.length, 0, 'failure is silent');
  assert.ok(db.lastPass().error);
  assert.equal(db.getMeta('facilitator_last_seq') ?? 0, 0, 'a failed pass does not advance the cursor');
  await f.runPass('retry');
  assert.equal(driver.calls.length, 2);
  assert.match(driver.calls[1].prompt, /what is the status of the recall/);
  assert.equal(posted.length, 1);
  assert.match(posted[0], /^@Alex The recall is in src\/recall\.js[^]*Nothing calls it[^]*recall\(\) is exported[^]*Sources: src\/recall\.js:12/);
  const ref = db.message(db.maxSeq()).ref;
  assert.equal(ref.structured.conclusion, '@Alex The recall is in src/recall.js and is not wired yet.');
  assert.deepEqual(ref.structured.sources, ['src/recall.js:12']);
});

test('updates: known id is updated not duplicated; a stale version is dropped; text change bumps version', async () => {
  let seqs = {};
  const { db, f, say } = room((req, n) => n === 1 ? ({
    candidates: [{ action: 'new', text: 'Use SQLite', type: 'RECORD', proposer_seq: seqs.a, supporters: [], objectors: [], reversed: false, model_confidence: 'low' }], answers: [], open_questions: [],
  }) : ({
    candidates: [{ action: 'update', id: 1, text: 'Use SQLite for session state', type: 'RECORD', proposer_seq: seqs.a, supporters: [{ seq: seqs.b, quote: 'sqlite is fine' }], objectors: [], reversed: false, model_confidence: 'high' }], answers: [], open_questions: [],
  }));
  f.stop();
  seqs.a = say('alex', 'use sqlite');
  f.stop();
  await f.runPass('t');
  assert.equal(db.listDecisions().length, 1);
  seqs.b = say('dana', 'sqlite is fine');
  f.stop();
  await f.runPass('t');
  const ds = db.listDecisions();
  assert.equal(ds.length, 1, 'updated, not duplicated');
  assert.equal(ds[0].version, 2);
  assert.equal(ds[0].status, 'agreed');
  assert.equal(ds[0].text, 'Use SQLite for session state');
});

test('debounce: addressed runs at once, otherwise after silence or every N messages; excluded messages never trigger', async () => {
  const { f, say, driver, db } = room({ candidates: [], answers: [], open_questions: [] });
  say('alex', 'a'); say('dana', 'b');
  assert.equal(driver.calls.length, 0);
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(driver.calls.length, 1, 'silence trigger');
  say('alex', 'c'); say('dana', 'd'); say('alex', 'e');
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(driver.calls.length, 2, 'every-N trigger');
  say('alex', '@facilitator status?');
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(driver.calls.length, 3, 'addressed trigger');
  db.setMeta('excluded', true);
  const seq = db.insertMessage({ participantId: 'alex', kind: 'human', text: 'private', excluded: true });
  f.onMessage(db.message(seq));
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(driver.calls.length, 3, 'excluded messages do not trigger or reach the model');
  f.stop();
});

test('quiet style: contributions are never posted; active style: opening and welcome turns run without new messages', async () => {
  const seen = [];
  const reply = (req) => {
    seen.push(req.prompt);
    let kind = 'summary', text = 'summary text';
    if (/OPENING/.test(req.prompt)) { kind = 'opening'; text = 'Welcome. Goal: decide v1 scope. What does done look like?'; }
    if (/WELCOME/.test(req.prompt)) { kind = 'welcome'; text = '@Dana we are deciding v1 scope; nothing decided yet.'; }
    return { candidates: [], answers: [], open_questions: [], contribution: { kind, text } };
  };
  const { db, f, posted } = room(reply);
  f.stop();
  db.setMeta('style', 'quiet');
  f.onJoin(db.participant('alex'), { isFirstHuman: true });
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(seen.length, 0, 'quiet: no opening pass at all');
  await f.runPass('manual', { allowEmpty: true });
  assert.equal(posted.length, 0, 'quiet: a contribution from the model is dropped');
  db.setMeta('style', 'active');
  f.onJoin(db.participant('alex'), { isFirstHuman: true });
  await new Promise((r) => setTimeout(r, 30));
  while (f.running) await new Promise((r) => setTimeout(r, 10));
  assert.match(posted[posted.length - 1], /^Welcome\. Goal/);
  assert.match(seen[seen.length - 1], /OPENING: Alex has just opened/);
  f.onJoin(db.participant('dana'), { isFirstHuman: false });
  await new Promise((r) => setTimeout(r, 30));
  while (f.running) await new Promise((r) => setTimeout(r, 10));
  assert.match(posted[posted.length - 1], /^@Dana we are deciding/);
  f.stop();
});

test('no goal: the opening asks for it, and a goal_update from a human message sets it', async () => {
  let seqs = {};
  const seen = [];
  const { db, f, say, posted, emitted } = room((req, n) => {
    seen.push(req);
    if (n === 1) return { candidates: [], answers: [], open_questions: [], contribution: { kind: 'opening', text: 'Hi Alex. This repo is a room. What is the goal of this session?' } };
    return { candidates: [], answers: [], open_questions: [], goal_update: { text: 'Decide what ships in v1', from_seq: seqs.g }, contribution: { kind: 'none', text: '' } };
  }, { goal: '' });
  f.stop();
  f.onJoin(db.participant('alex'), { isFirstHuman: true });
  await new Promise((r) => setTimeout(r, 30));
  while (f.running) await new Promise((r) => setTimeout(r, 10));
  assert.match(seen[0].prompt, /no goal is set/);
  assert.match(seen[0].appendSystem, /not set yet/);
  assert.match(posted[0], /What is the goal/);
  seqs.g = say('alex', 'The goal is to decide what ships in v1');
  f.stop();
  await f.runPass('t');
  assert.equal(db.getSession().goal, 'Decide what ships in v1');
  assert.ok(emitted.some((e) => e.type === 'session' && e.session.goal === 'Decide what ships in v1'));
  assert.match(db.messagesAfter(0).find((m) => /^Goal set/.test(m.text)).text, /Goal set \(chat, Alex\)/);
});

test('the facilitator has a voice: prompts ask for real recommendations; a suggestion contribution is posted', async () => {
  let seqs = {};
  const { db, f, say, posted, driver } = room(() => ({ candidates: [], answers: [{ to_seq: seqs.q, conclusion: 'I would reuse the POI schema and add a discovery tree under src/poi/; the a2a-specific parts are the merge rules, not the schema.', why: '', detail: '', sources: [] }], open_questions: [], contribution: { kind: 'suggestion', text: 'One option nobody has named: keep one tree and tag nodes by audience.' } }));
  f.stop();
  seqs.q = say('alex', '@facilitator what do you think?');
  f.stop();
  await f.runPass('addressed');
  assert.match(driver.calls[0].appendSystem, /you GIVE ONE: the option you would take/);
  assert.doesNotMatch(driver.calls[0].appendSystem, /Never state a preference/);
  assert.match(posted[0], /^@Alex I would reuse the POI schema/);
  assert.match(posted[1], /^One option nobody has named/);
  assert.equal(db.listDecisions().length, 0, 'its view is not a decision');
});

test('being addressed always gets a reply: the pass is told which seqs, and silence gets a fallback', async () => {
  let seqs = {};
  const { db, f, say, posted, driver } = room((req, n) => n === 1
    ? { candidates: [], answers: [], open_questions: [], contribution: { kind: 'none', text: '' } }
    : { candidates: [], answers: [{ to_seq: seqs.b, conclusion: 'Yes: src/poi is the registry.', why: '', detail: '', sources: [] }], open_questions: [], contribution: { kind: 'none', text: '' } });
  f.stop();
  seqs.a = say('alex', '@facilitato are you there');
  f.stop();
  await f.runPass('addressed');
  assert.match(driver.calls[0].prompt, new RegExp('ADDRESSED: message \\[' + seqs.a + '\\] is addressed to you'));
  assert.equal(posted.length, 1);
  assert.match(posted[0], /^@Alex I read that and had no answer to give/);
  seqs.b = say('dana', '@facilitator is src/poi the registry?');
  f.stop();
  await f.runPass('addressed');
  assert.match(driver.calls[1].prompt, new RegExp('\\[' + seqs.b + '\\] is addressed'));
  assert.equal(posted.length, 2);
  assert.match(posted[1], /^@Dana Yes: src\/poi is the registry/);
});

test('board: the facilitator upserts cards by key, keeps the now card sectioned, and can take a card down', async () => {
  let n = 0;
  const { db, f, say, emitted } = room((req, k) => {
    n = k;
    if (k === 1) return { candidates: [], answers: [], open_questions: [], contribution: { kind: 'none', text: '' }, board: [
      { key: 'now', kind: 'now', title: 'Where we are', body: '', sections: { discussing: 'reuse the registry?', options: '- shared registry with views' + String.fromCharCode(10) + '- separate registry with a crosswalk', evidence: 'which relationships assume comparison', agreed: 'nothing yet', phase: 'comparing' } },
      { key: 'structure', kind: 'structure', title: 'POI registry today', body: 'One tree under `src/poi/`.', links: [{ label: 'registry', path: 'src/poi/index.js' }] },
      { key: 'Diagram Draft', kind: 'diagram', title: 'Current tree', body: 'graph TD; A-->B' },
    ] };
    return { candidates: [], answers: [], open_questions: [], contribution: { kind: 'none', text: '' }, board: [
      { key: 'now', kind: 'now', title: 'Where we are', body: '', sections: { discussing: 'crosswalk shape', options: '- one', evidence: 'none', agreed: '#1 confirmed', phase: 'clarifying' } },
      { key: 'diagram-draft', kind: 'diagram', title: 'x', body: '', remove: true },
    ] };
  });
  f.stop();
  say('alex', 'should discovery reuse the registry?');
  f.stop();
  await f.runPass('t');
  let b = db.listBoard();
  assert.deepEqual(b.map((c) => c.key).sort(), ['diagram-draft', 'now', 'structure']);
  assert.equal(b[0].key, 'now', 'the now card always comes first');
  assert.equal(b.find((c) => c.key === 'now').sections.agreed, 'nothing yet');
  assert.deepEqual(b.find((c) => c.key === 'structure').links, [{ label: 'registry', path: 'src/poi/index.js' }]);
  assert.ok(b.some((c) => c.key === 'diagram-draft' && c.kind === 'diagram'), 'keys are slugged');
  assert.ok(emitted.some((e) => e.type === 'board'));
  say('dana', 'the crosswalk then');
  f.stop();
  await f.runPass('t');
  b = db.listBoard();
  assert.equal(b.find((c) => c.key === 'now').sections.discussing, 'crosswalk shape');
  assert.ok(!b.some((c) => c.key === 'diagram-draft'), 'removed');
  assert.ok(b.some((c) => c.key === 'structure'), 'untouched cards stay');
  assert.equal(b.length, 2);
});

test('a changed prompt starts a fresh conversation instead of resuming the old one', async () => {
  const { db, f, say, driver } = room({ candidates: [], answers: [], open_questions: [], contribution: { kind: 'none', text: '' }, board: [] });
  f.stop();
  say('alex', 'one');
  f.stop();
  await f.runPass('t');
  assert.equal(driver.calls[0].resume, null);
  assert.equal(db.getMeta('facilitator_session_id'), 'fake-session');
  assert.ok(db.getMeta('facilitator_prompt_hash'));
  say('dana', 'two');
  f.stop();
  await f.runPass('t');
  assert.equal(driver.calls[1].resume, 'fake-session', 'same instructions: resume');
  db.setMeta('facilitator_prompt_hash', 'stale');
  say('alex', 'three');
  f.stop();
  await f.runPass('t');
  assert.equal(driver.calls[2].resume, null, 'instructions changed: fresh conversation');
  assert.match(driver.calls[2].prompt, /FRESH START/);
  say('alex', '@facilitator what do you think?');
  f.stop();
  await f.runPass('addressed');
  assert.match(driver.calls[3].prompt, /GIVE ONE/);
});

test('solo session: the facilitator is told so', async () => {
  const { db, f, say, driver } = room({ candidates: [], answers: [], open_questions: [], contribution: { kind: 'none', text: '' }, board: [] });
  db.raw.prepare("DELETE FROM participants WHERE id = 'dana'").run();
  f.stop();
  say('alex', "let's go with sqlite");
  f.stop();
  await f.runPass('t');
  assert.match(driver.calls[0].appendSystem, /SOLO SESSION: one person and agents/);
});

test('a fresh facilitator conversation opens with a title line for the resume picker; resumed passes do not repeat it', async () => {
  const { db, f, say, driver } = room({ candidates: [], answers: [], open_questions: [], contribution: { kind: 'none', text: '' }, board: [] }, { sessionId: 'repo-abc-20260924' });
  f.stop(); say('alex', 'one'); f.stop();
  await f.runPass('t');
  assert.match(driver.calls[0].prompt, /^Co-work room on repo: Decide v1 scope \(facilitator, session repo-abc-20260924\)\n\nPass trigger/);
  say('dana', 'two'); f.stop();
  await f.runPass('t');
  assert.doesNotMatch(driver.calls[1].prompt, /^Co-work room on/);
});
