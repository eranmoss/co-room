#!/usr/bin/env node
// Runs interview/<script> on a Node that can load the database module. That module is compiled for one
// Node version, so on a machine with several the default one may not work: find one that does instead
// of failing in front of people.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const [script, ...args] = process.argv.slice(2);
const loads = (node) => spawnSync(node, ['-e', 'const D = require("better-sqlite3"); new D(":memory:").close();'], { cwd: join(here, '..'), stdio: 'ignore' }).status === 0;
const nvm = join(homedir(), '.nvm', 'versions', 'node');
const installed = () => (existsSync(nvm) ? readdirSync(nvm) : []).map((v) => join(nvm, v, 'bin', 'node')).filter((n) => existsSync(n));
const node = loads(process.execPath) ? process.execPath : installed().find(loads);
if (!node) {
  console.error(`cannot start: the database module does not load on Node ${process.version}. Run "npm ci" first; if it still fails, switch to Node 24.`);
  process.exit(1);
}
if (node !== process.execPath) console.log(`(Node ${process.version} cannot load the installed database module; using ${node.replace(homedir(), '~')})`);
const child = spawn(node, [join(here, script), ...args], { stdio: 'inherit' });
process.on('SIGINT', () => {});                       // Ctrl-C already reaches the child
process.on('SIGTERM', () => child.kill('SIGTERM'));
child.on('exit', (code) => process.exit(code ?? 1));
