import { execFileSync } from 'node:child_process';

// Verification of a built change. A passing suite shows that nothing known broke; it does not show that
// the agreed behaviour changed. So after the suite passes, the room also runs the change's own tests
// against the code as it was before. A new test that fails there and passes with the change is the proof.

function git(cwd, args) { return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); }

// The usual places and names of tests, across languages.
export function isTestFile(path) {
  const parts = String(path).split('/'), name = parts.pop();
  return parts.some((p) => /^(tests?|__tests__|specs?|e2e)$/i.test(p)) || /[._-](test|spec)\.[a-z]+$/i.test(name) || /^test_.*\.py$/.test(name);
}

const plain = (s) => String(s || '').replace(/\x1b\[[0-9;]*m/g, '');

// What a test run said: how many passed and failed, and which. Counts come from the runner's own closing
// lines (node, jest, vitest, pytest); names where the runner prints them. Unknown formats give nulls, never guesses.
export function parseTests(output) {
  const s = plain(output);
  let passed = null, failed = null;
  const count = (word) => { const m = [...s.matchAll(new RegExp(`^(?:ℹ|#)\\s+${word}\\s+(\\d+)\\s*$`, 'gm'))].pop(); return m ? Number(m[1]) : null; };
  passed = count('pass'); failed = count('fail');
  if (passed == null) {
    const line = [...s.matchAll(/^.*\b\d+ (?:passed|failed)\b.*$/gm)].map((m) => m[0]).filter((l) => !/^\s*(Test Files|Test Suites)\b/.test(l)).pop();
    if (line) { const n = (w) => { const m = line.match(new RegExp(`(\\d+) ${w}`)); return m ? Number(m[1]) : 0; }; passed = n('passed'); failed = n('failed'); }
  }
  const pass = new Set(), fail = new Set();
  for (const l of s.split('\n')) {
    let m;
    if ((m = l.match(/^\s*[✔✓]\s+(.+?)(?:\s+\(\d[\d.]*\s*m?s\))?(?:\s+#.*)?$/))) pass.add(m[1]);
    else if ((m = l.match(/^\s*[✖✕×]\s+(.+?)(?:\s+\(\d[\d.]*\s*m?s\))?$/)) && !/^failing tests:?$/.test(m[1])) fail.add(m[1]);
    else if ((m = l.match(/^\s*not ok \d+ - (.+?)(?:\s+#.*)?$/))) fail.add(m[1]);
    else if ((m = l.match(/^\s*ok \d+ - (.+?)(?:\s+#.*)?$/))) pass.add(m[1]);
    else if ((m = l.match(/^FAILED (\S+)/))) fail.add(m[1]);
  }
  for (const n of fail) pass.delete(n);
  return { passed, failed, total: passed == null ? null : passed + (failed || 0), pass: [...pass], fail: [...fail] };
}

// Compares three runs: the suite with the change, the old suite on the old code, the new tests on the old code.
// Says "proved" only when a test passes now and fails without the change, for a reason other than having failed before.
export function compareRuns({ after, before, old, testFiles }) {
  const a = parseTests(after.output), b = before ? parseTests(before.output) : null, o = old ? parseTests(old.output) : null;
  const named = !!(b && a.pass.length && b.pass.length);
  const missing = named ? b.pass.filter((n) => !a.pass.includes(n) && !a.fail.includes(n)) : [];
  const added = named ? a.pass.filter((n) => !b.pass.includes(n) && !b.fail.includes(n)) : [];
  let proof;
  if (a.total === 0) proof = { state: 'none_ran', tests: [] };
  else if (!testFiles.length) proof = { state: 'no_tests', tests: [] };
  else if (!old || !before || old.cut || before.cut) proof = { state: 'not_run', tests: [], reason: (old && old.cut) || (before && before.cut) || 'the old code could not be checked' };
  else {
    // A test file that cannot even load on the old code is reported by its file name; it counts for the tests in it.
    const files = o.fail.filter((n) => testFiles.some((f) => n === f || n.endsWith('/' + f)));
    const tests = o.fail.filter((n) => a.pass.includes(n));
    const byName = a.pass.length > 0 && (o.fail.length > 0 || o.pass.length > 0);
    const proved = byName ? tests.length > 0 || (files.length > 0 && added.length > 0) : before.ok && !old.ok;
    proof = { state: proved ? 'proved' : 'not_proved', tests: (tests.length ? tests : files).slice(0, 8), failed: o.failed };
  }
  return { passed: a.passed, failed: a.failed, total: a.total, failing: a.fail.slice(0, 8), existing: b && b.passed, existingFailed: b && !before.ok ? (b.failed ?? 0) : 0, added: named ? added.length : null, missing: missing.slice(0, 8), proof };
}

// One word for the card. "verified" is the strict one: the whole suite passes, a new test fails without the
// change, and no test that used to pass has disappeared.
export function verdictOf(check) {
  if (!check) return 'unchecked';
  if (!check.ok) return 'failed';
  return check.proof && check.proof.state === 'proved' && !(check.missing || []).length ? 'verified' : 'passed';
}

// The same in one line, for the conversation.
export function verdictLine(check) {
  const v = verdictOf(check);
  if (v === 'unchecked') return '';
  const n = check.total === 0 ? 'no test ran' : check.total != null ? `${check.passed} of ${check.total} tests pass` : v === 'failed' ? '' : 'the check passes';
  if (v === 'failed') return `Checks failed${n ? `: ${n}` : ''}${(check.failing || []).length ? `. Failing: ${check.failing.slice(0, 3).join('; ')}` : ''}.`;
  const p = check.proof || {};
  if (v === 'verified') return `Verified: ${n}. ${p.tests.length === 1 ? '1 test in this change fails without it and passes with it' : `${p.tests.length || 'The'} tests in this change fail without it and pass with it`}.`;
  return `Checks passed: ${n}. ${(check.missing || []).length ? `${check.missing.length} earlier test${check.missing.length === 1 ? ' is' : 's are'} gone or renamed, so a person should look.` : p.state === 'none_ran' ? 'So this says nothing about the change.' : p.state === 'no_tests' ? 'No test was added for the new behaviour.' : p.state === 'not_proved' ? 'The tests in this change also pass without it, so they do not prove it.' : 'The comparison with the old code did not run.'}`;
}

// Runs the configured check on the old code, inside the worktree the room made, after the change is committed
// there. First the old suite as it was, then with the change's test files on top. The committed change is put
// back afterwards, and that is checked, not assumed.
export async function compareWithOld({ dir, base, run, say = () => {} }) {
  const head = git(dir, ['rev-parse', 'HEAD']);
  const from = git(dir, ['merge-base', base, head]);
  const testFiles = git(dir, ['diff', '--name-only', '--no-renames', '--diff-filter=d', '-z', from, head]).split('\0').filter((f) => f && isTestFile(f));
  let before = null, old = null;
  try {
    git(dir, ['read-tree', '-u', '--reset', from]);
    say('running the original tests on the original code');
    before = await run();
    if (testFiles.length && !before.cut) {
      git(dir, ['checkout', head, '--', ...testFiles]);
      say('running the new tests on the original code; they should fail there');
      old = await run();
    }
  } finally {
    git(dir, ['reset', '-q', '--hard', head]);
    if (git(dir, ['diff', '--name-only', head])) throw new Error('the change could not be put back after the comparison');
  }
  return { before, old, testFiles };
}
