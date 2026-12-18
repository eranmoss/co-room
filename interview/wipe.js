// npm run interview:wipe [-- --all | --id interview-YYYYMMDD-HHMMSS] [--yes] [--dry-run]
// Removes what an interview room kept about the people in it: the database, the shared files and agent
// notes, the sample repo with its branches, the worktrees, and what Claude Code kept about the room's
// agents (transcripts, edit history, temporary files). Without options: the latest interview room.
//
// Nothing is deleted until every target of every room is proved to be that room's own. One target that
// cannot be proved stops the whole command, with nothing deleted.
import { existsSync, lstatSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync } from 'node:fs';
import { join, basename } from 'node:path';
import { homedir, userInfo } from 'node:os';
import { createInterface } from 'node:readline/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { openDb } from '../src/db.js';

const ID = /^interview-\d{8}-\d{6}$/;
const list = (dir) => (existsSync(dir) ? readdirSync(dir) : []);
// The folder name Claude Code gives to the transcripts of a working folder.
const slug = (path) => path.replace(/[^A-Za-z0-9]/g, '-');

const SESSION = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export const defaults = () => ({ root: join(homedir(), '.coroom'), claude: join(homedir(), '.claude'), tmp: `/tmp/claude-${userInfo().uid}` });

export function rooms({ root } = defaults()) {
  const ids = [...list(join(root, 'interview')), ...list(join(root, 'sessions')).filter((f) => f.endsWith('.db')).map((f) => f.slice(0, -3))];
  return [...new Set(ids)].filter((x) => ID.test(x)).sort();
}

// Every place one room writes to. Names are matched against the room's full id and the endings the room adds,
// never against a part of a name.
export function targets(id, { root, claude, tmp } = defaults()) {
  if (!ID.test(id)) throw new Error(`refusing: "${id}" is not the id of an interview room`);
  const sessions = join(root, 'sessions');
  const out = [
    ...list(sessions).filter((f) => ['.db', '.db-wal', '.db-shm', '.db-journal', '-files'].some((end) => f === id + end)).map((f) => ({ kind: f.endsWith('-files') ? 'shared files and agent notes' : 'database', parent: sessions, path: join(sessions, f) })),
    { kind: 'sample repo and branches', parent: join(root, 'interview'), path: join(root, 'interview', id) },
    { kind: 'worktrees', parent: join(root, 'worktrees'), path: join(root, 'worktrees', id) },
  ].filter((t) => existsSync(t.path));
  // Claude Code keeps its own copy of what the agents read, people's messages included, outside the room's folder.
  const own = [join(root, 'interview', id), join(root, 'worktrees', id)];
  const ours = (dir) => list(dir).filter((f) => own.some((d) => f === slug(d) || f.startsWith(`${slug(d)}-`)));
  const projects = join(claude, 'projects');
  const transcripts = ours(projects).map((f) => ({ kind: 'agent transcripts', parent: projects, path: join(projects, f), own }));
  // Files named after an agent session. The session ids come from the transcripts, which prove themselves below.
  const ids = transcripts.flatMap((t) => list(t.path).filter((f) => f.endsWith('.jsonl')).map((f) => f.slice(0, -6))).filter((x) => SESSION.test(x));
  for (const [dir, kind] of [['file-history', 'agent edit history'], ['session-env', 'agent session folder']]) for (const x of ids) if (existsSync(join(claude, dir, x))) out.push({ kind, parent: join(claude, dir), path: join(claude, dir, x), ids });
  for (const f of ours(tmp)) out.push({ kind: 'agent temporary files', parent: tmp, path: join(tmp, f), ids });
  return [...out, ...transcripts];
}

// Throws unless the target is certainly this room's. Returns the reason it is.
export function prove(id, t, { root } = defaults()) {
  const no = (why) => { throw new Error(`refusing: ${t.path}: ${why}`); };
  if (lstatSync(t.path).isSymbolicLink()) no('it is a link to somewhere else');
  if (realpathSync(t.path) !== join(realpathSync(t.parent), basename(t.path))) no(`it is not directly inside ${t.parent}`);
  if (t.ids) {
    const names = t.kind === 'agent temporary files' ? list(t.path) : [basename(t.path)];
    const odd = names.find((x) => !t.ids.includes(x));
    if (odd) no(`${odd} is not a session of this room's agents`);
    return 'belongs to agent sessions whose transcripts are proved here';
  }
  if (t.kind !== 'agent transcripts') {
    if (!realpathSync(t.path).startsWith(realpathSync(root) + '/')) no(`it is outside ${root}`);
    if (!basename(t.path).startsWith(id)) no('its name is not the id of this room');
    return `directly inside ${t.parent.replace(homedir(), '~')}, named after the room`;
  }
  // These are outside the room's folder, so the name is not enough: every transcript has to say that it ran in the room's folder.
  let seen = 0;
  for (const f of readdirSync(t.path, { recursive: true, withFileTypes: true })) {
    if (!f.isFile() || !f.name.endsWith('.jsonl')) continue;
    for (const line of readFileSync(join(f.parentPath ?? f.path, f.name), 'utf8').split('\n')) {
      if (!line.includes('"cwd"')) continue;
      let cwd; try { cwd = JSON.parse(line).cwd; } catch { continue; }
      if (typeof cwd !== 'string') continue;
      if (!t.own.some((d) => cwd === d || cwd.startsWith(`${d}/`))) no(`a transcript in it ran in ${cwd}`);
      seen++;
    }
  }
  if (!seen) no('no transcript in it says where it ran');
  return `${seen} entries, all recorded inside the room's own folders`;
}

