import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { randomBytes } from 'node:crypto';
import { request as httpRequest } from 'node:http';
import { appEnv } from './env.js';

// Previews (requirement AV-7): once a change is built and its check has passed, the room starts the
// changed app from its own worktree on a free port, waits until it answers, and offers it on the
// decision card. The app in the live checkout is never touched, so the current version stays usable.
// The repo declares how in .coroom.json: { "preview": { "command": "...", "url": "http://127.0.0.1:{port}/" } }.
// The command gets the port as $PORT. Only processes this module started are ever signalled.

function freePort() {
  return new Promise((res, rej) => { const s = createServer(); s.unref(); s.on('error', rej); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => res(port)); }); });
}

export class Previews {
  constructor({ config = null, onChange = () => {}, max = 2, readyTimeoutMs = 60000, pollMs = 400, fetchImpl = fetch } = {}) {
    this.config = config && config.command ? { command: String(config.command), url: String(config.url || 'http://127.0.0.1:{port}/') } : null;
    this.onChange = onChange; this.max = max; this.readyTimeoutMs = readyTimeoutMs; this.pollMs = pollMs; this.fetch = fetchImpl;
    this.items = new Map();   // key -> { status, url, sha, reason, child, startedAt }
    this.onExit = () => this.stopAll();
    process.once('exit', this.onExit);
  }

  get enabled() { return !!this.config; }

  // What the page is told: never the child process.
  get(key) { const p = this.items.get(key); return p ? { status: p.status, url: p.url, sha: p.sha, reason: p.reason || null, slug: p.slug } : null; }

  // The room serves each preview under /preview/<slug>/ so a guest on another network reaches it through
  // the room's own address. The slug is random: knowing the room's address is not enough to open one.
  bySlug(slug) { for (const p of this.items.values()) if (p.slug === slug && p.status === 'ready') return p; return null; }

  // Forward one request to a preview. Only path and query change; the app must use relative URLs.
  proxy(rec, path, req, res) {
    const target = new URL(rec.url);
    const headers = { ...req.headers, host: target.host };
    delete headers['accept-encoding'];
    const up = httpRequest({ host: target.hostname, port: target.port, method: req.method, path: path || '/', headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
    up.on('error', (e) => { if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' }); res.end(`the preview did not answer: ${e.message}`); });
    req.pipe(up);
  }

  async start({ key, dir, sha = null }) {
    if (!this.config) return null;
    this.stop(key);
    const running = [...this.items.entries()].filter(([k, p]) => p.child && k !== 'base'); // the original app is never replaced
    while (key !== 'base' && running.length >= this.max) { const [oldKey] = running.shift(); this.stop(oldKey, 'replaced by a newer preview'); }
    const port = await freePort();
    const url = this.config.url.replace(/\{port\}|\$PORT/g, String(port));
    const child = spawn('bash', ['-c', this.config.command], { cwd: dir, env: appEnv({ PORT: String(port) }), detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    const rec = { status: 'starting', url, sha, reason: null, child, startedAt: Date.now(), tail: '', slug: randomBytes(9).toString('base64url') };
    this.items.set(key, rec);
    const keep = (b) => { rec.tail = (rec.tail + b.toString()).slice(-600); };
    child.stdout.on('data', keep); child.stderr.on('data', keep);
    child.on('error', (e) => { if (this.items.get(key) === rec && rec.status !== 'stopped') { rec.status = 'failed'; rec.reason = e.message; rec.child = null; this.onChange(); } });
    child.on('exit', (code) => { if (this.items.get(key) !== rec || rec.status === 'stopped') return; rec.child = null; rec.status = 'failed'; rec.reason = rec.reason || `the preview command exited (${code ?? 'signal'})${rec.tail ? ': ' + rec.tail.trim().split('\n').pop().slice(0, 160) : ''}`; this.onChange(); });
    this.onChange();
    // Health check: the preview is ready when its address answers without a server error.
    while (rec.status === 'starting' && Date.now() - rec.startedAt < this.readyTimeoutMs) {
      try { const r = await this.fetch(url, { signal: AbortSignal.timeout(3000), redirect: 'manual' }); if (r.status < 500) { if (rec.status === 'starting') { rec.status = 'ready'; this.onChange(); } break; } } catch { /* not up yet */ }
      await new Promise((r) => setTimeout(r, this.pollMs));
    }
    if (rec.status === 'starting') { rec.reason = `no answer at ${url} after ${Math.round(this.readyTimeoutMs / 1000)}s`; this.kill(rec); rec.status = 'failed'; this.onChange(); }
    return this.get(key);
  }

  kill(rec) {
    const child = rec.child; rec.child = null;
    if (!child || child.pid == null) return;
    try { process.kill(-child.pid, 'SIGTERM'); } catch (e) { if (e.code !== 'ESRCH') throw e; }
  }

  stop(key, reason = 'stopped') {
    const rec = this.items.get(key);
    if (!rec) return false;
    rec.status = 'stopped'; rec.reason = reason; this.kill(rec); this.onChange();
    return true;
  }

  stopAll() { for (const key of this.items.keys()) this.stop(key, 'the room closed'); process.removeListener('exit', this.onExit); }
}
