import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { pageHtml } from '../src/page.js';

// The page script lives inside a template literal, where a backslash is an escape. A regex that
// loses one becomes a syntax error that silently kills the whole page. Compile it every run.
test('the page script compiles', () => {
  const h = pageHtml();
  const js = h.slice(h.lastIndexOf('<script>') + 8, h.lastIndexOf('</script>'));
  const dir = mkdtempSync(join(tmpdir(), 'page-'));
  try {
    const f = join(dir, 'page-script.js');
    writeFileSync(f, js);
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  } finally { rmSync(dir, { recursive: true, force: true }); }
  assert.match(js, /\[\/\]\[\/\]\(127\[\.\]0\[\.\]0\[\.\]1\|localhost\)/, 'the local-address regex is written without backslashes');
  assert.ok(js.indexOf('String.fromCharCode(9)') >= 0, 'the mention boundary check avoids regex backslashes');
  assert.ok(js.indexOf('renderBoard') >= 0 && js.indexOf('data-ask') >= 0, 'the working surface renders cards with Ask about this');
});
