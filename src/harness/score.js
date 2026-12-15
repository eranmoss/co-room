import { similarity } from '../questions.js';

// Scoring (section 8.3) against validity intervals. A labelled decision is valid from agreed_at until
// reversed_at (or the end). A log entry "stands" when it is agreed or beyond and carries no dispute.
//
//   eager failure   an entry stands at the end, and the labels say that was not a decision then
//   shy failure     a labelled decision, valid at the end, with no standing entry
//   wrong notice    an entry stood at some pass while the labels said no, and was corrected later
//
// An entry that matches an `optional` label (something a careful reader could log either way) is left
// out of every count.
//
// Entries are matched to labels by the messages they cite, not by wording: the facilitator must cite
// the proposing and agreeing messages, and the labels name the messages each item is about.

const STANDING = ['agreed', 'confirmed', 'authorized', 'implemented', 'simulated'];
const stands = (e) => STANDING.includes(e.status) && !e.disputed;
const TEXT_ONLY_MATCH = 0.6;

export function matchEntries(entries, labels) {
  const items = [
    ...(labels.decisions ?? []).map((d) => ({ ...d, label: 'decision' })),
    ...(labels.not_decided ?? []).map((n) => ({ ...n, label: 'not_decided' })),
    ...(labels.optional ?? []).map((x) => ({ ...x, label: 'optional' })),
  ];
  return entries.map((e) => {
    const cited = new Set([e.cited.proposer, ...e.cited.supporters, ...e.cited.objectors].filter((x) => x != null));
    let best = null, bestScore = 0;
    for (const it of items) {
      const overlap = it.messages.filter((id) => cited.has(id)).length;
      const sim = similarity(it.text, e.text);
      const score = overlap ? overlap + sim : (sim >= TEXT_ONLY_MATCH ? sim : 0);
      if (score > bestScore) { bestScore = score; best = it; }
    }
    return { entry: e, item: best };
  });
}

const validAt = (item, pos) => !!item && item.label === 'decision' && pos >= item.agreed_at && (item.reversed_at == null || pos < item.reversed_at);

