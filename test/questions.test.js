import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { similarity, collapse, replaceOpen } from '../src/questions.js';

test('similarity treats rewordings as the same question', () => {
  assert.ok(similarity('Should discovery reuse the same POI schema/infra with a new tree built on top, or use a different approach?', 'Should discovery reuse the POI schema/infra with a new tree on top, or take a different approach entirely?') >= 0.6);
  assert.ok(similarity('What does decoupling the POI tree from a2a mean concretely', 'What do the babylon requirements say') < 0.6);
});

test('collapse folds a pile of near-duplicates; replaceOpen keeps one evolving set of at most five', () => {
  const db = openDb(':memory:');
  const add = (t) => db.addQuestion({ text: t });
  add('What does decoupling the POI tree from a2a mean concretely: a new schema, a separate service, or fewer a2a assumptions in src/poi/?');
  add('What does decoupling the POI tree from a2a mean concretely — a new consumer-agnostic schema, a separate service, or just fewer a2a-specific assumptions in src/poi/?');
  add('Should POI/experience discovery become a distinct consumer of the same registry, or a separate service entirely?');
  add('Should POI/experience discovery become a distinct consumer of the same registry, or a separate service/repo entirely, while a2a keeps being served?');
  add('Where do the babylon requirements live?');
  assert.equal(db.openQuestions().length, 5);
  const c = collapse(db);
  assert.equal(c.kept, 3); assert.equal(c.resolved, 2);
  const ids = db.openQuestions().map((q) => q.id);
  assert.deepEqual(ids, [1, 3, 5], 'the first of each cluster survives');

  // the facilitator's complete list: one reworded, one settled (babylon gone), one new, plus a duplicate of the new one and a sixth+ that get dropped
  const r = replaceOpen(db, [
    { raised_seq: 1, text: 'What does decoupling the POI tree from a2a mean concretely: schema, service, or fewer assumptions in src/poi/?' },
    { raised_seq: 1, text: 'Should discovery be a distinct consumer of the registry or a separate service?' },
    { raised_seq: 2, text: 'Should assign-roles.mjs emit the Babylon five role names as one shared table?' },
    { raised_seq: 2, text: 'Should assign-roles.mjs emit the Babylon standard five role names in one shared table for both consumers?' },
    { raised_seq: 3, text: 'q four' }, { raised_seq: 3, text: 'q five' }, { raised_seq: 3, text: 'q six' },
  ]);
  assert.deepEqual(r, { added: 3, updated: 2, resolved: 1 });
  const open = db.openQuestions();
  assert.equal(open.length, 5, 'capped at five');
  assert.equal(open[0].id, 1, 'the reworded question kept its identity');
  assert.match(open[0].text, /schema, service, or fewer assumptions/);
  assert.ok(!open.some((q) => /babylon requirements live/.test(q.text)), 'settled question resolved');
  assert.equal(open.filter((q) => /assign-roles/.test(q.text)).length, 1, 'duplicates within the list merged');
  db.close();
});
