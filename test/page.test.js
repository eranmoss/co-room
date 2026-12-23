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
  assert.ok(js.lastIndexOf('connect(); } else if (waitToken)') > js.lastIndexOf('\nlet '), 'a reload connects only after every variable exists; earlier, it stops the whole page');
  assert.ok(js.indexOf('renderBoard') >= 0 && js.indexOf('data-ask') >= 0, 'the working surface renders cards with Ask about this');
});

test('the first screen explains itself: every state, who moves it, and the rules, without emoji that a machine may not draw', () => {
  const h = pageHtml(), at = (x) => { const i = h.indexOf(x); assert.ok(i > 0, x); return i; };
  for (const s of ['Proposed', 'Agreed', 'Confirmed', 'Authorized', 'Built']) at("['" + s + "', '");
  assert.ok(at('<div id="decisions">') < at('<div id="now"') && at('<div id="now"') < at('id="story"'), 'the tabs are in order: decisions, then the summary, then what the agents did');
  at('What can be undone is left to the agent.<br>What cannot is enforced by rules.');
  for (const id of ['howBtn', 'howDrawer', 'howSteps', 'agentStatus', 'askMenu', 'tabs', 'modes', 'preview', 'drawerHost', 'leaveBtn']) at('id="' + id + '"');
  at("btn: 'Resume builds'");   // a stopped queue says so at the top of the page, with the way out
  assert.doesNotMatch(h, /&#12[0-9]{4};/, 'icons are drawn, not emoji');
});
