import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Previews } from '../src/preview.js';

const up = async (url) => { try { return (await fetch(url, { signal: AbortSignal.timeout(1500) })).status; } catch { return 0; } };

test('preview: starts the changed app from its folder on a free port, reports ready only when it answers, and stops what it started', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'preview-'));
  writeFileSync(join(dir, 'app.js'), "require('http').createServer((q, s) => s.end('updated app')).listen(process.env.PORT, '127.0.0.1');\n");
  const changes = [];
  const pv = new Previews({ config: { command: 'node app.js', url: 'http://127.0.0.1:{port}/' }, onChange: () => changes.push(1), pollMs: 100 });
  try {
    assert.equal(pv.enabled, true);
    const p = await pv.start({ key: 1, dir, sha: 'abc1234' });
    assert.equal(p.status, 'ready');
    assert.equal(p.sha, 'abc1234');
    assert.equal(await (await fetch(p.url)).text(), 'updated app');
    assert.ok(changes.length >= 2, 'the room is told when it starts and when it is ready');
    assert.equal(pv.stop(1), true);
    await new Promise((r) => setTimeout(r, 400));
    assert.equal(await up(p.url), 0, 'the preview process is gone');
    assert.equal(pv.get(1).status, 'stopped');

    // a command that dies is a failed preview with a reason, not a link to nothing
    const bad = new Previews({ config: { command: 'echo cannot find module >&2; exit 2' }, pollMs: 100, readyTimeoutMs: 3000 });
    const b = await bad.start({ key: 7, dir });
    assert.equal(b.status, 'failed');
    assert.match(b.reason, /exited \(2\).*cannot find module/);
    bad.stopAll();

    // a command that runs but never answers times out and is stopped
    const mute = new Previews({ config: { command: 'sleep 30' }, pollMs: 100, readyTimeoutMs: 600 });
    const m = await mute.start({ key: 8, dir });
    assert.equal(m.status, 'failed');
    assert.match(m.reason, /no answer at http/);
    mute.stopAll();

    assert.equal(new Previews({ config: null }).enabled, false);
  } finally { pv.stopAll(); rmSync(dir, { recursive: true, force: true }); }
});
