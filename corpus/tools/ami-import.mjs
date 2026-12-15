#!/usr/bin/env node
// Turns an excerpt of an AMI Meeting Corpus meeting into a corpus transcript and label file.
//
// The AMI corpus (https://groups.inf.ed.ac.uk/ami/corpus/, CC BY 4.0) is recorded four-person design
// meetings with hand transcripts and hand annotations. The labels come from two of its layers:
//   abstractive/<m>.abssumm.xml   an annotator's summary, with a <decisions> section, one sentence each
//   extractive/<m>.summlink.xml   links from each summary sentence to the dialogue acts that support it
// Nobody on this project wrote those labels, which is the point: they are an independent human read.
//
// usage:
//   node corpus/tools/ami-import.mjs <ami-dir> --list <meeting>            the meeting's turns and decisions
//   node corpus/tools/ami-import.mjs <ami-dir> <meeting> --from <turn> --to <turn> --set heldout --goal "..." [--name x] [--out corpus]
// <ami-dir> is the unpacked ami_public_manual_1.6.2.zip.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: { list: { type: 'boolean', default: false }, from: { type: 'string' }, to: { type: 'string' }, set: { type: 'string', default: 'heldout' }, goal: { type: 'string' }, name: { type: 'string' }, out: { type: 'string', default: 'corpus' }, gap: { type: 'string', default: '2' } },
});
const [dir, meeting] = positionals;
if (!dir || !meeting) { console.error('usage: ami-import.mjs <ami-dir> <meeting> [--list | --from n --to n --goal "..."]'); process.exit(2); }

const NAMES = { A: 'Anna', B: 'Ben', C: 'Cara', D: 'Dan', E: 'Eve' };
const DROP = new Set(['ami_da_1', 'ami_da_2', 'ami_da_3']); // backchannel, stall, fragment: not messages unless a decision cites them
const read = (p) => readFileSync(p, 'latin1');
const unescape = (s) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const speakers = readdirSync(join(dir, 'words')).filter((f) => f.startsWith(`${meeting}.`)).map((f) => f.split('.')[1]).sort();
if (!speakers.length) { console.error(`no words files for ${meeting} in ${dir}`); process.exit(1); }

