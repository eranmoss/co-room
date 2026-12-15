import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, existsSync, readFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import WebSocket from 'ws';
import { createSession } from '../src/session.js';
import { startServer } from '../src/server.js';
import { startApp } from '../src/app.js';
import { fakeDriver } from '../src/facilitator/driver.js';
import { runAgentClient } from '../src/agent-client.js';
import { buildAgentPackage } from '../src/installer.js';

const quiet = () => fakeDriver({ candidates: [], answers: [], open_questions: [], contribution: { kind: 'none', text: '' }, board: [] });

test('a remote agent asks to enter, is let in, answers over its own connection, keeps memory on its side', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'remote-'));
  const repo = join(dir, 'repo'); execFileSync('git', ['init', '-q', repo]);
  const guestRepo = join(dir, 'guest-hub'); execFileSync('git', ['init', '-q', guestRepo]);
  try {
    const { db: setup, session } = createSession({ dbPath: join(dir, 's.db'), goal: 'remote', repo, style: 'quiet' });
    setup.close();
    const { db, url, close } = await startServer({ dbPath: join(dir, 's.db'), port: 0, driver: quiet() });
    try {
      const host = await (await fetch(url + '/api/join', { method: 'POST', body: JSON.stringify({ hostToken: session.hostToken, name: 'Alex' }) })).json();
      const hostWs = new WebSocket(url.replace('http', 'ws') + '/ws?token=' + host.token);
      await new Promise((r) => hostWs.once('open', r));
      const got = []; hostWs.on('message', (d) => got.push(JSON.parse(d)));

      // the guest's agent, driven by a fake Claude Code that answers from "its repo"
      const guestDrv = fakeDriver((req) => ({ text: 'bulk-publish, see src/billing/portal-publish.js:35', remember: 'the portal publishes via bulk-publish' }));
      const joinLink = url + '/join?t=' + session.joinToken;
      const clientP = runAgentClient({ joinUrl: joinLink, name: 'hub', repo: guestRepo, role: 'answers for the hub', owner: 'Dana', driver: guestDrv, log: () => {}, stateDir: join(dir, 'agent-state') });
      // host sees the request, with agent details, and lets it in
      let pend = [];
      for (let i = 0; i < 20 && !pend.length; i++) { await new Promise((r) => setTimeout(r, 100)); pend = db.listEntrants().filter((e) => e.kind === 'request' && e.status === 'waiting'); }
      assert.equal(pend.length, 1);
      const info = JSON.parse(pend[0].agent_json);
      assert.equal(info.owner, 'Dana'); assert.equal(info.repo, 'guest-hub'); assert.equal(info.role, 'answers for the hub');
      const dec = await fetch(url + '/api/decide', { method: 'POST', body: JSON.stringify({ token: host.token, id: pend[0].id, allow: true }) });
      assert.equal(dec.status, 200);
      const client = await clientP;
      const agent = db.listAgents()[0];
      assert.equal(agent.remote, true); assert.equal(agent.name, 'hub'); assert.equal(agent.owner, 'Dana');
      assert.equal(db.participant(agent.participantId).kind, 'agent');
      await new Promise((r) => setTimeout(r, 200));

      // someone addresses it; the answer comes back through the room
      hostWs.send(JSON.stringify({ type: 'message', text: '@hub which endpoint does the portal call?' }));
      let reply = null;
      for (let i = 0; i < 50 && !reply; i++) { await new Promise((r) => setTimeout(r, 100)); reply = got.find((m) => m.type === 'message' && m.message.participantId === agent.participantId); }
      assert.ok(reply, 'the remote agent answered');
      assert.match(reply.message.text, /bulk-publish/);
      assert.equal(guestDrv.calls.length, 1);
      assert.match(guestDrv.calls[0].prompt, /ADDRESSED TO YOU \(@hub\), by Alex/);
      assert.match(guestDrv.calls[0].appendSystem, /a remote machine \(guest-hub\)/);
      assert.equal(db.agentStats()[agent.participantId].runs, 1);
      assert.ok(existsSync(client.memFile), 'memory file lives on the guest side');
      assert.match(readFileSync(client.memFile, 'utf8'), /Remember: the portal publishes via bulk-publish/);
      const stateFile = join(dir, 'agent-state', Object.keys({})[0] || '');
      assert.equal(client.state().sessionId, 'fake-session');

      // offline agent: a clear message, not a hang
      client.stop();
      await new Promise((r) => setTimeout(r, 200));
      hostWs.send(JSON.stringify({ type: 'message', text: '@hub still there?' }));
      let err = null;
      for (let i = 0; i < 50 && !err; i++) { await new Promise((r) => setTimeout(r, 100)); err = got.find((m) => m.type === 'message' && /not connected right now/.test(m.message.text)); }
      assert.ok(err, 'an offline remote agent is reported, not awaited forever');
      hostWs.close();
    } finally { close(); }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the app serves the guest installer and the agent package', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'inst-'));
  const ws = join(dir, 'w'); execFileSync('git', ['init', '-q', join(ws, 'a')]);
  const app = await startApp({ port: 0, roots: [ws], sessionsDir: join(dir, 'sessions'), driver: quiet(), agentDriver: fakeDriver({ text: '', remember: '' }), log: () => {} });
  try {
    const sh = await (await fetch(app.url + '/install.sh?join=' + encodeURIComponent(app.url + '/s/x/join?t=abc') + '&name=hub&repo=' + encodeURIComponent('~/work/hub') + '&role=' + encodeURIComponent("answers for the hub's API"))).text();
    assert.match(sh, /^#!\/usr\/bin\/env bash/);
    assert.match(sh, /coroom-agent\.tgz/);
    assert.match(sh, /JOIN='[^']*\/s\/x\/join\?t=abc'/);
    assert.match(sh, /NAME='hub'/);
    assert.match(sh, /ROLE='answers for the hubs API'/, 'quotes are stripped, never allowed to break the shell');
    assert.match(sh, /exec "\$RUN"/);
    const bare = await (await fetch(app.url + '/install.sh')).text();
    assert.match(bare, /read -r -p/, 'without answers it asks in the terminal');
    const tgz = await fetch(app.url + '/coroom-agent.tgz');
    assert.equal(tgz.status, 200);
    assert.equal(tgz.headers.get('content-type'), 'application/gzip');
    const buf = Buffer.from(await tgz.arrayBuffer());
    assert.ok(buf.length > 1000);
    assert.equal(buf[0], 0x1f, 'gzip magic');
  } finally { await app.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('the agent package holds every file the agent command imports, and loads on its own', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pkg-'));
  try {
    const tgz = buildAgentPackage(join(dir, 'dist'));
    const out = join(dir, 'unpacked'); mkdirSync(out);
    execFileSync('tar', ['-xzf', tgz, '-C', out]);
    const pkg = join(out, 'coroom-agent');
    for (const f of ['bin/coroom-agent.js', 'src/agent-client.js', 'src/env.js', 'src/facilitator/driver.js', 'src/facilitator/stream.js', 'src/providers/index.js', 'src/providers/codex.js']) assert.ok(existsSync(join(pkg, f)), f + ' is in the package');
    // The guest's machine has only this folder plus its one dependency: load the client from it.
    symlinkSync(join(import.meta.dirname, '..', 'node_modules'), join(pkg, 'node_modules'));
    execFileSync(process.execPath, ['--input-type=module', '-e', 'await import(' + JSON.stringify(join(pkg, 'src', 'agent-client.js')) + ')'], { stdio: 'pipe' });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('every participant can get their own single-use agent link and install line', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'byoa-'));
  const repo = join(dir, 'repo'); execFileSync('git', ['init', '-q', repo]);
  try {
    const { db: setup, session } = createSession({ dbPath: join(dir, 's.db'), goal: 'g', repo, style: 'quiet' });
    setup.close();
    const { db, url, close } = await startServer({ dbPath: join(dir, 's.db'), port: 0, driver: quiet() });
    try {
      const host = await (await fetch(url + '/api/join', { method: 'POST', body: JSON.stringify({ hostToken: session.hostToken, name: 'Alex' }) })).json();
      const rq = await (await fetch(url + '/api/request', { method: 'POST', body: JSON.stringify({ joinToken: session.joinToken, name: 'Dana' }) })).json();
      const pend = db.listEntrants().find((e) => e.kind === 'request' && e.status === 'waiting');
      await fetch(url + '/api/decide', { method: 'POST', body: JSON.stringify({ token: host.token, id: pend.id, allow: true }) });
      const dana = await (await fetch(url + '/api/wait?w=' + rq.waitToken)).json();
      const a1 = await (await fetch(url + '/api/agentlink', { method: 'POST', body: JSON.stringify({ token: dana.token, name: 'hub', repo: '~/work/hub', role: 'answers for the hub' }) })).json();
      assert.match(a1.install, /^curl -fsSL "http:\/\/127\.0\.0\.1:\d+\/install\.sh\?join=[^"]+&name=hub&repo=%7E%2Fwork%2Fhub&role=answers\+for\+the\+hub" \| bash$/);
      assert.match(a1.joinLink, /\/join\?i=/);
      assert.equal(a1.local, true);
      const a2 = await (await fetch(url + '/api/agentlink', { method: 'POST', body: JSON.stringify({ token: dana.token }) })).json();
      assert.equal(a2.joinLink, a1.joinLink, 'the same open link is reused');
      const h = await (await fetch(url + '/api/agentlink', { method: 'POST', body: JSON.stringify({ token: host.token }) })).json();
      assert.notEqual(h.joinLink, a1.joinLink, 'each person has their own');
      // the link admits an agent request, once
      const inv = new URL(a1.joinLink).searchParams.get('i');
      const ar = await fetch(url + '/api/request', { method: 'POST', body: JSON.stringify({ inviteToken: inv, name: 'hub', agent: { role: 'r', repo: 'x', owner: 'Dana' } }) });
      assert.equal(ar.status, 200);
      const e = db.listEntrants().find((x) => x.kind === 'request' && x.name === 'hub');
      await fetch(url + '/api/decide', { method: 'POST', body: JSON.stringify({ token: host.token, id: e.id, allow: true }) });
      const again = await fetch(url + '/api/request', { method: 'POST', body: JSON.stringify({ inviteToken: inv, name: 'hub2', agent: { role: 'r', repo: 'x', owner: 'Dana' } }) });
      assert.equal(again.status, 400, 'single use');
    } finally { close(); }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