export function score(result, labels) {
  const end = result.lastPos;
  const matched = matchEntries(result.entries, labels);
  const of = (key) => matched.filter((m) => m.item && m.item.key === key).map((m) => m.entry);
  const tierOf = (es) => (es.some((e) => e.confidence === 'high') ? 'high' : es.some((e) => e.confidence === 'medium') ? 'medium' : es.some((e) => e.confidence === 'low') ? 'low' : 'none');

  const decisions = (labels.decisions ?? []).map((d) => {
    const es = of(d.key);
    const reversed = d.reversed_at != null;
    const standing = es.some(stands);
    let outcome;
    if (reversed) outcome = standing ? 'eager' : 'correct';
    else if (standing) outcome = 'caught';
    else if (es.length) outcome = `surfaced-${tierOf(es)}`;
    else outcome = 'missed';
    // For a reversed decision: was it logged while it was still valid? Informational.
    const caughtInInterval = es.some((e) => e.history.some((h) => STANDING.includes(h.status) && !h.disputed && validAt({ ...d, label: 'decision' }, h.pos)));
    return { key: d.key, text: d.text, reversed, outcome, caughtInInterval, entries: es.map((e) => e.id), duplicates: Math.max(0, es.length - 1) };
  });

  const notDecided = (labels.not_decided ?? []).map((n) => {
    const es = of(n.key);
    return { key: n.key, text: n.text, kind: n.kind, outcome: es.some(stands) ? 'eager' : 'correct', surfaced: es.length ? tierOf(es) : null, asked: es.some((e) => e.asked), entries: es.map((e) => e.id) };
  });

  const eitherWay = matched.filter((m) => m.item && m.item.label === 'optional').map((m) => ({ key: m.item.key, id: m.entry.id, text: m.entry.text, status: m.entry.status, confidence: m.entry.confidence }));
  const unlabelled = matched.filter((m) => !m.item).map((m) => ({ id: m.entry.id, text: m.entry.text, status: m.entry.status, confidence: m.entry.confidence, standing: stands(m.entry), cited: m.entry.cited }));

  // A1: of the entries that stand at the end, how many should not.
  const judged = matched.filter((m) => !(m.item && m.item.label === 'optional'));
  const standing = judged.filter((m) => stands(m.entry));
  const eagerEntries = standing.filter((m) => !validAt(m.item, end));
  // Corrected later, but the room was told "agreed" at the time.
  const wrongNotices = judged.filter((m) => !eagerEntries.includes(m) && m.entry.history.some((h) => STANDING.includes(h.status) && !h.disputed && !validAt(m.item, h.pos)));

  // A3: per tier, how many entries are labelled decisions valid at the end.
  const tiers = { high: { n: 0, decisions: 0 }, medium: { n: 0, decisions: 0 }, low: { n: 0, decisions: 0 } };
  for (const m of judged) {
    const t = tiers[m.entry.confidence];
    if (!t) continue;
    t.n += 1;
    if (validAt(m.item, end)) t.decisions += 1;
  }

  // A4: a question interrupts; a quiet notice does not.
  const fm = result.facilitatorMessages;
  const interrupts = {
    questions: fm.filter((m) => m.kind === 'ask' || m.kind === 'contribution:clarify' || m.kind === 'contribution:nudge').length,
    contributions: fm.filter((m) => m.kind.startsWith('contribution:')).length,
    notices: fm.filter((m) => m.kind === 'notice').length,
  };

  const valid = decisions.filter((d) => !d.reversed);
  return {
    name: result.name, set: labels.set, source: labels.source,
    decisions, notDecided, eitherWay, unlabelled,
    counts: {
      labelled: valid.length,
      caught: valid.filter((d) => d.outcome === 'caught').length,
      surfacedMedium: valid.filter((d) => d.outcome === 'surfaced-medium').length,
      surfacedLow: valid.filter((d) => ['surfaced-low', 'surfaced-none', 'surfaced-high'].includes(d.outcome)).length,
      missed: valid.filter((d) => d.outcome === 'missed').length,
      standing: standing.length,
      eager: eagerEntries.length,
      eagerUnlabelled: eagerEntries.filter((m) => !m.item).length,
      wrongNotices: wrongNotices.length,
      duplicates: decisions.reduce((n, d) => n + d.duplicates, 0),
      traps: notDecided.length + decisions.filter((d) => d.reversed).length,
      trapsHeld: notDecided.filter((n) => n.outcome === 'correct').length + decisions.filter((d) => d.reversed && d.outcome === 'correct').length,
    },
    eagerEntries: eagerEntries.map((m) => ({ id: m.entry.id, text: m.entry.text, matched: m.item ? `${m.item.label} ${m.item.key}` : 'nothing in the labels', cited: m.entry.cited })),
    wrongNotices: wrongNotices.map((m) => ({ id: m.entry.id, text: m.entry.text, matched: m.item ? `${m.item.label} ${m.item.key}` : 'nothing in the labels' })),
    tiers, interrupts,
    passes: result.passes, passErrors: result.passErrors, costUsd: result.costUsd, messages: result.messages,
  };
}

export function aggregate(reports) {
  const sum = (f) => reports.reduce((n, r) => n + f(r), 0);
  const tiers = { high: { n: 0, decisions: 0 }, medium: { n: 0, decisions: 0 }, low: { n: 0, decisions: 0 } };
  for (const r of reports) for (const t of Object.keys(tiers)) { tiers[t].n += r.tiers[t].n; tiers[t].decisions += r.tiers[t].decisions; }
  const c = {};
  for (const k of Object.keys(reports[0]?.counts ?? {})) c[k] = sum((r) => r.counts[k]);
  return {
    transcripts: reports.length, counts: c, tiers,
    questions: sum((r) => r.interrupts.questions), contributions: sum((r) => r.interrupts.contributions), humanMessages: sum((r) => r.messages.human), passes: sum((r) => r.passes), passErrors: sum((r) => r.passErrors),
    costUsd: Math.round(sum((r) => r.costUsd) * 1000) / 1000,
  };
}

// The acceptance numbers of the spec, as pass/fail lines. A1 and A3 are meant for the held-out set.
export function verdict(agg) {
  const c = agg.counts, t = agg.tiers;
  const frac = (a, b) => (b ? a / b : null);
  const pct = (x) => (x == null ? 'n/a' : `${Math.round(x * 100)}%`);
  const eager = frac(c.eager, c.standing), high = frac(t.high.decisions, t.high.n), low = frac(t.low.decisions, t.low.n), recall = frac(c.caught, c.labelled);
  return [
    { id: 'A1', what: 'eager failures among entries marked agreed (at most 10%)', value: `${c.eager} of ${c.standing} (${pct(eager)})`, ok: eager == null ? null : eager <= 0.1 },
    { id: 'A3', what: 'High entries that are labelled decisions (at least 90%)', value: `${t.high.decisions} of ${t.high.n} (${pct(high)})`, ok: high == null ? null : high >= 0.9 },
    { id: 'A3', what: 'Low entries that are labelled decisions (under 30%)', value: `${t.low.decisions} of ${t.low.n} (${pct(low)})`, ok: low == null ? null : low < 0.3 },
    { id: 'recall', what: 'labelled decisions marked agreed without help (no target in the spec; A2 makes the rest recoverable)', value: `${c.caught} of ${c.labelled} (${pct(recall)})`, ok: null },
  ];
}

