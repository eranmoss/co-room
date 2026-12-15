#!/usr/bin/env node
// The detection harness (requirements.md, section 8): replay labelled transcripts through the real
// facilitator and count what it got wrong. This is the test for the facilitator's prompt and thresholds;
// run it before trying a change to either in a live room.
import { parseArgs } from 'node:util';
import { join, dirname, resolve } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { loadCorpus, SETS } from '../src/harness/corpus.js';
import { replay } from '../src/harness/replay.js';
import { score, aggregate, formatReport, formatSummary } from '../src/harness/score.js';
import { exportSession } from '../src/harness/import.js';
import { claudeDriver, fakeDriver } from '../src/facilitator/driver.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const USAGE = `usage:
  coroom-harness check [name...]                 validate transcripts and label files
  coroom-harness run [name...] [--set tuning|heldout|all] [--parallel 3] [--latency 15|real] [--quiet]
                     [--model sonnet] [--effort low] [--every 6] [--silence 8] [--out <dir>] [--driver fake]
      replay each transcript through the facilitator and score it against its labels.
      --latency: how long a pass is in flight, in seconds of transcript time; messages inside that window
                 land before the pass is applied. "real" uses each call's measured duration.
      --quiet:   the facilitator's quiet style (no unbidden contributions).
      Results go to ~/.coroom/harness/<time>/: one database and one JSON per transcript, and summary.txt.
  coroom-harness import <session.db> --name <name> [--set tuning]
      turn a room session into a transcript and an empty label file for a person to fill in.
  --corpus <dir> (default: the corpus folder next to this code)`;

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    set: { type: 'string', default: 'all' }, parallel: { type: 'string', default: '3' }, latency: { type: 'string', default: '15' },
    quiet: { type: 'boolean', default: false }, model: { type: 'string' }, effort: { type: 'string' }, every: { type: 'string' }, silence: { type: 'string' },
    out: { type: 'string' }, driver: { type: 'string' }, corpus: { type: 'string', default: join(HERE, '..', 'corpus') }, name: { type: 'string' }, help: { type: 'boolean', short: 'h' },
  },
});
const [cmd, ...names] = positionals;
if (o.help || !cmd) { console.log(USAGE); process.exit(cmd ? 0 : 2); }
const fail = (msg) => { console.error(msg); process.exit(1); };

if (cmd === 'check') {
  const corpus = loadCorpus(o.corpus, { names });
  let bad = 0;
  for (const c of corpus) {
    for (const p of c.problems) { console.log(p); bad += 1; }
    if (!c.problems.length) console.log(`${c.name}: ok  [${c.labels.set}, ${c.labels.source}]  ${c.messages.length} messages, ${(c.labels.decisions ?? []).length} decisions, ${(c.labels.not_decided ?? []).length} not decided`);
  }
  process.exit(bad ? 1 : 0);
}

if (cmd === 'import') {
  const [dbPath] = names;
  if (!dbPath || !o.name) fail('usage: coroom-harness import <session.db> --name <name> [--set tuning]');
  if (!SETS.includes(o.set === 'all' ? 'tuning' : o.set)) fail(`--set must be one of ${SETS.join(', ')}`);
  const tPath = join(o.corpus, `${o.name}.jsonl`), lPath = join(o.corpus, `${o.name}.labels.json`);
  if (existsSync(tPath) || existsSync(lPath)) fail(`${o.name} already exists in ${o.corpus}; pick another name`);
  const { messages, labels } = exportSession(resolve(dbPath), { set: o.set === 'all' ? 'tuning' : o.set });
  if (!messages.length) fail('that session has no messages from people or invited agents');
  writeFileSync(tPath, messages.map((m) => JSON.stringify(m)).join('\n') + '\n');
  writeFileSync(lPath, JSON.stringify(labels, null, 2) + '\n');
  console.log(`${messages.length} messages -> ${tPath}\nlabels to fill in -> ${lPath}\nRead the transcript, list what was decided and what was not, then run: coroom-harness check ${o.name}`);
  process.exit(0);
}

if (cmd !== 'run') fail(USAGE);
if (!['all', ...SETS].includes(o.set)) fail(`--set must be all, ${SETS.join(' or ')}`);
const corpus = loadCorpus(o.corpus, { names, set: o.set });
if (!corpus.length) fail('no transcripts match');
const problems = corpus.flatMap((c) => c.problems);
if (problems.length) fail(`${problems.join('\n')}\nfix the corpus first (coroom-harness check)`);

const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const outDir = o.out ? resolve(o.out) : join(homedir(), '.coroom', 'harness', stamp);
mkdirSync(outDir, { recursive: true });
const latencyMs = o.latency === 'real' ? 'real' : Number(o.latency) * 1000;
if (latencyMs !== 'real' && !(latencyMs >= 0)) fail('--latency must be a number of seconds, or "real"');
const facilitatorOptions = {};
if (o.every) facilitatorOptions.everyN = Number(o.every);
if (o.silence) facilitatorOptions.silenceMs = Number(o.silence) * 1000;

const reports = new Array(corpus.length);
let next = 0;
async function worker() {
  for (;;) {
    const i = next++;
    if (i >= corpus.length) return;
    const c = corpus[i];
    // The facilitator is Claude Code started in a folder. A transcript about a made-up product gets a
    // folder holding only a short README, so there is something true to read and nothing to wander in.
    const repo = join(outDir, `${c.name}-repo`);
    mkdirSync(repo, { recursive: true });
    writeFileSync(join(repo, 'README.md'), `# ${c.labels.goal}\n\n${c.labels.context ?? 'No further context: this folder stands in for the repository of the product under discussion.'}\n`);
    const driver = o.driver === 'fake'
      ? fakeDriver({ candidates: [], answers: [], open_questions: [], board: [], contribution: { kind: 'none', text: '' } })
      : claudeDriver({ cwd: repo, ...(o.model ? { model: o.model } : {}), ...(o.effort ? { effort: o.effort } : {}) });
    const t0 = Date.now();
    const result = await replay({
      name: c.name, messages: c.messages, labels: c.labels, driver, dbPath: join(outDir, `${c.name}.db`), repo, latencyMs, style: o.quiet ? 'quiet' : 'active', facilitatorOptions,
      onPass: (s) => process.stderr.write(`  ${c.name}: pass ${s.passId} (${s.trigger}) through message ${s.pos}${s.error ? `  FAILED: ${s.error.slice(0, 160)}` : ''}\n`),
    });
    const report = score(result, c.labels);
    reports[i] = report;
    writeFileSync(join(outDir, `${c.name}.json`), JSON.stringify({ report, result }, null, 2));
    process.stderr.write(`${c.name}: done in ${Math.round((Date.now() - t0) / 1000)}s\n`);
  }
}
await Promise.all(Array.from({ length: Math.max(1, Math.min(Number(o.parallel) || 1, corpus.length)) }, worker));

