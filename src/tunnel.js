import { spawn } from 'node:child_process';
import { setDefaultResultOrder } from 'node:dns';

// Verification must reflect what a normal IPv4 network sees; WSL has no IPv6 route, and Node may
// otherwise try an AAAA record first and wrongly fail a good hostname.
try { setDefaultResultOrder('ipv4first'); } catch { /* older node */ }

// A public https address for a room that lives on the host's machine. Cloudflare quick tunnel:
// no account, random trycloudflare.com host, alive only while the process runs. The room owns
// the process: it starts with the session being served and dies with it, so nothing is reachable
// when no session is open.
// Quick tunnels sometimes come up with a hostname that has no IPv4 record, unreachable from most
// networks. verifiedTunnel() starts one, checks the public address really answers, and if it does
// not within verifyMs, drops it and tries a fresh hostname, up to attempts times.
// Providers in order: ngrok when an authtoken is configured (reliable, an account), then Cloudflare's
// free quick tunnel (no account, occasionally issues hostnames with no DNS record).
export function providers(env = process.env) {
  const list = [];
  if (env.NGROK_AUTHTOKEN) list.push('ngrok');
  list.push('cloudflare');
  return list;
}

// Does this address reach this room? The answer is checked, not only the status: a tunnel provider's own
// error page also answers.
export async function reaches(url, timeoutMs = 8000) {
  try {
    const r = await fetch(`${url}/ping`, { signal: AbortSignal.timeout(timeoutMs), redirect: 'manual', headers: { 'ngrok-skip-browser-warning': '1' } });
    return r.ok && (await r.text()) === 'co-room';
  } catch { return false; }
}

// The room's public address, watched for as long as it is open. state: closed, opening, open or down.
// When it stops answering the room says so and the host asks for a new one; it is not replaced by
// itself, because a new address makes every link already sent useless.
export class GuestAccess {
  constructor({ port, host = '127.0.0.1', open = verifiedTunnel, check = reaches, everyMs = 15000, log = () => {} }) {
    Object.assign(this, { port, host, opener: open, check, everyMs, log });
    this.status = 'closed'; this.tunnel = null; this.error = null; this.listeners = new Set(); this.timer = null;
  }
  get url() { return this.tunnel ? this.tunnel.url : null; }
  state() { return { status: this.status, url: this.url, error: this.error }; }
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  set(status, error = null) { if (this.status === status && this.error === error) return; this.status = status; this.error = error; for (const fn of this.listeners) fn(this.state()); }

  async open() {
    if (this.status === 'open' || this.status === 'opening') return this.url;
    await this.drop();
    this.set('opening');
    try {
      const t = await this.opener({ port: this.port, host: this.host, onAttempt: (i, u, prov) => this.log(`tunnel attempt ${i}${prov ? ` via ${prov}` : ''}: ${u}`), onExit: () => { if (this.tunnel === t) this.set('down', 'the tunnel program stopped'); } });
      this.tunnel = t;
    } catch (e) { this.set('closed', e.message); throw e; }
    this.set('open');
    let misses = 0;
    this.timer = setInterval(async () => {
      const t = this.tunnel;
      const ok = await this.check(t.url);
      if (this.tunnel !== t) return;
      misses = ok ? 0 : misses + 1;
      if (ok && this.status === 'down') this.set('open');
      else if (misses === 2) this.set('down', 'the public address stopped answering');
    }, this.everyMs);
    this.timer.unref();
    return this.url;
  }
  async drop() { clearInterval(this.timer); const t = this.tunnel; this.tunnel = null; if (t) await t.stop(); }
  async close() { await this.drop(); this.set('closed'); }
}

export async function verifiedTunnel({ attempts = 2, verifyMs = 180000, verify = defaultVerify, onAttempt = () => {}, provider = null, env = process.env, ...opts }) {
  let last = null;
  const order = provider ? [provider] : providers(env);
  for (const prov of order) {
    const tries = prov === 'ngrok' ? 1 : attempts;
    for (let i = 1; i <= tries; i++) {
      let t;
      try { t = await (prov === 'ngrok' ? startNgrok({ port: opts.port, host: opts.host, env, forward: opts.forward, onExit: opts.onExit }) : startTunnel(opts)); }
      catch (e) { onAttempt(i, `${prov}: ${e.message}`); continue; }
      onAttempt(i, t.url, prov);
      if (await verify(t.url, prov === 'ngrok' ? Math.min(verifyMs, 60000) : verifyMs)) return t;
      last = t.url;
      await t.stop();
    }
  }
  throw new Error(`no tunnel provider gave a reachable address (last: ${last}); try again in a minute`);
}

async function defaultVerify(url, verifyMs) {
  const t0 = Date.now();
  while (Date.now() - t0 < verifyMs) {
    if (await reaches(url)) return true;
    await new Promise((r) => setTimeout(r, 4000));
  }
  return false;
}

// ngrok through its library (the binary download host does not resolve from this machine).
// forward() is injectable so tests never open a real tunnel.
export async function startNgrok({ port, host = '127.0.0.1', env = process.env, forward = null, onExit = () => {} }) {
  if (!env.NGROK_AUTHTOKEN) throw new Error('ngrok: no NGROK_AUTHTOKEN configured');
  const fwd = forward || (async (opts) => { const ngrok = (await import('@ngrok/ngrok')).default; return ngrok.forward(opts); });
  let listener;
  try { listener = await fwd({ addr: `${host}:${port}`, authtoken: env.NGROK_AUTHTOKEN }); }
  catch (e) { throw new Error(`ngrok: ${e.message || e}`); }
  const url = typeof listener.url === 'function' ? listener.url() : listener.url;
  if (!url) throw new Error('ngrok gave no url');
  let closed = false;
  return { url, provider: 'ngrok', stop: async () => { if (closed) return; closed = true; try { await listener.close(); } catch { /* already gone */ } onExit(0); } };
}

export function startTunnel({ port, host = '127.0.0.1', bin = process.env.COROOM_CLOUDFLARED || 'cloudflared', timeoutMs = 30000, onExit = () => {} }) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, ['tunnel', '--url', `http://${host}:${port}`, '--no-autoupdate'], { stdio: ['ignore', 'pipe', 'pipe'] });
    let buf = '';
    let url = null;
    let done = false;
    const timer = setTimeout(() => { if (!done) { done = true; child.kill('SIGTERM'); reject(new Error('tunnel did not come up in time')); } }, timeoutMs);
    const look = (d) => {
      buf += d;
      const m = buf.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
      if (m && !url) {
        url = m[0];
        done = true;
        clearTimeout(timer);
        resolve({ url, pid: child.pid, stop: () => stop(child) });
      }
    };
    child.stdout.on('data', look);
    child.stderr.on('data', look);
    child.on('error', (e) => { if (!done) { done = true; clearTimeout(timer); reject(new Error(`could not start ${bin}: ${e.message}`)); } });
    child.on('close', (code) => { if (!done) { done = true; clearTimeout(timer); reject(new Error(`${bin} exited (${code}) before giving a URL: ${buf.slice(-300)}`)); } else onExit(code); });
  });
}

function stop(child) {
  return new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode) return resolve();
    const t = setTimeout(() => { try { child.kill('SIGKILL'); } catch {} }, 3000);
    child.once('close', () => { clearTimeout(t); resolve(); });
    try { child.kill('SIGTERM'); } catch { clearTimeout(t); resolve(); }
  });
}
