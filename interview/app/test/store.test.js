import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/store.js';
import { SEED } from '../src/seed.js';

const get = (store, id) => store.list().find((incident) => incident.id === id);

test('store starts with the six seed incidents', () => {
  const store = createStore();
  assert.equal(store.list().length, 6);
  assert.deepEqual(store.list(), structuredClone(SEED));
});

test('resolve marks an incident resolved and records the update', () => {
  const store = createStore();
  store.resolve('INC-101');
  assert.equal(get(store, 'INC-101').status, 'resolved');
  assert.equal(get(store, 'INC-101').updatedMinAgo, 0);
});

test('reopen marks a resolved incident reopened and keeps its owner', () => {
  const store = createStore();
  store.reopen('INC-104');
  assert.equal(get(store, 'INC-104').status, 'reopened');
  assert.equal(get(store, 'INC-104').owner, 'Daniel');
  assert.match(get(store, 'INC-104').events.at(-1).text, /Reopened/);
});

test('reopen leaves an incident that is not resolved unchanged', () => {
  const store = createStore();
  store.reopen('INC-101');
  assert.deepEqual(get(store, 'INC-101'), structuredClone(SEED.find((incident) => incident.id === 'INC-101')));
});

test('resolve and reopen return null for an unknown id', () => {
  const store = createStore();
  assert.equal(store.resolve('INC-999'), null);
  assert.equal(store.reopen('INC-999'), null);
});

test('reset restores the seed after changes, and the seed itself is never changed', () => {
  const store = createStore();
  const before = structuredClone(SEED);
  store.resolve('INC-101');
  store.reopen('INC-104');
  assert.deepEqual(structuredClone(SEED), before);
  store.reset();
  assert.deepEqual(store.list(), before);
});

test('two stores do not share data', () => {
  const a = createStore();
  const b = createStore();
  a.resolve('INC-101');
  assert.equal(get(b, 'INC-101').status, 'new');
});
