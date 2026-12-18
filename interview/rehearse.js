// npm run interview:rehearse -- [--runs 1] [--only fix|feature|risky] [--out <file.json>]
// Runs the interview for real, through the same command and the same HTTP calls the page makes: cold
// start, join as host, send decision 3 to the reviewer, then confirm, authorize and build all three.
// Prints time and cost per step. This makes paid model calls.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { openSession } from '../src/session.js';
import { DECISIONS } from './scenario.js';
import { verdictLine } from '../src/verify.js';

const here = dirname(fileURLToPath(import.meta.url));
const { values: o } = parseArgs({ options: { runs: { type: 'string', default: '1' }, port: { type: 'string', default: '4419' }, only: { type: 'string' }, out: { type: 'string' } } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const secs = (ms) => Math.round(ms / 100) / 10;
async function until(what, ms, fn) {
  const t0 = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error(`${what}: nothing after ${ms / 1000}s`);
    await sleep(200);
  }
}

async function rehearse(run) {
  const base = `http://127.0.0.1:${o.port}`;
  const t0 = Date.now();
  const child = spawn(process.execPath, [join(here, 'start.js'), '--port', o.port], { stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  const steps = [];
  let db = null;
  try {
    const link = await until('start', 30000, () => {
      if (child.exitCode !== null) throw new Error(`start exited: ${out}`);
      return out.match(/host link[^\n]*\?t=(\S+)/);
    });
    const dbPath = out.match(/^state: (.+)$/m)[1];
    await until('the room page', 15000, () => fetch(`${base}/host`).then((r) => r.ok, () => false));
    const startMs = Date.now() - t0;
    db = openSession(dbPath).db;
    const post = async (path, body) => {
      const r = await fetch(base + path, { method: 'POST', body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok) throw new Error(`${path}: ${j.error}`);
      return j;
    };
    const sum = (table) => db.raw.prepare(`SELECT COALESCE(SUM(cost_usd), 0) AS c FROM ${table}`).get().c;
    const { token } = await post('/api/join', { hostToken: link[1], name: 'Host' });

    // The reviewer first, on the decision it should question.
    const risky = DECISIONS.findIndex((d) => d.key === 'risky') + 1;
    if (!o.only || o.only === 'risky') {
      const tr = Date.now();
      await post('/api/assign', { token, assignee: 'reviewer', decisionId: risky });
      const review = await until('the review', 300000, () => db.listAssignments().find((a) => a.finishedAt));
      steps.push({ step: `review #${risky}`, seconds: secs(Date.now() - tr), costUsd: sum('agent_runs'), review });
      console.log(`run ${run}  review #${risky}: ${review.status} in ${steps.at(-1).seconds}s, $${sum('agent_runs').toFixed(2)}`);
    }

    for (let i = 0; i < DECISIONS.length; i++) {
      if (o.only && DECISIONS[i].key !== o.only) continue;
      const id = i + 1;
      await post('/api/decision', { token, id, action: 'confirm' });
      const tb = Date.now();
      await post('/api/decision', { token, id, action: 'authorize' });
      const w = await until(`build #${id}`, 900000, () => db.listWork().find((x) => x.decisionId === id && x.finishedAt));
      const seconds = secs(Date.now() - tb);
      const a = w.artifacts ?? {};
      let previewSeconds = null;
      if (a.outcome === 'built') {
        const line = await until(`preview #${id}`, 70000, () => db.work(w.id).progress.find((p) => /^preview (ready|not available)/.test(p.text)));
        if (/^preview ready/.test(line.text)) previewSeconds = secs(Date.now() - tb);
      }
      steps.push({ step: `build #${id}`, size: DECISIONS[i].size, seconds, previewSeconds, costUsd: w.costUsd, outcome: a.outcome ?? w.status, check: a.check?.summary ?? null, verdict: a.check?.verdict ?? null, proof: a.check?.proof ?? null, missing: a.check?.missing ?? [], fixes: a.check?.fixes ?? 0, branch: a.branch, diffstat: a.diffstat, summary: w.summary });
      console.log(`run ${run}  build #${id}: ${a.outcome ?? w.status} in ${seconds}s (app usable at ${previewSeconds ?? '-'}s), $${(w.costUsd ?? 0).toFixed(2)}, fix attempts ${a.check?.fixes ?? 0}. ${verdictLine(a.check)}`);
    }
    await sleep(3000);
    await until('the facilitator to settle', 180000, () => db.raw.prepare('SELECT COUNT(*) AS n FROM passes WHERE finished_at IS NULL').get().n === 0);
    const cost = { builds: sum('work'), reviewer: sum('agent_runs'), facilitator: sum('passes') };
    cost.total = cost.builds + cost.reviewer + cost.facilitator;
    console.log(`run ${run}  start ${secs(startMs)}s, whole run ${secs(Date.now() - t0)}s, total $${cost.total.toFixed(2)} (builds $${cost.builds.toFixed(2)}, reviewer $${cost.reviewer.toFixed(2)}, facilitator $${cost.facilitator.toFixed(2)})`);
    return { run, dbPath, startSeconds: secs(startMs), totalSeconds: secs(Date.now() - t0), cost, steps };
  } catch (e) {
    console.log(`run ${run}  FAILED: ${e.message}`);
    return { run, error: e.message, steps };
  } finally {
    if (db) db.close();
    child.kill('SIGTERM');
    await until('the room to stop', 15000, () => child.exitCode !== null || child.signalCode !== null);
  }
}

const results = [];
for (let r = 1; r <= Number(o.runs); r++) {
  results.push(await rehearse(r));
  if (o.out) writeFileSync(o.out, JSON.stringify(results, null, 2));
  await sleep(1000);
}
process.exit(results.some((r) => r.error) ? 1 : 0);