// A room that is still being served would write its files again.
function running(id) {
  const out = execFileSync('ps', ['-eo', 'pid=,args='], { encoding: 'utf8' });
  const pids = new Set(out.split('\n').filter((l) => l.includes(`${id}.db`) && !l.includes('wipe.js')).map((l) => l.trim().split(/\s+/)[0]));
  // The control center holds a room open without naming it on its command line; Linux shows that in /proc.
  for (const pid of list('/proc').filter((x) => /^\d+$/.test(x) && Number(x) !== process.pid)) {
    let fds; try { fds = readdirSync(`/proc/${pid}/fd`); } catch { continue; }   // another user's process, or gone
    for (const fd of fds) { try { if (readlinkSync(`/proc/${pid}/fd/${fd}`).includes(`/${id}.db`)) pids.add(pid); } catch { /* closed meanwhile */ } }
  }
  return [...pids];
}

function people(id, { root }) {
  const path = join(root, 'sessions', `${id}.db`);
  if (!existsSync(path)) return null;
  const db = openDb(path);
  try { return { names: db.listParticipants().filter((p) => p.kind === 'human' && p.role !== 'sample').map((p) => p.name), messages: db.countMessages() }; } finally { db.close(); }
}

// Plan for all rooms first; a refusal here happens before anything is touched.
export function plan(ids, where = defaults(), { isRunning = running } = {}) {
  return ids.map((id) => {
    const pids = isRunning(id);
    if (pids.length) throw new Error(`refusing: ${id} is still running (process ${pids.join(', ')}). Stop it with Ctrl-C first.`);
    const who = people(id, where);   // opened before the files are listed, because opening a database adds files beside it
    return { id, who, targets: targets(id, where).map((t) => ({ ...t, proof: prove(id, t, where) })) };
  });
}

// Deletes what plan() proved, proving each again right before, and checks that it is gone.
export function wipe(planned, where = defaults()) {
  let n = 0;
  for (const r of planned) for (const t of r.targets) {
    if (!existsSync(t.path)) continue;                 // the database's side files disappear with it
    prove(r.id, t, where);
    rmSync(t.path, { recursive: true });
    if (existsSync(t.path)) throw new Error(`${t.path} is still there`);
    n++;
  }
  for (const r of planned) { const left = targets(r.id, where); if (left.length) throw new Error(`left behind: ${left.map((t) => t.path).join(', ')}`); }
  return n;
}

async function main() {
  const { values: o } = parseArgs({ options: { all: { type: 'boolean', default: false }, id: { type: 'string' }, yes: { type: 'boolean', default: false }, 'dry-run': { type: 'boolean', default: false } } });
  const found = rooms();
  const ids = o.id ? [o.id] : o.all ? found : found.slice(-1);
  if (!ids.length) { console.log('There is no interview room on this machine.'); return; }
  const planned = plan(ids);
  const count = planned.reduce((n, r) => n + r.targets.length, 0);
  if (!count) { console.log(`Nothing is left of ${ids.join(', ')}.`); return; }
  for (const r of planned) {
    console.log(`\n${r.id}${r.who ? `: ${r.who.messages} messages${r.who.names.length ? `, people: ${r.who.names.join(', ')}` : ''}` : ''}`);
    for (const t of r.targets) console.log(`  ${t.path.replace(homedir(), '~')}\n    ${t.kind}; ${t.proof}`);
  }
  if (o['dry-run']) { console.log(`\n${count} targets proved. Nothing deleted (--dry-run).`); return; }
  if (!o.yes) {
    if (!process.stdin.isTTY) throw new Error('not a terminal: add --yes to delete these');
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const a = await rl.question(`\nDelete these ${count} for good? Type wipe: `); rl.close();
    if (a.trim() !== 'wipe') { console.log('Nothing deleted.'); return; }
  }
  console.log(`\n${wipe(planned)} deleted, and checked: nothing of ${ids.length === 1 ? ids[0] : `these ${ids.length} rooms`} is left.`);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(`${e.message}\nNothing more was deleted.`); process.exit(1); });
