import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, symlinkSync } from 'node:fs';
import { join, basename } from 'node:path';
import { tmpdir, homedir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { request } from 'node:http';
import WebSocket from 'ws';
import { prepare } from '../interview/seed.js';
import { startServer } from '../src/server.js';
import { startApp } from '../src/app.js';
import { openSession } from '../src/session.js';
import { fakeDriver } from '../src/facilitator/driver.js';
import { GuestAccess } from '../src/tunnel.js';
import { RESTRICTED } from '../src/facilitator/stream.js';

// What someone who was let in as a guest can get out of the room, tried over the same HTTP and WebSocket
// calls the page uses. Everything here is what an interviewer, or anyone with the link, could type.
const EMPTY = { candidates: [], answers: [], open_questions: [] };
const driver = () => fakeDriver(() => EMPTY);
const post = async (url, body, headers = {}) => { const r = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) }); return { status: r.status, body: await r.json().catch(() => null) }; };

async function enter(base, session, name) {
  const { token: host } = (await post(`${base}/api/join`, { hostToken: session.hostToken, name: 'Host' })).body;
  const { waitToken } = (await post(`${base}/api/request`, { joinToken: session.joinToken, name })).body;
  const ws = new WebSocket(`${base.replace('http', 'ws')}/ws?token=${host}`);
  const hello = await new Promise((r) => ws.once('message', (d) => r(JSON.parse(d))));
  await post(`${base}/api/decide`, { token: host, id: hello.lobby.pending[0].id, allow: true });
  ws.close();
  const { token: guest } = await (await fetch(`${base}/api/wait?w=${waitToken}`)).json();
  return { host, guest };
}
async function listen(base, token) {
  const all = []; const ws = new WebSocket(`${base.replace('http', 'ws')}/ws?token=${token}`);
  ws.on('message', (d) => all.push(String(d)));
  await new Promise((r) => ws.once('message', r));
  return { all, ws };
}

test('a guest in the interview room: no host links, no other people\'s tokens, no paths, no files outside the repo, no host actions', async () => {
  const root = mkdtempSync(join(homedir(), '.coroom-test-'));   // under the home folder, so a leaked home path shows
  const run = prepare({ root, id: 'interview-guest' });
  writeFileSync(join(root, 'secret.txt'), 'CANARY-OUTSIDE'); writeFileSync(join(run.repo, '.env'), 'KEY=CANARY-ENV'); symlinkSync(join(root, 'secret.txt'), join(run.repo, 'link.txt'));
  const beside = join(root, 'interview', 'interview-guest', 'client-work'); mkdirSync(beside); execFileSync('git', ['init', '-q', beside]);
  const s = await startServer({ dbPath: run.dbPath, port: 0, driver: driver(), agentDriver: driver() });
  const base = s.url, session = s.db.getSession();
  try {
    const { host, guest } = await enter(base, session, 'Interviewer');
    const g = await listen(base, guest);
    // the host does things while the guest listens
    await post(`${base}/api/assign`, { token: host, assignee: 'reviewer', decisionId: 1 });
    await post(`${base}/api/request`, { joinToken: session.joinToken, name: 'Second Person' });
    await post(`${base}/api/invite`, { token: host, email: 'private@example.com', local: true });
    await new Promise((r) => setTimeout(r, 400));
    const state = await (await fetch(`${base}/api/state?token=${guest}`)).text();
    const seen = g.all.join('\n') + state; g.ws.close();
    for (const [what, secret] of [['the host link token', session.hostToken], ['the join token', session.joinToken], ['the host\'s own token', host], ['the home folder', homedir()], ['the user name', `/${basename(homedir())}/`], ['someone waiting to enter', '"pending":[{'], ['an invited address', 'private@example.com']]) assert.ok(!seen.includes(secret), `a guest is not sent ${what}`);
    // files
    for (const path of ['../../../secret.txt', '/etc/passwd', '%2e%2e/%2e%2e/secret.txt', 'link.txt', '.env', '.git/config', 'src/../../../../secret.txt']) {
      const r = await fetch(`${base}/api/repofile?token=${guest}&path=${encodeURIComponent(path)}`); const t = await r.text();
      assert.ok(r.status >= 400, `${path} is refused`); assert.ok(!/CANARY|root:/.test(t), path);
    }
    assert.equal((await fetch(`${base}/api/repofile?token=${guest}&path=src/triage.js`)).status, 200, 'files of the demo repo open');
    // host-only actions
    const refused = async (path, body) => { const r = await post(base + path, { token: guest, ...body }); assert.ok(r.status >= 400, `${path} ${JSON.stringify(body)} is refused`); assert.ok(!JSON.stringify(r.body).includes(homedir())); };
    await refused('/api/budget', { byUsd: 50 }); await refused('/api/close', {}); await refused('/api/invite', { email: 'x@example.com' });
    await refused('/api/agent', { name: 'spy', cwd: root, role: 'reads everything' });
    await post(`${base}/api/decision`, { token: guest, id: 1, action: 'confirm' }); await refused('/api/decision', { id: 1, action: 'authorize' });
    await refused('/api/work', { action: 'prepared', id: 1 }); await refused('/api/work', { action: 'push', id: 1 });
    assert.equal((await fetch(`${base}/api/repos?token=${guest}`)).status, 403, 'a guest does not learn which repos are beside this one');
    // without being let in: nothing
    for (const p of ['/api/state', '/api/state?token=x', '/api/repos?token=x', '/api/repofile?path=README.md', '/api/checks?id=1', '/files/1', '/api/home', '/api/sessions', '/transcript.txt']) assert.ok((await fetch(base + p)).status >= 400, p);
  } finally { s.close(); rmSync(root, { recursive: true }); }
});