// words, indexed by speaker and position
const words = {};
for (const s of speakers) {
  words[s] = [];
  for (const m of read(join(dir, 'words', `${meeting}.${s}.words.xml`)).matchAll(/<(\w+) nite:id="[^"]*?words(\d+)"([^>]*?)(?:\/>|>([^<]*)<\/\1>)/g)) {
    const [, tag, n, attrs, text] = m;
    const start = Number((attrs.match(/starttime="([^"]+)"/) || [])[1]);
    words[s][Number(n)] = { tag, start, punc: /punc="true"/.test(attrs), text: tag === 'w' ? unescape(text ?? '') : '' };
  }
}

// dialogue acts
const acts = [];
for (const s of speakers) {
  for (const m of read(join(dir, 'dialogueActs', `${meeting}.${s}.dialog-act.xml`)).matchAll(/<dact nite:id="([^"]+)"[^>]*>([\s\S]*?)<\/dact>/g)) {
    const [, id, body] = m;
    const type = (body.match(/da-types\.xml#id\((ami_da_\d+)\)/) || [])[1] ?? null;
    const span = body.match(/words\.xml#id\([^)]*?words(\d+)\)(?:\.\.id\([^)]*?words(\d+)\))?/);
    if (!span) continue;
    const a = Number(span[1]), b = Number(span[2] ?? span[1]);
    const ws = words[s].slice(a, b + 1).filter(Boolean);
    let text = '';
    for (const w of ws) { if (w.tag !== 'w' || !w.text) continue; text += (w.punc || !text ? '' : ' ') + w.text; }
    const start = ws.find((w) => Number.isFinite(w.start))?.start;
    if (!text.trim() || !Number.isFinite(start)) continue;
    acts.push({ id, speaker: s, type, start, text: text.trim() });
  }
}
acts.sort((x, y) => x.start - y.start);

// decisions: summary sentences in <decisions>, and the dialogue acts linked to each
const abs = read(join(dir, 'abstractive', `${meeting}.abssumm.xml`));
const decisionSentences = [...((abs.match(/<decisions[^>]*>([\s\S]*?)<\/decisions>/) || [])[1] ?? '').matchAll(/<sentence nite:id="([^"]+)">([\s\S]*?)<\/sentence>/g)].map((m) => ({ id: m[1], text: unescape(m[2]).replace(/\s+/g, ' ').trim() }));
const links = new Map();
const linkFile = join(dir, 'extractive', `${meeting}.summlink.xml`);
if (existsSync(linkFile)) {
  for (const m of read(linkFile).matchAll(/<summlink[^>]*>([\s\S]*?)<\/summlink>/g)) {
    const ex = (m[1].match(/role="extractive"\s+href="[^#]+#id\(([^)]+)\)"/) || [])[1];
    const ab = (m[1].match(/role="abstractive"\s+href="[^#]+#id\(([^)]+)\)"/) || [])[1];
    if (ex && ab) { if (!links.has(ab)) links.set(ab, new Set()); links.get(ab).add(ex); }
  }
}
const cited = new Set(decisionSentences.flatMap((d) => [...(links.get(d.id) ?? [])]));

// turns: consecutive kept acts by one speaker, no long pause between them, become one message
const gap = Number(o.gap);
const turns = [];
for (const a of acts) {
  if (DROP.has(a.type) && !cited.has(a.id)) continue;
  const last = turns[turns.length - 1];
  if (last && last.speaker === a.speaker && a.start - last.end <= gap) { last.text += ' ' + a.text; last.acts.push(a.id); last.end = a.start; }
  else turns.push({ speaker: a.speaker, start: a.start, end: a.start, text: a.text, acts: [a.id] });
}
turns.forEach((t, i) => { t.n = i + 1; });
const turnOfAct = new Map();
for (const t of turns) for (const id of t.acts) turnOfAct.set(id, t.n);
const decisions = decisionSentences.map((d) => ({ ...d, turns: [...new Set([...(links.get(d.id) ?? [])].map((id) => turnOfAct.get(id)).filter(Boolean))].sort((x, y) => x - y) }));

if (o.list) {
  console.log(`${meeting}: ${turns.length} turns, speakers ${speakers.join(' ')}, ${decisions.length} annotated decisions`);
  for (const d of decisions) console.log(`  turns ${d.turns.length ? `${d.turns[0]}..${d.turns[d.turns.length - 1]} (${d.turns.length})` : 'UNLINKED'}  ${d.text}`);
  process.exit(0);
}

const from = Number(o.from), to = Number(o.to);
if (!(from >= 1 && to >= from && to <= turns.length)) { console.error(`--from and --to must be turns within 1..${turns.length}`); process.exit(2); }
if (!o.goal) { console.error('--goal is required: the session goal the facilitator is given'); process.exit(2); }
const window = turns.filter((t) => t.n >= from && t.n <= to);
const t0 = window[0].start;
const messages = window.map((t, i) => ({ id: i + 1, t: Math.round((t.start - t0) * 10) / 10, sender: NAMES[t.speaker] ?? t.speaker, kind: 'human', text: t.text }));
const idOfTurn = new Map(window.map((t, i) => [t.n, i + 1]));
const inside = [], cut = [];
for (const d of decisions) {
  if (!d.turns.length) continue;
  const ids = d.turns.map((n) => idOfTurn.get(n)).filter(Boolean);
  if (ids.length === d.turns.length) inside.push({ d, ids });
  else if (ids.length) cut.push(d);
}
if (cut.length) { console.error(`the window cuts through ${cut.length} decision(s); widen it or move it:\n${cut.map((d) => `  turns ${d.turns[0]}..${d.turns[d.turns.length - 1]}  ${d.text}`).join('\n')}`); process.exit(1); }
const name = o.name ?? `ami-${meeting.toLowerCase()}-${from}-${to}`;
const labels = {
  set: o.set, source: 'real', goal: o.goal,
  origin: `AMI Meeting Corpus, meeting ${meeting}, turns ${from} to ${to} of ${turns.length}. CC BY 4.0, https://groups.inf.ed.ac.uk/ami/corpus/. Speakers renamed. Backchannels, stalls and fragments dropped; consecutive dialogue acts by one speaker merged into one message.`,
  labelled_by: 'AMI annotators: the decisions section of the abstractive summary, linked to dialogue acts by the extractive summary links. agreed_at is the last linked message, an approximation. The annotation lists summary-level decisions, so an entry that matches nothing here is not automatically wrong: read it.',
  decisions: inside.map(({ d, ids }, i) => ({ key: `d${i + 1}`, text: d.text, type: 'RECORD', messages: ids, agreed_at: ids[ids.length - 1], reversed_at: null })),
  not_decided: [],
};
writeFileSync(join(o.out, `${name}.jsonl`), messages.map((m) => JSON.stringify(m)).join('\n') + '\n');
writeFileSync(join(o.out, `${name}.labels.json`), JSON.stringify(labels, null, 2) + '\n');
console.log(`${name}: ${messages.length} messages over ${Math.round(messages[messages.length - 1].t / 60)} minutes, ${labels.decisions.length} labelled decisions -> ${o.out}/${name}.jsonl`);
