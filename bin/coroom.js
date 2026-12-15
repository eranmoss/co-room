#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { createHash } from 'node:crypto';
import { resolve, basename, join } from 'node:path';
import { homedir } from 'node:os';
import { existsSync } from 'node:fs';
import { createSession, openSession, links, POLICIES, reopenSession, carryOver } from '../src/session.js';
import { startServer } from '../src/server.js';
import { verifiedTunnel } from '../src/tunnel.js';
import { startApp } from '../src/app.js';
import { loadRoomEnv } from '../src/env.js';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// .env lives next to the room's code, git-ignored; it is never read from the session's repo.
try {
  const envFile = join(dirname(fileURLToPath(import.meta.url)), '..', '.env');
  loadRoomEnv(readFileSync(envFile, 'utf8'));   // remembered, so these keys are never handed to agents or to repository code
} catch { /* no .env: email falls back to the host's mail client */ }

const USAGE = `usage:
  coroom                                           start the app: a web console to pick a repo, start or continue sessions, invite people
  coroom app [--port 4400] [--roots <dir,dir>] [--tunnel]   same; --roots are folders whose git repos are offered (default: the parent of the current folder)

  single-session commands (scripting):
  coroom start [--goal "<one line>"] [--repo <path>] [--policy any|all|named] [--quiet] [--new] [--from <session>] [--port 4400]
      serve the repo's latest open session, or create one and serve it; prints the host link and the join link.
      --new: always create a new session.  --from <session|latest>: carry a previous session's goal, confirmed
      decisions and board into the new one.  Without --goal the facilitator asks for the goal in the room.
      --repo defaults to the current directory: run it from the repo, and that repo's Claude Code is the facilitator.
      --quiet: the facilitator only posts decision cards, notices and answers.
  coroom serve  [--session <name|latest>] [--repo <path>] [--port 4400]   open a session and continue it (default: the repo's latest)
  coroom reopen [--session <name|latest>]           reopen a closed session so the conversation can continue; then serve it
  coroom sessions [--all]                           list sessions (this repo; --all for every repo on this machine)
  coroom status | transcript [--session <name>] [--all]
  --tunnel on start or serve: public https address (Cloudflare quick tunnel), alive only while this command runs and
      the session is open; closing the session shuts it. --tunnel-idle <minutes> (default 30) shuts it when idle.

Sessions live in ~/.coroom/sessions/<repo>-<hash>-<time>.db, never inside the repo. --db overrides that.
Env: COROOM_MODEL (default sonnet), COROOM_EFFORT (default low), COROOM_PASS_BUDGET_USD (default 1), COROOM_DRIVER=fake for a silent facilitator.`;

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    goal: { type: 'string' }, repo: { type: 'string', default: process.cwd() }, policy: { type: 'string', default: 'any' },
    db: { type: 'string' }, port: { type: 'string', default: '4400' }, host: { type: 'string', default: '127.0.0.1' },
    roots: { type: 'string' }, all: { type: 'boolean', default: false }, quiet: { type: 'boolean', default: false }, tunnel: { type: 'boolean', default: false }, 'tunnel-idle': { type: 'string', default: '30' }, new: { type: 'boolean', default: false }, from: { type: 'string' }, session: { type: 'string' }, help: { type: 'boolean', short: 'h' },
  },
});
const [cmd = 'app'] = positionals;
const repoPath = resolve(o.repo);
const SESSIONS = join(homedir(), '.coroom', 'sessions');
const repoKey = `${basename(repoPath)}-${createHash('sha1').update(repoPath).digest('hex').slice(0, 8)}`;

// Every session is one file. Names: <repo>-<hash>-<yyyymmdd-hhmmss>.db (older files without the time part count too).
function listSessionFiles(allRepos = false) {
  let files = [];
  try { files = readdirSync(SESSIONS).filter((f) => f.endsWith('.db')); } catch { return []; }
  if (!allRepos) files = files.filter((f) => f === `${repoKey}.db` || f.startsWith(`${repoKey}-`));
  return files.map((f) => ({ name: f.replace(/[.]db$/, ''), path: join(SESSIONS, f), mtime: statSync(join(SESSIONS, f)).mtimeMs })).sort((a, b) => b.mtime - a.mtime);
}
function describe(file) {
  try {
    const { db, session } = openSession(file.path);
    const d = { name: file.name, repo: session.repo, goal: session.goal, createdAt: session.createdAt, closedAt: session.closedAt, messages: db.countMessages(), decisions: db.listDecisions().length, people: db.listParticipants().filter((p) => p.kind === 'human').map((p) => p.name) };
    db.close();
    return d;
  } catch { return null; }
}
function pickSession(spec) {
  const files = listSessionFiles(true);
  if (!spec || spec === 'latest') { const mine = listSessionFiles(false); if (!mine.length) throw new Error(`no session for this repo yet; run start`); return mine[0]; }
  const hit = files.find((f) => f.name === spec || f.name === spec.replace(/[.]db$/, '') || f.path === resolve(spec));
  if (!hit) throw new Error(`no session named ${spec}; run 'coroom sessions --all'`);
  return hit;
}
function newSessionPath() {
  const t = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  return join(SESSIONS, `${repoKey}-${t}.db`);
}
let dbPath = o.db ?? null;