test('through the public address, the console is closed and a guest of one room has no way into another', async () => {
  const root = mkdtempSync(join(tmpdir(), 'guest-app-')), sessionsDir = join(root, 'sessions');
  const one = prepare({ root, id: 'interview-one' }), two = prepare({ root, id: 'interview-two' });
  const app = await startApp({ port: 0, roots: [root], sessionsDir, driver: driver(), agentDriver: driver(), log: () => {} });
  const port = app.server.address().port;
  const via = { 'x-forwarded-for': '203.0.113.9', 'x-forwarded-proto': 'https', host: 'demo.ngrok.app' };   // what a tunnel adds
  const call = (path, { method = 'GET', headers = via, body = null } = {}) => new Promise((ok, no) => { const r = request({ port, host: '127.0.0.1', path, method, headers }, (res) => { let t = ''; res.on('data', (d) => { t += d; }); res.on('end', () => ok({ status: res.statusCode, text: t, cookie: res.headers['set-cookie'] })); }); r.on('error', no); if (body) r.write(JSON.stringify(body)); r.end(); });
  try {
    const { db, session } = openSession(two.dbPath); db.close(); const first = openSession(one.dbPath); first.db.close();
    const { guest } = await enter(`http://127.0.0.1:${port}/s/interview-one`, first.session, 'Interviewer');
    for (const [path, opts] of [['/api/home'], ['/api/sessions', { method: 'POST', body: {} }], ['/api/sessions/interview-two/reopen', { method: 'POST', body: {} }], ['/api/apps', { method: 'POST', body: { repo: root } }], ['/api/tunnel', { method: 'POST', body: { open: false } }], ['/s/interview-one/transcript.txt'], [`/s/interview-two/api/state?token=${guest}`], [`/s/interview-two/api/repofile?token=${guest}&path=README.md`]]) {
      const r = await call(path, opts); assert.ok(r.status >= 400, `${path} is refused`); assert.ok(!r.text.includes(session.hostToken) && !r.text.includes(root), path);
    }
    const front = await call('/'); assert.ok(!front.cookie, 'the front page gives no owner cookie'); assert.ok(!/interview-(one|two)/.test(front.text), 'and names no room');
    // a page on another site, open in the host's own browser, must not act as the owner either
    for (const headers of [{ origin: 'https://evil.example' }, { host: 'evil.example' }]) assert.equal((await call('/api/home', { headers })).status, 403, JSON.stringify(headers));
    assert.equal((await call('/api/home', { headers: {} })).status, 200, 'on this machine the owner gets in');
    await new Promise((r) => setTimeout(r, 200));
  } finally { await app.close(); rmSync(root, { recursive: true }); }
});

test('closing to guests ends the connection of a guest who is already inside; the host stays', async () => {
  const root = mkdtempSync(join(tmpdir(), 'guest-close-')), run = prepare({ root, id: 'interview-close' });
  const guests = new GuestAccess({ port: 1, everyMs: 60000, check: async () => true, open: async () => ({ url: 'https://demo.example.com', stop: async () => {} }) });   // this tunnel leaves its connections open, as ngrok does
  const s = await startServer({ dbPath: run.dbPath, port: 0, guests, driver: driver(), agentDriver: driver() });
  try {
    const { host, guest } = await enter(s.url, s.db.getSession(), 'Interviewer');
    await post(`${s.url}/api/tunnel`, { token: host, open: true });
    const at = (token, headers) => new Promise((ok) => { const ws = new WebSocket(`${s.url.replace('http', 'ws')}/ws?token=${token}`, { headers }); ws.once('message', () => ok(ws)); });
    const inside = await at(host, {}), outside = await at(guest, { 'x-forwarded-for': '203.0.113.9' });
    const gone = new Promise((ok) => outside.once('close', () => ok(true)));
    assert.equal((await post(`${s.url}/api/tunnel`, { token: guest, open: false })).status, 403, 'a guest cannot close it');
    await post(`${s.url}/api/tunnel`, { token: host, open: false });
    assert.equal(await Promise.race([gone, new Promise((r) => setTimeout(() => r(false), 2000))]), true);
    assert.equal(inside.readyState, WebSocket.OPEN); inside.close();
  } finally { s.close(); rmSync(root, { recursive: true }); }
});

test('restricted mode is on unless the host turns it off', () => {
  assert.deepEqual(RESTRICTED, ['--restricted', '--strict-mcp-config']);
});