const out = [];
out.push(`Detection harness, ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`);
out.push(`facilitator: ${o.driver === 'fake' ? 'fake driver (no model)' : `Claude Code, model ${o.model ?? process.env.COROOM_MODEL ?? 'sonnet'}, effort ${o.effort ?? process.env.COROOM_EFFORT ?? 'low'}`}, style ${o.quiet ? 'quiet' : 'active'}, pass latency ${o.latency}s, every ${facilitatorOptions.everyN ?? 6} messages, silence ${(facilitatorOptions.silenceMs ?? 8000) / 1000}s`);
out.push('');
for (const r of reports) { out.push(formatReport(r)); out.push(''); }
for (const [title, pick] of [['TUNING SET', (r) => r.set === 'tuning'], ['HELD-OUT SET', (r) => r.set === 'heldout'], ['SCRIPTED', (r) => r.source === 'scripted'], ['REAL MEETINGS', (r) => r.source === 'real'], ['ALL', () => true]]) {
  const rs = reports.filter(pick);
  if (rs.length && (title === 'ALL' ? reports.length > 1 : rs.length < reports.length || title.endsWith('SET'))) { out.push(formatSummary(title, aggregate(rs))); out.push(''); }
}
out.push(`details: ${outDir}`);
const text = out.join('\n');
writeFileSync(join(outDir, 'summary.txt'), text + '\n');
writeFileSync(join(outDir, 'summary.json'), JSON.stringify({ reports, tuning: aggregate(reports.filter((r) => r.set === 'tuning')), heldout: aggregate(reports.filter((r) => r.set === 'heldout')), all: aggregate(reports) }, null, 2));
console.log(text);
process.exit(reports.some((r) => r.passErrors) ? 1 : 0);
