import test from 'node:test';
import assert from 'node:assert/strict';
import { needsAttention } from '../src/triage.js';

const incident = (status, owner = null) => ({ id: 'INC-1', title: 't', service: 's', severity: 'sev2', status, owner });

test('new + no owner: needs attention', () => {
  assert.equal(needsAttention(incident('new')), true);
});

test('new + owned: does not need attention', () => {
  assert.equal(needsAttention(incident('new', 'Maya')), false);
});

test('reopened + owned: does not need attention', () => {
  assert.equal(needsAttention(incident('reopened', 'Daniel')), false);
});

test('resolved: does not need attention, owned or not', () => {
  assert.equal(needsAttention(incident('resolved', 'Daniel')), false);
  assert.equal(needsAttention(incident('resolved')), false);
});