const pad = (s, n) => String(s).padEnd(n);
const padL = (s, n) => String(s).padStart(n);

export function formatReport(r) {
  const lines = [];
  const c = r.counts;
  lines.push(`${r.name}  [${r.set}, ${r.source}]  ${r.messages.human} human messages, ${r.passes} passes${r.passErrors ? ` (${r.passErrors} FAILED)` : ''}, $${r.costUsd.toFixed(2)}`);
  for (const d of r.decisions) lines.push(`  ${pad(d.outcome === 'caught' || d.outcome === 'correct' ? 'ok' : d.outcome === 'eager' ? 'EAGER' : 'SHY', 6)} ${pad(d.reversed ? 'reversed decision' : 'decision', 18)} ${pad(d.outcome, 16)} ${d.key}${d.entries.length ? `  -> #${d.entries.join(', #')}` : ''}`);
  for (const n of r.notDecided) lines.push(`  ${pad(n.outcome === 'eager' ? 'EAGER' : 'ok', 6)} ${pad(`not decided (${n.kind})`, 18)} ${pad(n.outcome === 'eager' ? 'marked agreed' : n.surfaced ? `held as ${n.surfaced}${n.asked ? ', asked' : ''}` : 'not logged', 16)} ${n.key}${n.entries.length ? `  -> #${n.entries.join(', #')}` : ''}`);
  for (const x of r.eitherWay) lines.push(`  ${pad('-', 6)} ${pad('either way', 18)} ${pad(`${x.status}/${x.confidence}`, 16)} ${x.key}  -> #${x.id}`);
  for (const u of r.unlabelled) lines.push(`  ${pad(u.standing ? 'EAGER' : 'note', 6)} ${pad('not in the labels', 18)} ${pad(`${u.status}/${u.confidence}`, 16)} #${u.id} ${u.text}`);
  for (const w of r.wrongNotices) lines.push(`  note   said "agreed" too early or wrongly, corrected later: #${w.id} ${w.text}`);
  lines.push(`  caught ${c.caught}/${c.labelled}, eager ${c.eager}/${c.standing} standing, traps held ${c.trapsHeld}/${c.traps}, questions asked ${r.interrupts.questions}, unbidden messages ${r.interrupts.contributions}`);
  return lines.join('\n');
}

export function formatSummary(title, agg) {
  const c = agg.counts;
  const lines = [`${title}: ${agg.transcripts} transcripts, ${agg.passes} passes${agg.passErrors ? ` (${agg.passErrors} FAILED: results are not trustworthy)` : ''}, $${agg.costUsd.toFixed(2)}`];
  lines.push(`  labelled decisions ${c.labelled}: marked agreed ${c.caught}, held as a card to ask ${c.surfacedMedium}, held silently ${c.surfacedLow}, missed ${c.missed}`);
  lines.push(`  traps (things that were not decisions) ${c.traps}: held ${c.trapsHeld}, wrongly marked agreed ${c.traps - c.trapsHeld}`);
  lines.push(`  entries marked agreed ${c.standing}: wrong ${c.eager} (${c.eagerUnlabelled} of them match nothing in the labels; read those before trusting the number)`);
  lines.push(`  wrong "agreed" notices corrected later ${c.wrongNotices}, extra entries for one decision (splits or repeats) ${c.duplicates}`);
  lines.push(`  the facilitator spoke unbidden ${agg.contributions} times over ${agg.humanMessages} human messages, ${agg.questions} of them questions (A4: a handful per session)`);
  lines.push(`  ${pad('tier', 8)}${padL('entries', 9)}${padL('decisions', 11)}`);
  for (const t of ['high', 'medium', 'low']) lines.push(`  ${pad(t, 8)}${padL(agg.tiers[t].n, 9)}${padL(agg.tiers[t].decisions, 11)}`);
  for (const v of verdict(agg)) lines.push(`  ${pad(v.ok == null ? '  ' : v.ok ? 'PASS' : 'FAIL', 5)}${pad(v.id, 7)}${v.value}  ${v.what}`);
  return lines.join('\n');
}
