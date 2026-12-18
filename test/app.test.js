import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import WebSocket from 'ws';
import { startApp } from '../src/app.js';
import { fakeDriver } from '../src/facilitator/driver.js';

test('app: console lists repos, starts a session, mounts the room under /s/<id>, guests never see the console', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'coroom-app-'));
  const ws = join(dir, 'work'); const repoA = join(ws, 'alpha'); const repoB = join(ws, 'beta');
  execFileSync('git', ['init', '-q', repoA]); execFileSync('git', ['init', '-q', repoB]);
  const fake = fakeDriver({ candidates: [], answers: [], open_questions: [], contribution: { kind: 'none', text: '' }, board: [] });
  const app = await startApp({ port: 0, roots: [ws], sessionsDir: join(dir, 'sessions'), driver: fake, agentDriver: fakeDriver({ text: '', remember: '' }), log: () => {} });
  try {
    // console from localhost: allowed without the cookie
    const home = await (await fetch(app.url + '/api/home')).json();
    assert.deepEqual(home.repos.map((r) => r.name), ['alpha', 'beta']);
    assert.equal(home.sessions.length, 0);
    assert.equal(home.public, null);
    assert.match(await (await fetch(app.url + '/')).text(), /<title>Co-work control center<\/title>/);

    // a request that came through a tunnel is not the owner unless it holds the cookie
    const remote = await fetch(app.url + '/api/home', { headers: { 'x-forwarded-for': '203.0.113.9' } });
    assert.equal(remote.status, 403);
    const withCookie = await fetch(app.url + '/api/home', { headers: { 'x-forwarded-for': '203.0.113.9', cookie: 'coroom_owner=' + app.ownerToken } });
    assert.equal(withCookie.status, 200);
    const setc = await fetch(app.url + '/?t=' + app.ownerToken);
    assert.match(setc.headers.get('set-cookie') || '', /coroom_owner=/);

    // start a session from the console
    const bad = await fetch(app.url + '/api/sessions', { method: 'POST', body: JSON.stringify({ repo: join(dir, 'nope') }) });
    assert.equal(bad.status, 400);
    const s1 = await (await fetch(app.url + '/api/sessions', { method: 'POST', body: JSON.stringify({ repo: repoA, goal: 'Decide alpha v2', policy: 'any' }) })).json();
    assert.match(s1.hostUrl, /^\/s\/alpha-[0-9a-f]{8}-\d{8}-\d{6}\/host\?t=/);
    const id = s1.hostUrl.split('/')[2];
    const hostToken = s1.hostUrl.split('t=')[1];

    // the room answers under its base; its page is the room page; the console is not reachable from the room's links
    assert.match(await (await fetch(app.url + s1.hostUrl)).text(), /<title>Co-work room<\/title>/);
    const j = await (await fetch(app.url + '/s/' + id + '/api/join', { method: 'POST', body: JSON.stringify({ hostToken, name: 'Alex' }) })).json();
    assert.equal(j.participant.isHost, true);
    const st = await (await fetch(app.url + '/s/' + id + '/api/state?token=' + j.token)).json();
    assert.equal(st.session.goal, 'Decide alpha v2');
    assert.equal((await fetch(app.url + '/s/nope/api/state')).status, 404);

    // websocket under the base; hello carries base-relative links
    const sock = new WebSocket(app.url.replace('http', 'ws') + '/s/' + id + '/ws?token=' + j.token);
    const hello = await new Promise((res, rej) => { sock.on('message', (d) => res(JSON.parse(d))); sock.on('error', rej); });
    assert.equal(hello.type, 'hello');
    assert.equal(hello.base, '/s/' + id);
    assert.match(hello.links.join, new RegExp('/s/' + id + '/join\\?t='));
    sock.close();

    // console sees it; transcript is owner-only; a second session from the first carries over
    const home2 = await (await fetch(app.url + '/api/home')).json();
    assert.equal(home2.sessions.length, 1);
    assert.equal(home2.sessions[0].id, id);
    assert.equal(home2.sessions[0].people[0], 'Alex');
    assert.match(await (await fetch(app.url + '/s/' + id + '/transcript.txt')).text(), /Decide alpha v2/);
    assert.equal((await fetch(app.url + '/s/' + id + '/transcript.txt', { headers: { 'x-forwarded-for': '203.0.113.9' } })).status, 403);
    const s2 = await (await fetch(app.url + '/api/sessions', { method: 'POST', body: JSON.stringify({ repo: repoB, from: id }) })).json();
    assert.ok(s2.carried);
    const id2 = s2.hostUrl.split('/')[2];
    const st2 = await (await fetch(app.url + '/s/' + id2 + '/api/state?token=' + (await (await fetch(app.url + '/s/' + id2 + '/api/join', { method: 'POST', body: JSON.stringify({ hostToken: s2.hostUrl.split('t=')[1], name: 'Alex' }) })).json()).token)).json();
    assert.equal(st2.session.goal, 'Decide alpha v2', 'goal carried over across repos');
    assert.equal(st2.session.repo, 'beta', 'the page gets the name of the repo, not its path');
  } finally { await app.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('app: the console launches and stops a repo\'s own app; repos without one, or not offered, are refused', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'coroom-apps-'));
  const ws = join(dir, 'work'); const repoA = join(ws, 'alpha'); const repoB = join(ws, 'beta');
  execFileSync('git', ['init', '-q', repoA]); execFileSync('git', ['init', '-q', repoB]);
  writeFileSync(join(repoA, 'server.js'), "require('http').createServer((q, r) => r.end('alpha app')).listen(process.env.PORT, '127.0.0.1');");
  writeFileSync(join(repoA, '.coroom.json'), JSON.stringify({ preview: { command: 'node server.js', url: 'http://127.0.0.1:{port}/' } }));
  const fake = fakeDriver({ candidates: [], answers: [], open_questions: [], contribution: { kind: 'none', text: '' }, board: [] });
  const app = await startApp({ port: 0, roots: [ws], sessionsDir: join(dir, 'sessions'), driver: fake, agentDriver: fakeDriver({ text: '', remember: '' }), log: () => {} });
  const post = (body, headers = {}) => fetch(app.url + '/api/apps', { method: 'POST', headers, body: JSON.stringify(body) });
  const alpha = async () => (await (await fetch(app.url + '/api/home')).json()).repos.find((r) => r.name === 'alpha');
  try {
    const home = await (await fetch(app.url + '/api/home')).json();
    assert.deepEqual(home.repos.map((r) => [r.name, r.hasApp, r.app]), [['alpha', true, null], ['beta', false, null]]);
    assert.equal((await post({ repo: repoB, action: 'start' })).status, 400, 'no app declared');
    assert.equal((await post({ repo: dir, action: 'start' })).status, 400, 'not an offered repo');
    assert.equal((await post({ repo: repoA, action: 'start' }, { 'x-forwarded-for': '203.0.113.9' })).status, 403, 'owner only');
    assert.equal((await post({ repo: repoA, action: 'start' })).status, 200);
    let a = null;
    for (let i = 0; i < 50 && !(a && a.status === 'ready'); i++) { await new Promise((r) => setTimeout(r, 200)); a = (await alpha()).app; }
    assert.equal(a.status, 'ready');
    assert.equal(await (await fetch(a.url)).text(), 'alpha app');
    assert.equal((await (await post({ repo: repoA, action: 'start' })).json()).app.url, a.url, 'launching again keeps the running app');
    assert.equal((await (await post({ repo: repoA, action: 'stop' })).json()).app.status, 'stopped');
    await new Promise((r) => setTimeout(r, 300));
    await assert.rejects(fetch(a.url));
  } finally { await app.close(); rmSync(dir, { recursive: true, force: true }); }
});
