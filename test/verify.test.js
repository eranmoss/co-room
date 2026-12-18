import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir, homedir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { parseTests, isTestFile, compareRuns, verdictOf, verdictLine } from '../src/verify.js';
import { createExecutor } from '../src/executor.js';
import { fakeStream } from '../src/facilitator/stream.js';

const g = (cwd, args) => execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const T = (name, body) => `test(${JSON.stringify(name)}, () => { ${body} });\n`;
const HEAD = "import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { open } from '../src/rule.js';\n";
const NEW = T('new is open', "assert.equal(open('new'), true);"), DONE = T('resolved is not open', "assert.equal(open('resolved'), false);");
const REOPENED = T('reopened is open', "assert.equal(open('reopened'), true);");

// A small repo with a real bug and a real suite; each build is a scripted agent that writes files.
async function build(files, { check = 'node --test' } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'verify-')), repo = join(dir, 'repo');
  try {
    for (const d of ['src', 'test']) mkdirSync(join(repo, d), { recursive: true });
    writeFileSync(join(repo, 'package.json'), '{"type":"module"}\n');
    writeFileSync(join(repo, 'src/rule.js'), "export const open = (s) => s === 'new';\n");
    writeFileSync(join(repo, 'test/rule.test.js'), HEAD + NEW + DONE);
    g(dir, ['init', '-q', '-b', 'main', repo]); g(repo, ['add', '-A']); g(repo, ['commit', '-q', '-m', 'start']);
    const steps = [];
    const stream = fakeStream(async (req) => { for (const [f, t] of Object.entries(files)) writeFileSync(join(req.cwd, f), t); return { events: [], text: 'done' }; });
    const r = await createExecutor({ repo, sessionId: 'sess-ver-1', root: join(dir, 'worktrees'), stream, check, keepWorktree: true, fixAttempts: 0 }).execute({ id: 1, version: 1, text: 'Reopened is open' }, { onProgress: (t) => steps.push(t) });
    const now = {}; for (const f of Object.keys(files)) now[f] = readFileSync(join(r.artifacts.worktree, f), 'utf8');
    return { r, steps, check: r.artifacts.check, now, dirty: g(r.artifacts.worktree, ['status', '--porcelain']) };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
const FIXED = "export const open = (s) => s !== 'resolved';\n";

test('verified: the suite passes, and the new test fails without the change; the change is put back afterwards', async () => {
  const files = { 'src/rule.js': FIXED, 'test/rule.test.js': HEAD + NEW + DONE + REOPENED };
  const { r, steps, check, now, dirty } = await build(files);
  assert.equal(check.verdict, 'verified');
  assert.deepEqual([check.passed, check.failed, check.total, check.existing, check.added], [3, 0, 3, 2, 1]);
  assert.deepEqual(check.proof, { state: 'proved', tests: ['reopened is open'], failed: 1 });
  assert.equal(verdictLine(check), 'Verified: 3 of 3 tests pass. 1 test in this change fails without it and passes with it.');
  assert.deepEqual(now, files, 'the worktree holds the change, not the original code'); assert.equal(dirty, '');
  assert.deepEqual(r.artifacts.logs.map((l) => [l.run, l.ok]), [['after', true], ['old', false], ['before', true]]);
  for (const l of r.artifacts.logs) assert.ok(!l.output.includes(tmpdir() + '/verify-') && !l.output.includes(homedir()), 'no path of this machine in the output');
  assert.ok(steps.some((s) => /^verified: 1 of the tests in this change/.test(s)));
});

test('not verified: no new test, a test that proves nothing, or a test that disappeared', async () => {
  const none = (await build({ 'src/rule.js': FIXED })).check;
  assert.deepEqual([none.verdict, none.proof.state], ['passed', 'no_tests']);
  assert.match(verdictLine(none), /^Checks passed: 2 of 2 tests pass\. No test was added/);
  const empty = (await build({ 'src/rule.js': FIXED, 'test/rule.test.js': HEAD + NEW + DONE + T('always fine', 'assert.ok(true);') })).check;
  assert.deepEqual([empty.verdict, empty.proof.state], ['passed', 'not_proved']);
  const gone = (await build({ 'src/rule.js': FIXED, 'test/rule.test.js': HEAD + NEW + REOPENED })).check;
  assert.deepEqual([gone.verdict, gone.proof.state, gone.missing], ['passed', 'proved', ['resolved is not open']], 'proved, but a deleted test keeps it from being verified');
});

test('a failing test is never verified: the card gets the count and the name, and nothing is compared', async () => {
  const { r, check } = await build({ 'src/rule.js': 'export const open = () => true;\n', 'test/rule.test.js': HEAD + NEW + DONE + REOPENED });
  assert.equal(r.status, 'failed'); assert.equal(r.artifacts.outcome, 'check_failed');
  assert.equal(check.verdict, 'failed'); assert.deepEqual([check.passed, check.failed, check.failing], [2, 1, ['resolved is not open']]);
  assert.equal(verdictLine(check), 'Checks failed: 2 of 3 tests pass. Failing: resolved is not open.');
  assert.deepEqual(r.artifacts.logs.map((l) => l.run), ['after']);
});

test('a new test file that cannot load on the original code counts for the tests in it', async () => {
  const { check } = await build({ 'src/rule.js': FIXED + 'export const label = (s) => s.toUpperCase();\n', 'test/label.test.js': "import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { label } from '../src/rule.js';\n" + T('label shouts', "assert.equal(label('new'), 'NEW');") });
  assert.equal(check.verdict, 'verified'); assert.deepEqual(check.proof.tests, ['test/label.test.js']); assert.equal(check.existing, 2);
});

test('a run on the original code that was cut short proves nothing', () => {
  const after = { ok: true, output: '✔ a (1ms)\n✔ b (1ms)\nℹ pass 2\nℹ fail 0' }, before = { ok: true, output: '✔ a (1ms)\nℹ pass 1\nℹ fail 0' };
  const c = { ok: true, ...compareRuns({ after, before, old: { ok: false, cut: 'it ran out of time', output: '' }, testFiles: ['test/b.test.js'] }) };
  assert.deepEqual([c.proof.state, verdictOf(c)], ['not_run', 'passed']);
  assert.equal(verdictOf(null), 'unchecked'); assert.equal(verdictLine(null), '');
});

test('test output: counts and names from the common runners, and no guess for the rest', () => {
  assert.deepEqual(parseTests('✔ one (0.4ms)\n✖ two (1.2ms)\nℹ tests 2\nℹ pass 1\nℹ fail 1\n✖ failing tests:\n✖ two (1.2ms)'), { passed: 1, failed: 1, total: 2, pass: ['one'], fail: ['two'] });
  assert.deepEqual(parseTests('ok 1 - one\nnot ok 2 - two\n# pass 1\n# fail 1'), { passed: 1, failed: 1, total: 2, pass: ['one'], fail: ['two'] });
  assert.deepEqual(parseTests('  ✓ one (3 ms)\n  ✕ two (1 ms)\nTest Suites: 1 failed, 1 total\nTests:       1 failed, 1 passed, 2 total'), { passed: 1, failed: 1, total: 2, pass: ['one'], fail: ['two'] });
  const py = parseTests('FAILED tests/test_a.py::test_two - assert 1 == 2\n===== 1 failed, 5 passed in 0.12s =====');
  assert.deepEqual([py.passed, py.failed, py.fail], [5, 1, ['tests/test_a.py::test_two']]);
  assert.deepEqual(parseTests('all good'), { passed: null, failed: null, total: null, pass: [], fail: [] });
  for (const f of ['test/a.js', 'src/__tests__/a.ts', 'src/a.test.js', 'pkg/a_test.go', 'tests/test_a.py', 'test_a.py', 'spec/a_spec.rb']) assert.ok(isTestFile(f), f);
  for (const f of ['src/a.js', 'src/latest.js', 'docs/testing.md', 'src/contest/a.js']) assert.ok(!isTestFile(f), f);
});
