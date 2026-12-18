// npm run interview: a fresh copy of the sample app, a fresh room with three decisions ready, and the
// host and guest links. Arguments go to `coroom serve`: --port 4410, --tunnel.
// --again brings back the latest interview room, as it was, after the terminal or the machine went down.
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:net';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepare, latest } from './seed.js';
import { DECISIONS } from './scenario.js';

const here = dirname(fileURLToPath(import.meta.url));
const stop = (msg) => { console.error(`cannot start: ${msg}`); process.exit(1); };

// Builds here take about a minute. Waiting 20 for a stuck one would end the interview.
process.env.COROOM_EXEC_TIMEOUT_MIN ??= '5';
process.env.COROOM_EXEC_STALL_MIN ??= '2';

const again = process.argv.includes('--again');
const args = process.argv.slice(2).filter((a) => a !== '--again');
const at = args.indexOf('--port');
const port = at >= 0 ? Number(args[at + 1]) : 4410;
if (at < 0) args.push('--port', String(port));
const claude = process.env.COROOM_CLAUDE_BIN || 'claude';
try { execFileSync(claude, ['--version'], { stdio: 'ignore' }); } catch { stop(`"${claude}" does not run. Install Claude Code and sign in.`); }
await new Promise((ok) => {
  const s = createServer();
  s.once('error', () => stop(`port ${port} is in use. Stop what is on it, or pass --port.`));
  s.listen(port, '127.0.0.1', () => s.close(ok));
});

const run = again ? latest() : prepare();
if (!run) stop('there is no earlier interview room to bring back. Leave out --again.');
if (again) console.log(`back in the room ${run.id}\n`);
else console.log(`fresh sample repo and room: ${run.id}\nif this stops, "npm run interview -- --again" brings the same room back\ndecisions ready:\n${DECISIONS.map((d, i) => `  #${i + 1} ${d.size}: ${d.text}`).join('\n')}\n`);
const child = spawn(process.execPath, [join(here, '..', 'bin', 'coroom.js'), 'serve', '--db', run.dbPath, ...args], { stdio: 'inherit' });
process.on('SIGINT', () => {});                       // Ctrl-C already reaches the child
process.on('SIGTERM', () => child.kill('SIGTERM'));
child.on('exit', (code) => process.exit(code ?? 1));
