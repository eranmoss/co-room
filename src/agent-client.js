import WebSocket from 'ws';
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { join, basename, resolve } from 'node:path';
import { homedir, userInfo } from 'node:os';
import { makeDriver } from './providers/index.js';

// Bring your own agent. Runs on the guest's machine: asks to enter the room as an agent, waits for the
// host to let it in, then keeps a connection open. When the room sends an "ask", it runs the guest's
// own Claude Code in the guest's own checkout and sends the answer back. The repo never leaves the
// machine; the room only ever sees answers. Memory (a Markdown file) and the Claude session id stay
// here too, under ~/.coroom-agent/<room>/.
export async function runAgentClient({ joinUrl, name, repo, role, context = 'recent', owner = userInfo().username, provider = 'claude', driver = null, log = console.log, stateDir = join(homedir(), '.coroom-agent') }) {
  const u = new URL(joinUrl);
  const base = u.pathname.replace(/[/](join|host)$/, '');
  const origin = `${u.protocol}//${u.host}`;
  const joinToken = u.searchParams.get('t');
  const inviteToken = u.searchParams.get('i');
  const cwd = resolve(repo);
  if (!existsSync(cwd)) throw new Error(`repo folder does not exist: ${cwd}`);
  const roomKey = `${u.host}${base}`.replace(/[^A-Za-z0-9._-]+/g, '_');
  const dir = join(stateDir, roomKey);
  mkdirSync(dir, { recursive: true });
  const stateFile = join(dir, 'state.json');
  let state = {};
  try { state = JSON.parse(readFileSync(stateFile, 'utf8')); } catch { /* first time */ }
  const save = () => writeFileSync(stateFile, JSON.stringify(state, null, 2));
  const memFile = join(dir, `memory-${name}.md`);
  const drv = driver || makeDriver(provider, { cwd });
  const headers = { 'ngrok-skip-browser-warning': '1' };

  // 1. Enter: reuse a token we already hold for this room, else ask and wait for the host.
  if (!state.token) {
    const r = await fetch(`${origin}${base}/api/request`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ joinToken, inviteToken, name, agent: { role, repo: basename(cwd), owner, context, provider: drv.kind === 'codex' ? 'codex' : 'claude' } }) });
    const j = await r.json();
    if (!r.ok) throw new Error(`the room refused: ${j.error}`);
    log(`asked to enter as @${name}; waiting for the host to let it in…`);
    for (;;) {
      await new Promise((res) => setTimeout(res, 3000));
      const w = await (await fetch(`${origin}${base}/api/wait?w=${encodeURIComponent(j.waitToken)}`, { headers })).json();
      if (w.status === 'approved') { state.token = w.token; save(); break; }
      if (w.status === 'denied') throw new Error('the host did not let the agent in');
      if (w.error) throw new Error(w.error);
    }
  }
  log(`in the room as @${name} (${drv.kind}, ${cwd}); answering when addressed. Ctrl-C to leave.`);

  // 2. Stay connected; answer asks.
  let ws;
  let stopped = false;
  const connect = () => new Promise((resolveConn) => {
    ws = new WebSocket(`${origin.replace(/^http/, 'ws')}${base}/ws?token=${encodeURIComponent(state.token)}&since=0`, { headers });
    ws.on('open', () => resolveConn());
    ws.on('message', async (raw) => {
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (m.type === 'error') { log(`room: ${m.error}`); if (/unknown participant/.test(m.error)) { delete state.token; save(); stopped = true; ws.close(); } return; }
      if (m.type !== 'ask') return;
      log(`asked (#${m.id}) by ${m.by}: ${String(m.question).slice(0, 120)}`);
      let reply;
      try {
        const memoryNote = existsSync(memFile) ? `\n- Your memory from earlier in this room is the file ${memFile}. Read it when a question might touch something you already looked at.` : '';
        const r = await drv.run({ prompt: (state.sessionId ? '' : `Co-work room at ${u.host}: you are @${name} for ${basename(cwd)}\n\n`) + m.prompt, schema: m.schema, resume: state.sessionId || null, appendSystem: `${m.appendSystem}${memoryNote}`, extraArgs: ['--add-dir', dir] });
        if (!r.ok) { reply = { type: 'answer', id: m.id, error: r.error }; }
        else {
          if (r.sessionId) { state.sessionId = r.sessionId; save(); }
          const text = r.output && r.output.text ? String(r.output.text).trim() : '';
          const remember = r.output && r.output.remember ? String(r.output.remember).trim() : '';
          reply = { type: 'answer', id: m.id, text, costUsd: r.costUsd ?? null };
          try {
            if (!existsSync(memFile)) writeFileSync(memFile, `# Memory of @${name} in this room\n\nRole: ${role}\nRuns in: ${cwd}\n`);
            const clip = (t, n) => { const s = String(t).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
            appendFileSync(memFile, `\n## ${new Date().toISOString().slice(0, 16).replace('T', ' ')} asked by ${m.by}\nQ: ${clip(m.question, 400)}\nA: ${clip(text, 900)}\n${remember ? `Remember: ${clip(remember, 300)}\n` : ''}`);
          } catch { /* memory is best effort */ }
        }
      } catch (e) { reply = { type: 'answer', id: m.id, error: e.message }; }
      if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(reply));
      log(reply.error ? `could not answer: ${reply.error}` : `answered (${(reply.text || '').length} chars${reply.costUsd != null ? `, $${reply.costUsd.toFixed(2)}` : ''})`);
    });
    ws.on('close', () => { if (!stopped) { log('disconnected; retrying in 3s'); setTimeout(() => connect(), 3000); } });
    ws.on('error', (e) => log(`connection: ${e.message}`));
  });
  await connect();
  return { stop: () => { stopped = true; try { ws.close(); } catch { /* gone */ } }, state: () => state, memFile };
}
