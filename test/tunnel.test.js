import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { startTunnel, verifiedTunnel, startNgrok, providers } from '../src/tunnel.js';

function fakeBin(script) {
  const dir = mkdtempSync(join(tmpdir(), 'cf-'));
  const p = join(dir, 'cloudflared');
  writeFileSync(p, script);
  chmodSync(p, 0o755);
  return { p, clean: () => rmSync(dir, { recursive: true, force: true }) };
}

test('tunnel: reads the public URL from the process output and stops it on demand', async () => {
  const b = fakeBin('#!/bin/sh\necho "INF Requesting new quick Tunnel" 1>&2\nsleep 0.2\necho "INF |  https://sunny-fox-1234.trycloudflare.com  |" 1>&2\ntrap "exit 0" TERM\nwhile true; do sleep 0.1; done\n');
  try {
    let exited = false;
    const t = await startTunnel({ port: 4400, bin: b.p, onExit: () => { exited = true; } });
    assert.equal(t.url, 'https://sunny-fox-1234.trycloudflare.com');
    await t.stop();
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(exited, true);
  } finally { b.clean(); }
});

test('tunnel: a process that dies without a URL is an error, and a missing binary is an error', async () => {
  const b = fakeBin('#!/bin/sh\necho "ERR failed to connect" 1>&2\nexit 1\n');
  try {
    await assert.rejects(startTunnel({ port: 4400, bin: b.p }), /exited \(1\) before giving a URL/);
  } finally { b.clean(); }
  await assert.rejects(startTunnel({ port: 4400, bin: '/nonexistent/cloudflared' }), /could not start/);
});

test('verifiedTunnel: an address that never answers is dropped and a fresh one is tried; all failing is an error', async () => {
  const b = fakeBin('#!/bin/sh\necho "INF |  https://try-$$.trycloudflare.com  |" 1>&2\ntrap "exit 0" TERM\nwhile true; do sleep 0.1; done\n');
  try {
    const seen = [];
    const t = await verifiedTunnel({ port: 1, bin: b.p, attempts: 3, verifyMs: 10, env: {}, onAttempt: (i, u) => seen.push(u), verify: async (u) => seen.length === 2 });
    assert.equal(seen.length, 2, 'second attempt answered');
    assert.notEqual(seen[0], seen[1], 'a fresh process means a fresh hostname');
    assert.equal(t.url, seen[1]);
    await t.stop();
    await assert.rejects(verifiedTunnel({ port: 1, bin: b.p, attempts: 2, verifyMs: 10, env: {}, verify: async () => false }), /no tunnel provider gave a reachable address/);
    await new Promise((r) => setTimeout(r, 100));
  } finally { b.clean(); }
});

test('ngrok: via the library with an injected forward; providers order puts ngrok first only with a token', async () => {
  assert.deepEqual(providers({}), ['cloudflare']);
  assert.deepEqual(providers({ NGROK_AUTHTOKEN: 'x' }), ['ngrok', 'cloudflare']);
  let closed = 0;
  const forward = async (o) => { assert.equal(o.addr, '127.0.0.1:1'); assert.equal(o.authtoken, 'x'); return { url: () => 'https://abc-12.ngrok-free.dev', close: async () => { closed++; } }; };
  const t = await startNgrok({ port: 1, env: { NGROK_AUTHTOKEN: 'x' }, forward });
  assert.equal(t.url, 'https://abc-12.ngrok-free.dev');
  assert.equal(t.provider, 'ngrok');
  await t.stop(); await t.stop();
  assert.equal(closed, 1, 'stop is idempotent');
  const seen = [];
  const v = await verifiedTunnel({ port: 1, env: { NGROK_AUTHTOKEN: 'x' }, forward, onAttempt: (i, u, p) => seen.push(p), verify: async () => true });
  assert.equal(v.provider, 'ngrok');
  assert.deepEqual(seen, ['ngrok']);
  await assert.rejects(startNgrok({ port: 1, env: {} }), /no NGROK_AUTHTOKEN/);
  await assert.rejects(startNgrok({ port: 1, env: { NGROK_AUTHTOKEN: 'x' }, forward: async () => { throw new Error('authentication failed'); } }), /ngrok: authentication failed/);
});
