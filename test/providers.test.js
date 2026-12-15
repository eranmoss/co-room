import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, chmodSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { codexDriver } from '../src/providers/codex.js';
import { makeDriver, providerNames, providerAvailable } from '../src/providers/index.js';
import { openDb } from '../src/db.js';
import { inviteAgent } from '../src/session.js';
import { AgentRouter } from '../src/agents.js';
import { fakeDriver } from '../src/facilitator/driver.js';

// A stand-in codex binary: records its argv, prints the JSONL the real one prints, writes the -o file.
function fakeCodex(dir, reply) {
  const p = join(dir, 'codex');
  writeFileSync(p, `#!/usr/bin/env bash
printf '%s\\n' "$@" > "${dir}/argv.txt"
out=""; prev=""
for a in "$@"; do if [ "$prev" = "-o" ]; then out="$a"; fi; prev="$a"; done
echo '{"type":"thread.started","thread_id":"thr-123"}'
echo '{"type":"turn.completed","usage":{"input_tokens":100,"output_tokens":20}}'
printf '%s' '${reply}' > "$out"
`);
  chmodSync(p, 0o755);
  return p;
}

test('codex driver: schema file, -o file, cwd, resume, instructions prepended; output parsed; tokens reported', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'codex-'));
  try {
    const bin = fakeCodex(dir, '{"text":"hello from codex","remember":""}');
    const d = codexDriver({ cwd: dir, bin });
    assert.equal(d.kind, 'codex');
    const r = await d.run({ prompt: 'the question', schema: { type: 'object' }, appendSystem: 'be brief' });
    assert.equal(r.ok, true);
    assert.deepEqual(r.output, { text: 'hello from codex', remember: '' });
    assert.equal(r.sessionId, 'thr-123');
    assert.deepEqual(r.tokens, { input: 100, output: 20 });
    assert.equal(r.costUsd, null);
    const raw = readFileSync(join(dir, 'argv.txt'), 'utf8'); const argv = raw.split('\n');
    assert.equal(argv[0], 'exec');
    assert.ok(argv.includes('--output-schema') && argv.includes('--json') && argv.includes('--sandbox') && argv.includes('read-only'));
    assert.equal(argv[argv.indexOf('-C') + 1], dir);
    assert.match(raw, /INSTRUCTIONS FOR THIS ROLE[^]*be brief[^]*---[^]*the question\n$/);
    const r2 = await d.run({ prompt: 'again', schema: { type: 'object' }, resume: 'thr-123' });
    const argv2 = readFileSync(join(dir, 'argv.txt'), 'utf8').split('\n');
    assert.deepEqual(argv2.slice(0, 3), ['exec', 'resume', 'thr-123']);
    assert.equal(r2.sessionId, 'thr-123');
    const bad = codexDriver({ cwd: dir, bin: fakeCodex(dir, 'not json') });
    const rb = await bad.run({ prompt: 'x', schema: { type: 'object' } });
    assert.equal(rb.ok, false); assert.match(rb.error, /did not return the schema/);
    const missing = codexDriver({ cwd: dir, bin: '/nonexistent/codex' });
    const rm = await missing.run({ prompt: 'x', schema: { type: 'object' } });
    assert.equal(rm.ok, false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('provider registry: claude and codex; unknown falls back to claude; availability by PATH', () => {
  assert.deepEqual(providerNames(), ['claude', 'codex']);
  assert.equal(makeDriver('codex', { cwd: '/tmp' }).kind, 'codex');
  assert.equal(makeDriver('claude', { cwd: '/tmp' }).kind, 'claude');
  assert.equal(makeDriver('gemini', { cwd: '/tmp' }).kind, 'claude');
  const prev = process.env.COROOM_CODEX_BIN;
  process.env.COROOM_CODEX_BIN = '/definitely/not/here';
  assert.equal(providerAvailable('codex'), false);
  if (prev === undefined) delete process.env.COROOM_CODEX_BIN; else process.env.COROOM_CODEX_BIN = prev;
});

test('an invited agent carries its provider and the router uses it', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'prov-'));
  const repo = join(dir, 'r'); execFileSync('git', ['init', '-q', repo]);
  try {
    const db = openDb(':memory:');
    db.createSession({ goal: 'g', repo, policy: 'any', repoConfig: {}, joinToken: 'j', hostToken: 'h' });
    db.insertParticipant({ id: 'facilitator', name: 'facilitator', kind: 'agent', role: 'facilitator' });
    db.insertParticipant({ id: 'alex', name: 'Alex', kind: 'human', token: 't1', isHost: true });
    const alex = db.participant('alex');
    const a = inviteAgent(db, alex, { name: 'cdx', cwd: repo, role: 'codex agent', provider: 'codex' });
    assert.equal(a.provider, 'codex');
    assert.match(db.message(db.maxSeq()).text, /invited agent @cdx \(Codex in/);
    const b = inviteAgent(db, alex, { name: 'cl', cwd: repo, role: 'claude agent' });
    assert.equal(b.provider, 'claude');
    const seen = [];
    const router = new AgentRouter({ db, makeDriver: (ag) => { seen.push(ag.provider); return fakeDriver({ text: 'ok', remember: '' }); }, post: (id, text, ref) => db.insertMessage({ participantId: id, kind: 'agent', text, ref }), emit: () => {} });
    const seq = db.insertMessage({ participantId: 'alex', kind: 'human', text: '@cdx and @cl hello' });
    await router.onMessage(db.message(seq));
    assert.deepEqual(seen.sort(), ['claude', 'codex']);
    db.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
