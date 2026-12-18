import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { agentEnv } from '../env.js';

// Starting an agent CLI, for every caller. Three things can go wrong on a machine in use:
// - the CLI updates itself and its command is missing for a second or two: wait and start again;
// - the process ignores a polite stop: after a grace period it is killed, so nobody waits forever;
// - the room stops while calls are running: they are stopped with it, not left spending.
const running = new Set();
process.on('exit', () => { for (const c of running) { try { c.kill('SIGKILL'); } catch { /* already gone */ } } });

export const RETRY_MS = [500, 1500, 3000];

export function launch(bin, args, { cwd }, { onStart, onError }, tries = RETRY_MS) {
  const child = spawn(bin, args, { cwd, env: agentEnv(), stdio: ['ignore', 'pipe', 'pipe'] });
  running.add(child);
  child.on('close', () => running.delete(child));
  child.on('error', (e) => {
    running.delete(child);
    if (e.code === 'ENOENT' && tries.length && existsSync(cwd)) return void setTimeout(() => launch(bin, args, { cwd }, { onStart, onError }, tries.slice(1)), tries[0]);
    onError(e.code === 'ENOENT' ? new Error(existsSync(cwd) ? `the "${bin}" command was not found` : `the folder ${cwd} does not exist`) : e);
  });
  if (child.pid != null) onStart(child);
}

export function terminate(child, graceMs = 3000) {
  child.kill('SIGTERM');
  const t = setTimeout(() => { if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL'); }, graceMs);
  t.unref();
}

// Run to the end and collect the output. Always settles: at the latest when the time limit passes.
export function exec(bin, args, { cwd, timeoutMs }) {
  return new Promise((resolve) => {
    let stdout = '', stderr = '', child = null, done = false;
    const finish = (r) => { if (done) return; done = true; clearTimeout(timer); resolve({ stdout, stderr, code: null, ...r }); };
    const timer = setTimeout(() => { if (child) terminate(child); finish({ timedOut: true, error: `no answer after ${Math.round(timeoutMs / 1000)} seconds` }); }, timeoutMs);
    launch(bin, args, { cwd }, {
      onError: (e) => finish({ code: -1, error: e.message, notStarted: true }),
      onStart: (c) => {
        child = c;
        if (done) return terminate(c);
        c.stdout.on('data', (d) => { stdout += d; });
        c.stderr.on('data', (d) => { stderr += d; });
        c.on('close', (code) => finish({ code }));
      },
    });
  });
}

// The CLI's own failure codes, in words a room can read.
export function failureText(subtype, detail, budgetUsd) {
  if (subtype === 'error_max_budget_usd') return `stopped at its spend limit${budgetUsd ? ` ($${Number(budgetUsd).toFixed(2)} for this call)` : ''}`;
  return `claude ${subtype ?? 'error'}: ${String(detail ?? '').slice(0, 400)}`;
}
