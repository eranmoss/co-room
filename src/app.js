import { createServer } from 'node:http';
import { readdirSync, existsSync, statSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, basename, resolve } from 'node:path';
import { homedir } from 'node:os';
import { randomBytes, createHash } from 'node:crypto';
import { createRoom } from './server.js';
import { createSession, openSession, reopenSession, carryOver, links } from './session.js';
import { homeHtml } from './home.js';
import { GuestAccess } from './tunnel.js';
import { buildAgentPackage, installScript } from './installer.js';
import { Previews } from './preview.js';

// The app: one long-running server that hosts many rooms. The front door lists repos and sessions and
// starts new ones; each session lives under /s/<id>/…. The console is owner-only (a token in a cookie,
// granted automatically to requests from this machine). Guests never see the console: their links go
// straight to a room, where the host lets them in.
export function startApp({ port = 4400, host = '127.0.0.1', roots = [], sessionsDir = join(homedir(), '.coroom', 'sessions'), tunnelIdleMin = 30, driver = null, agentDriver = null, log = console.log }) {
  mkdirSync(sessionsDir, { recursive: true });
  const ownerToken = loadOwnerToken(join(homedir(), '.coroom', 'owner-token'));
  // The guest agent package, rebuilt at each start so it always matches this version of the room.
  let agentTgz = null;
  try { agentTgz = buildAgentPackage(join(sessionsDir, '..', 'dist')); } catch (e) { log(`guest agent package not built: ${e.message}`); }
  const rooms = new Map();          // id -> room
  const guests = new GuestAccess({ port, host, log });
  let idleSince = Date.now();
  const publicUrl = () => guests.url;

  // ---------- sessions on disk ----------
  const listFiles = () => readdirSync(sessionsDir).filter((f) => f.endsWith('.db')).map((f) => ({ id: f.replace(/[.]db$/, ''), path: join(sessionsDir, f), mtime: statSync(join(sessionsDir, f)).mtimeMs })).sort((a, b) => b.mtime - a.mtime);
  const describe = (f) => {
    try {
      const live = rooms.get(f.id);
      const { db, session } = live ? { db: live.db, session: live.db.getSession() } : openSession(f.path);
      const d = { id: f.id, repo: session.repo, repoName: basename(session.repo), goal: session.goal, createdAt: session.createdAt, closedAt: session.closedAt, messages: db.countMessages(), decisions: db.listDecisions().length, people: db.listParticipants().filter((p) => p.kind === 'human').map((p) => p.name), online: live ? live.onlineCount() : 0, base: `/s/${f.id}`, hostUrl: `/s/${f.id}/host?t=${session.hostToken}` };
      if (!live) db.close();
      return d;
    } catch { return null; }
  };
  // ---------- apps: the console can start a repo's own app (the command in its .coroom.json) and stop it ----------
  const apps = new Map();           // repo path -> Previews holding one record under 'app'
  const appCommand = (repoPath) => {
    try { const c = JSON.parse(readFileSync(join(repoPath, '.coroom.json'), 'utf8')).preview; return c && c.command ? { command: String(c.command), url: String(c.url || '') || undefined } : null; } catch { return null; }
  };
  const appState = (repoPath) => { const a = apps.get(repoPath); const g = a ? a.get('app') : null; return g ? { status: g.status, url: g.url, reason: g.reason } : null; };
  const startRepoApp = (repoPath) => {
    const known = repos().find((r) => r.path === repoPath);
    if (!known) throw new Error('not one of the offered repositories');
    const config = appCommand(repoPath);
    if (!config) throw new Error('this repository declares no app in .coroom.json (preview.command)');
    const cur = appState(repoPath);
    if (cur && (cur.status === 'starting' || cur.status === 'ready')) return cur;
    if (apps.has(repoPath)) apps.get(repoPath).stopAll();
    const pv = new Previews({ config });
    apps.set(repoPath, pv);
    pv.start({ key: 'app', dir: repoPath }).catch((e) => log(`app in ${repoPath} did not start: ${e.message}`));
    return { status: 'starting' };
  };
  const stopRepoApp = (repoPath) => { const a = apps.get(repoPath); if (a) a.stop('app', 'stopped from the console'); return appState(repoPath); };

  const repos = () => {
    const out = new Map();
    for (const root of roots) {
      try {
        for (const d of readdirSync(root, { withFileTypes: true })) {
          if (!d.isDirectory() || d.name.startsWith('.')) continue;
          const p = join(root, d.name);
          if (existsSync(join(p, '.git'))) out.set(p, { name: d.name, path: p });
        }
        if (existsSync(join(root, '.git'))) out.set(root, { name: basename(root), path: root });
      } catch { /* unreadable root */ }
    }
    return [...out.values()].sort((a, b) => a.name.localeCompare(b.name)).map((r) => ({ ...r, hasApp: !!appCommand(r.path), app: appState(r.path) }));
  };
  const room = (id) => {
    if (rooms.has(id)) return rooms.get(id);
    const f = listFiles().find((x) => x.id === id);
    if (!f) return null;
    const r = createRoom({ dbPath: f.path, base: `/s/${id}`, driver, agentDriver, guests, onClosed: () => { log(`session ${id} closed by its host`); maybeCloseTunnel(); } });
    rooms.set(id, r);
    return r;
  };
  const newSession = ({ repo, goal, policy, quiet, from }) => {
    const repoPath = resolve(repo || '');
    const key = `${basename(repoPath)}-${createHash('sha1').update(repoPath).digest('hex').slice(0, 8)}`;
    const t = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
    const id = `${key}-${t}`;
    const dbPath = join(sessionsDir, `${id}.db`);
    const { db } = createSession({ dbPath, goal, repo: repoPath, policy: policy || 'any', style: quiet ? 'quiet' : 'active' });
    let carried = null;
    if (from) {
      const src = listFiles().find((x) => x.id === from);
      if (!src) throw new Error(`no session ${from}`);
      const live = rooms.get(from);
      const fromDb = live ? live.db : openSession(src.path).db;
      carried = carryOver(db, fromDb, { label: from, fromDbPath: src.path, toDbPath: dbPath });
      if (!live) fromDb.close();
    }
    const session = db.getSession();
    db.close();
    return { id, hostUrl: `/s/${id}/host?t=${session.hostToken}`, carried };
  };

  // ---------- tunnel: one for the app, opened from the console, closed when idle or by hand ----------
  const anyoneOnline = () => [...rooms.values()].some((r) => r.onlineCount() > 0);
  async function openTunnel() {
    if (guests.status === 'open') return guests.url;
    await guests.open();
    idleSince = Date.now();
    const t = guests.tunnel;
    log(`\n${'!'.repeat(72)}\n!!  REACHABLE FROM THE INTERNET (${t.provider || 'cloudflare'}): ${t.url}\n!!  The console is owner-only; guests enter rooms only when a host lets them in.\n${'!'.repeat(72)}\n`);
    return t.url;
  }
  async function closeTunnel(why) { if (!guests.tunnel) return; await guests.close(); log(`tunnel closed: ${why}`); }
  guests.onChange((s) => { if (s.status === 'down') log(`guest link is down: ${s.error}`); });
  const maybeCloseTunnel = () => { if (guests.tunnel && ![...rooms.values()].some((r) => !r.db.getSession().closedAt)) closeTunnel('no open session'); };
  const ticker = setInterval(() => {
    if (!guests.tunnel) return;
    if (anyoneOnline()) idleSince = Date.now();
    const idle = (Date.now() - idleSince) / 60000;
    log(`[${new Date().toLocaleTimeString()}] public via ${guests.url} (${guests.status}) · ${[...rooms.values()].reduce((n, r) => n + r.onlineCount(), 0)} connected · idle ${Math.round(idle)} min (limit ${tunnelIdleMin})`);
    if (idle >= tunnelIdleMin) closeTunnel(`nobody connected for ${tunnelIdleMin} minutes`);
  }, 60000);
  ticker.unref();

  // ---------- auth for the console ----------
  const isOwner = (req) => {
    const cookie = req.headers.cookie || '';
    if (cookie.includes(`coroom_owner=${ownerToken}`)) return true;
    const ra = req.socket.remoteAddress || '';
    const local = ra === '127.0.0.1' || ra === '::1' || ra === '::ffff:127.0.0.1';
    const viaTunnel = !!req.headers['cf-connecting-ip'] || !!req.headers['x-forwarded-for'];
    if (!local || viaTunnel) return false;
    // Any website open in the owner's browser can also send requests to this address. Those carry another origin, or
    // another host name pointed at this machine.
    const name = (h) => String(h || '').replace(/:[0-9]+$/, '');
    if (!['127.0.0.1', 'localhost', '[::1]'].includes(name(req.headers.host))) return false;
    const from = req.headers.origin;
    return !from || from === `http://${req.headers.host}`;
  };

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname === '/ping') return send(res, 200, 'co-room', 'text/plain');
    // Guest installer: public by design, it only contains the download of the agent command.
    if (req.method === 'GET' && url.pathname === '/install.sh') {
      const proto = req.headers['x-forwarded-proto'] || 'http';
      const origin = publicUrl() || `${proto}://${req.headers.host}`;
      return send(res, 200, installScript({ origin, joinLink: url.searchParams.get('join'), name: url.searchParams.get('name') || '', repo: url.searchParams.get('repo') || '', role: url.searchParams.get('role') || '', context: url.searchParams.get('context') || 'recent', provider: url.searchParams.get('provider') || 'claude' }), 'text/x-shellscript; charset=utf-8');
    }
    if (req.method === 'GET' && url.pathname === '/coroom-agent.tgz') {
      if (!agentTgz || !existsSync(agentTgz)) return json(res, 404, { error: 'agent package not available' });
      res.writeHead(200, { 'content-type': 'application/gzip', 'content-disposition': 'attachment; filename="coroom-agent.tgz"' });
      return res.end(readFileSync(agentTgz));
    }
    const m = url.pathname.match(/^\/s\/([A-Za-z0-9._-]+)(\/.*)?$/);
    if (m) {
      const r = room(m[1]);
      if (!r) return json(res, 404, { error: 'no such session' });
      if ((m[2] || '/') === '/transcript.txt') { if (!isOwner(req)) return json(res, 403, { error: 'owner only' }); return send(res, 200, transcript(r.db), 'text/plain; charset=utf-8'); }
      return r.handle(req, res, m[2] || '/');
    }
    try {
      if (url.pathname === '/' && req.method === 'GET') {
        const t = url.searchParams.get('t');
        const headers = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' };
        if (t && t === ownerToken) headers['set-cookie'] = `coroom_owner=${ownerToken}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`;
        res.writeHead(200, headers); res.end(homeHtml()); return;
      }
      if (!isOwner(req)) return json(res, 403, { error: 'owner only' });
      if (url.pathname === '/api/home' && req.method === 'GET') {
        return json(res, 200, { repos: repos(), sessions: listFiles().map(describe).filter(Boolean), public: publicUrl() });
      }
      if (url.pathname === '/api/sessions' && req.method === 'POST') {
        const body = JSON.parse(await readBody(req));
        return json(res, 200, newSession(body));
      }
      const re = url.pathname.match(/^\/api\/sessions\/([A-Za-z0-9._-]+)\/reopen$/);
      if (re && req.method === 'POST') {
        const r = room(re[1]);
        if (!r) return json(res, 404, { error: 'no such session' });
        reopenSession(r.db);
        return json(res, 200, { ok: true, hostUrl: `/s/${re[1]}/host?t=${r.db.getSession().hostToken}` });
      }
      if (url.pathname === '/api/apps' && req.method === 'POST') {
        const body = JSON.parse(await readBody(req));
        const repoPath = resolve(String(body.repo || ''));
        return json(res, 200, { app: body.action === 'stop' ? stopRepoApp(repoPath) : startRepoApp(repoPath) });
      }
      if (url.pathname === '/api/tunnel' && req.method === 'POST') {
        const body = JSON.parse(await readBody(req));
        if (body.open) { const u = await openTunnel(); return json(res, 200, { public: u }); }
        await closeTunnel('closed from the console'); return json(res, 200, { public: null });
      }
      return json(res, 404, { error: 'not found' });
    } catch (e) {
      return json(res, 400, { error: e.message });
    }
  });
  server.on('upgrade', (req, socket, head) => {
    const m = new URL(req.url, 'http://x').pathname.match(/^\/s\/([A-Za-z0-9._-]+)\/ws$/);
    const r = m ? room(m[1]) : null;
    if (!r) return socket.destroy();
    r.handleUpgrade(req, socket, head);
  });

  return new Promise((resolveP) => {
    server.listen(port, host, () => resolveP({
      server, rooms, url: `http://${host}:${server.address().port}`, ownerToken, ownerUrl: `http://${host}:${server.address().port}/?t=${ownerToken}`,
      newSession, room, openTunnel, closeTunnel, publicUrl, startRepoApp, stopRepoApp,
      close: async () => { clearInterval(ticker); await closeTunnel('app stopping'); for (const a of apps.values()) a.stopAll(); for (const r of rooms.values()) r.close(); server.close(); },
    }));
  });
}

function loadOwnerToken(file) {
  try { const t = readFileSync(file, 'utf8').trim(); if (t) return t; } catch { /* first run */ }
  const t = randomBytes(18).toString('base64url');
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, t, { mode: 0o600 });
  return t;
}

function transcript(db) {
  const s = db.getSession();
  const lines = [`# ${s.goal || '(no goal set)'}`, `# repo ${s.repo} · policy ${s.policy} · opened ${s.createdAt}${s.closedAt ? ` · closed ${s.closedAt}` : ''}`, ''];
  for (const m of db.messagesAfter(0, 100000)) {
    if (m.excluded) continue;
    const who = db.participant(m.participantId);
    lines.push(`[${m.seq}] ${m.createdAt.slice(11, 19)} ${who?.name ?? m.participantId}${m.kind === 'agent' ? ' (agent)' : ''}${m.system ? ' (system)' : ''}: ${m.text}`);
  }
  return lines.join('\n') + '\n';
}

function send(res, code, body, type) { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); }
function json(res, code, obj) { send(res, code, JSON.stringify(obj), 'application/json; charset=utf-8'); }
function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 1e6) reject(new Error('body too large')); });
    req.on('end', () => resolve(data || '{}'));
    req.on('error', reject);
  });
}