try {
  if (o.help) { console.log(USAGE); process.exit(0); }
  if (cmd === 'app') {
    const roots = o.roots ? o.roots.split(',').map((r) => resolve(r.trim())) : [resolve(process.cwd(), '..')].filter((r) => existsSync(r));
    const app = await startApp({ port: Number(o.port), host: o.host, roots, tunnelIdleMin: Number(o['tunnel-idle']) || 30 });
    console.log(`co-work rooms: ${app.ownerUrl}\n(that link makes this browser the owner; the console is never shown to guests)\nrepos offered from: ${roots.join(', ')}\nsessions in: ~/.coroom/sessions\n\nCtrl-C stops the app. Sessions survive.`);
    const stop = async (why) => { console.log(`\n${why}`); await app.close(); process.exit(0); };
    process.on('SIGINT', () => stop('stopping')); process.on('SIGTERM', () => stop('stopping'));
    if (o.tunnel) { try { await app.openTunnel(); } catch (e) { console.error(`tunnel failed: ${e.message}`); } }
  } else if (cmd === 'start') {
    if (!POLICIES.includes(o.policy)) throw new Error(`--policy must be one of ${POLICIES.join(', ')}`);
    let latest = null;
    if (!dbPath && !o.new) { const mine = listSessionFiles(false); if (mine.length) { const d = describe(mine[0]); if (d && !d.closedAt) latest = mine[0]; } }
    if (latest) {
      dbPath = latest.path;
      console.log(`continuing the latest open session for this repo: ${latest.name}\n(use --new for a fresh one, 'coroom sessions' to see all)\n`);
    } else {
      dbPath = dbPath ?? newSessionPath();
      const { db } = createSession({ dbPath, goal: o.goal, repo: repoPath, policy: o.policy, style: o.quiet ? 'quiet' : 'active' });
      if (o.from) {
        const src = pickSession(o.from);
        const { db: fromDb } = openSession(src.path);
        const r = carryOver(db, fromDb, { label: src.name, fromDbPath: src.path, toDbPath: dbPath });
        fromDb.close();
        console.log(`carried over from ${src.name}: ${r.decisions} decisions, ${r.cards} board cards, ${r.agents} invited agents`);
      }
      db.close();
    }
    await serve();
  } else if (cmd === 'serve') {
    dbPath = dbPath ?? pickSession(o.session).path;
    await serve();
  } else if (cmd === 'reopen') {
    dbPath = dbPath ?? pickSession(o.session).path;
    const { db, session } = openSession(dbPath);
    if (!session.closedAt) console.log('this session is not closed; serving it');
    else { reopenSession(db); console.log(`reopened ${basename(dbPath)}`); }
    db.close();
    await serve();
  } else if (cmd === 'sessions') {
    const files = listSessionFiles(o.all);
    if (!files.length) { console.log(o.all ? 'no sessions on this machine' : `no sessions for ${repoPath} (try --all)`); }
    for (const f of files) {
      const d = describe(f);
      if (!d) { console.log(`${f.name}  (unreadable)`); continue; }
      console.log(`${d.closedAt ? 'closed' : 'OPEN  '}  ${f.name}\n        ${d.goal || '(no goal)'}\n        ${o.all ? d.repo + ' · ' : ''}${new Date(d.createdAt).toLocaleString()} · ${d.people.join(', ') || 'nobody joined'} · ${d.messages} messages · ${d.decisions} decisions`);
    }
  } else if (cmd === 'status') {
    dbPath = dbPath ?? pickSession(o.session).path;
    const { db, session } = openSession(dbPath);
    const ps = db.listParticipants();
    const ds = db.listDecisions();
    const st = db.passStats();
    const l = links(session, `http://${o.host}:${o.port}`);
    console.log(`goal: ${session.goal || '(not set yet)'}\nrepo: ${session.repo}\npolicy: ${session.policy}${session.closedAt ? `\nclosed: ${session.closedAt}` : ''}\ndb: ${dbPath}\nparticipants: ${ps.map((p) => `${p.name} (${p.kind}${p.isHost ? ', host' : ''})`).join(', ')}\nmessages: ${db.countMessages()}\ndecisions: ${ds.length} (${ds.map((d) => `#${d.id} ${d.status}`).join(', ') || 'none'})\nfacilitator passes: ${st.n}, $${(st.cost ?? 0).toFixed(2)}${db.getMeta('facilitator_session_id') ? `\nfacilitator session: ${db.getMeta('facilitator_session_id')}  (open it: cd ${session.repo} && claude --resume ${db.getMeta('facilitator_session_id')})` : ''}\n\nhost link: ${l.host}\njoin link: ${l.join}\n(links assume port ${o.port}; pass --port if the server runs elsewhere)`);
    db.close();
  } else if (cmd === 'transcript') {
    dbPath = dbPath ?? pickSession(o.session).path;
    const { db, session } = openSession(dbPath);
    console.log(`# ${session.goal || '(no goal set)'}\n# repo ${session.repo} · policy ${session.policy} · opened ${session.createdAt}${session.closedAt ? ` · closed ${session.closedAt}` : ''}\n`);
    for (const m of db.messagesAfter(0, 100000)) {
      if (m.excluded && !o.all) continue;
      const who = db.participant(m.participantId);
      const t = m.createdAt.slice(11, 19);
      console.log(`[${m.seq}] ${t} ${who?.name ?? m.participantId}${m.kind === 'agent' ? ' (agent)' : ''}${m.system ? ' (system)' : ''}${m.excluded ? ' (excluded)' : ''}: ${m.text}`);
    }
    db.close();
  } else {
    throw new Error(`unknown command ${cmd}\n${USAGE}`);
  }
} catch (e) {
  console.error(`error: ${e.message}`);
  process.exit(1);
}

async function serve() {
  const pre = openSession(dbPath);
  if (o.tunnel && pre.session.closedAt) { pre.db.close(); throw new Error('this session is closed; a closed session is never exposed'); }
  pre.db.close();
  let tunnel = null;
  let room = null;
  const shutdown = async (why) => {
    process.stdout.write(`\n${why}\n`);
    if (tunnel) { await tunnel.stop(); console.log('tunnel closed: the room is no longer reachable from outside'); tunnel = null; }
    if (room) room.close();
    process.exit(0);
  };
  room = await startServer({ dbPath, port: Number(o.port), host: o.host, onClosed: () => shutdown('session closed by the host; shutting down') });
  const { url, db } = room;
  const s = db.getSession();
  const l = links(s, url);
  console.log(`room: ${s.goal || '(no goal yet; the facilitator will ask for it)'}\nrepo: ${s.repo}\nstate: ${dbPath}\nfacilitator: Claude Code in that repo (${process.env.COROOM_DRIVER === 'fake' ? 'FAKE driver, silent' : `model ${process.env.COROOM_MODEL || 'sonnet'}, effort ${process.env.COROOM_EFFORT || 'low'}, budget $${process.env.COROOM_PASS_BUDGET_USD || 1}/pass`})\n\nhost link (keep it):   ${l.host}\njoin link (share it):  ${l.join}`);
  process.on('SIGINT', () => shutdown('stopping; the session survives and \'coroom serve\' brings it back'));
  process.on('SIGTERM', () => shutdown('stopping'));
  if (!o.tunnel) { console.log(`\nLocal only. Add --tunnel to let guests elsewhere ask to enter. Ctrl-C stops the server.`); return; }
  try {
    console.log('\nopening a public address and checking it answers (this can take a minute)…');
    tunnel = await verifiedTunnel({ port: Number(o.port), host: o.host, onAttempt: (i, u) => console.log(`  attempt ${i}: ${u} … checking`), onExit: () => { tunnel = null; console.log('\ntunnel process ended; the room is local only again'); } });
  } catch (e) {
    console.error(`tunnel failed: ${e.message}\nThe room is serving locally only.`);
    return;
  }
  room.close(); // restart the server with the public URL known, so pages can show the warning
  room = await startServer({ dbPath, port: Number(o.port), host: o.host, publicUrl: tunnel.url, onClosed: () => shutdown('session closed by the host; shutting down') });
  const pl = links(s, tunnel.url);
  const banner = () => `\n${'!'.repeat(72)}\n!!  SESSION OPEN AND REACHABLE FROM THE INTERNET: ${tunnel.url}\n!!  ${room.onlineCount()} connected. Only people you let in can enter. Ctrl-C or close the session to shut the door.\n!!  (a new address takes about 10 seconds to resolve)\n${'!'.repeat(72)}\n\nhost link (public):  ${pl.host}\njoin link (public):  ${pl.join}\n`;
  console.log(banner());
  const idleMin = Number(o['tunnel-idle']) || 30;
  let idleSince = Date.now();
  const tick = setInterval(async () => {
    if (!tunnel) return clearInterval(tick);
    const n = room.onlineCount();
    if (n > 0) idleSince = Date.now();
    const idle = Math.round((Date.now() - idleSince) / 60000);
    process.stdout.write(`[${new Date().toLocaleTimeString()}] OPEN via tunnel · ${n} connected · idle ${idle} min (limit ${idleMin})\n`);
    if (idle >= idleMin) {
      await tunnel.stop(); tunnel = null; clearInterval(tick);
      console.log(`nobody connected for ${idleMin} minutes: tunnel closed, the room is local only. Restart with --tunnel to open it again.`);
    }
  }, 60000);
  tick.unref();
}
