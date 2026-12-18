import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { prepare } from '../interview/seed.js';
import { DECISIONS } from '../interview/scenario.js';
import { openSession, join as joinRoom } from '../src/session.js';
import { act } from '../src/decisions.js';

const scratch = () => mkdtempSync(join(tmpdir(), 'coroom-interview-'));

test('interview: a fresh repo and room, three agreed decisions with real evidence, nothing confirmed in advance', () => {
  const run = prepare({ root: scratch(), id: 'interview-a' });
  const git = (...a) => execFileSync('git', ['-C', run.repo, ...a], { encoding: 'utf8' }).trim();
  assert.equal(git('status', '--short'), '');
  assert.equal(git('log', '--format=%an <%ae>'), 'co-room demo <demo@example.com>');
  const { db, session } = openSession(run.dbPath);
  const ds = db.listDecisions();
  assert.deepEqual(ds.map((d) => [d.type, d.status]), DECISIONS.map(() => ['BUILD', 'agreed']));
  for (const d of ds) {
    assert.deepEqual(d.evidence.problems, []);
    assert.equal(d.evidence.supporters.length, 1);
    assert.ok(d.evidence.acceptance.length >= 2);
  }
  assert.equal(db.getMeta('facilitator_last_seq'), db.maxSeq(), 'the facilitator does not read the sample conversation again');
  // The host did not propose any of them, so the host can confirm and then authorize each one.
  const host = joinRoom(db, { hostToken: session.hostToken, name: 'Host' });
  for (const d of ds) {
    act(db, host, d.id, 'confirm');
    assert.equal(act(db, host, d.id, 'authorize').status, 'authorized');
  }
  db.close();
});

test('interview: starting again makes a new copy and leaves the earlier run as it was', () => {
  const root = scratch();
  const a = prepare({ root, id: 'interview-a' }), b = prepare({ root, id: 'interview-b' });
  assert.notEqual(a.repo, b.repo);
  assert.notEqual(a.dbPath, b.dbPath);
  assert.throws(() => prepare({ root, id: 'interview-a' }), /already exists/);
});

// The one-line fix is only a demo if the bug is really there: the README says one thing, the code another.
test('interview: the sample app still has the bug that decision 1 fixes', async () => {
  const { needsAttention } = await import('../interview/app/src/triage.js');
  assert.equal(needsAttention({ status: 'reopened', owner: null }), false);
  assert.match(readFileSync(new URL('../interview/app/README.md', import.meta.url), 'utf8'), /Open means new or reopened/);
});
