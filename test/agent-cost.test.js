import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createSession, openSession } from '../src/session.js';
import { RESTRICTED } from '../src/facilitator/stream.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test('cost: a resumed conversation reports a running total; the room records what each call added', () => {
  const dir = mkdtempSync(join(tmpdir(), 'coroom-cost-'));
  const dbPath = join(dir, 'a.db');
  execFileSync('git', ['init', '-q', dir]);
  let { db } = createSession({ dbPath, goal: 'g', repo: dir });
  const pass = (costUsd, agentSessionId) => db.finishPass(db.startPass({ fromSeq: 0, toSeq: 0, versions: {}, trigger: 't' }), { costUsd, agentSessionId });
  pass(0.05, 's1'); pass(0.08, 's1');
  db.close();
  db = openSession(dbPath).db;             // the last total survives a restart
  pass(0.10, 's1');
  near(db.passStats().cost, 0.10);
  pass(0.04, 's2');                        // a new conversation starts its own count
  near(db.passStats().cost, 0.14);
  pass(null, 's2');                        // a call with no figure changes nothing
  near(db.passStats().cost, 0.14);
  db.recordAgentRun({ agentId: 'a1', ok: true, costUsd: 0.5, sessionId: 'r1' });
  db.recordAgentRun({ agentId: 'a1', ok: false, costUsd: 1.6, sessionId: 'r1' });
  near(db.agentStats().a1.costUsd, 1.6);
  db.close();
});

test('room agents never get the MCP servers of the host account', () => {
  assert.ok(RESTRICTED.includes('--restricted') && RESTRICTED.includes('--strict-mcp-config'));
});
