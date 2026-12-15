// Open questions (5.7 / 3.13): one evolving set, not a pile. The facilitator returns the complete
// current list each pass; the room matches each item to an existing question by word overlap so a
// rewording updates rather than duplicates, and anything no longer listed is resolved.
const STOP = new Set(['the', 'a', 'an', 'of', 'to', 'or', 'and', 'in', 'on', 'for', 'is', 'it', 'be', 'as', 'do', 'does', 'should', 'we', 'what', 'which', 'how', 'with', 'from', 'that', 'this', 'by', 'at', 'its', 'our', 'their', 'more', 'just', 'entirely', 'while', 'keep', 'keeps', 'being', 'take', 'use', 'same']);
export function words(t) {
  return new Set(String(t ?? '').toLowerCase().replace(/[^a-z0-9/._-]+/g, ' ').split(' ').filter((w) => w.length > 2 && !STOP.has(w)));
}
export function similarity(a, b) {
  const A = words(a), B = words(b);
  if (!A.size || !B.size) return 0;
  let inter = 0; for (const w of A) if (B.has(w)) inter++;
  return inter / Math.min(A.size, B.size);
}
export const SAME = 0.6;

// Collapse near-duplicates in a list, keeping the first (lowest id) of each cluster.
export function collapse(db) {
  const open = db.openQuestions();
  const kept = [];
  let resolved = 0;
  for (const q of open) {
    if (kept.some((k) => similarity(k.text, q.text) >= SAME)) { db.resolveQuestion(q.id); resolved++; } else kept.push(q);
  }
  return { kept: kept.length, resolved };
}

// Apply the facilitator's complete current list. Returns what changed.
export function replaceOpen(db, items, { max = 5, raisedBy = () => null } = {}) {
  collapse(db);
  const existing = db.openQuestions();
  const seen = new Set();
  const incoming = [];
  for (const it of items ?? []) {
    const text = String(it.text ?? '').trim();
    if (!text || incoming.some((x) => similarity(x.text, text) >= SAME)) continue;
    incoming.push({ text, raisedSeq: it.raised_seq ?? null });
    if (incoming.length >= max) break;
  }
  let added = 0, updated = 0, resolved = 0;
  for (const inc of incoming) {
    let best = null, bestS = 0;
    for (const e of existing) { if (seen.has(e.id)) continue; const s = similarity(e.text, inc.text); if (s > bestS) { bestS = s; best = e; } }
    if (best && bestS >= SAME) { seen.add(best.id); if (best.text !== inc.text) { db.updateQuestion(best.id, inc.text); updated++; } }
    else { const id = db.addQuestion({ text: inc.text, raisedBy: raisedBy(inc.raisedSeq), raisedSeq: inc.raisedSeq }); seen.add(id); added++; }
  }
  for (const e of existing) if (!seen.has(e.id)) { db.resolveQuestion(e.id); resolved++; }
  return { added, updated, resolved };
}
