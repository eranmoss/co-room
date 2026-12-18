// The decision log (section 5). Status machine, evidence validation and tier (3.7), human acts.
// Confidence is a property of agreement detection and is computed here from validated evidence,
// never taken from the model.

export const TRANSITIONS = {
  proposed: ['agreed', 'rejected', 'parked'],
  agreed: ['confirmed', 'rejected', 'parked'],
  confirmed: ['authorized', 'reopened'],
  authorized: ['reopened', 'implemented', 'simulated', 'confirmed'],
  reopened: ['agreed', 'rejected', 'parked'],
  parked: ['proposed'],
};

export function canMove(from, to) {
  return (TRANSITIONS[from] ?? []).includes(to);
}

const norm = (s) => String(s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();

// 3.7: every cited seq must exist, be a human message in AI context, not the proposer for supporters,
// distinct senders, and the quoted span must be a substring of that message. Returns the validated
// evidence and the computed tier.
export function validateEvidence(db, cand, { maxSeq }) {
  const problems = [];
  const msgAt = (seq) => {
    const m = Number.isInteger(seq) && seq > 0 && seq <= maxSeq ? db.message(seq) : null;
    if (!m) { problems.push(`seq ${seq} does not exist in the evaluated range`); return null; }
    if (m.kind !== 'human') { problems.push(`seq ${seq} is not a human message`); return null; }
    if (m.excluded) { problems.push(`seq ${seq} is excluded from AI context`); return null; }
    return m;
  };
  const proposer = msgAt(cand.proposer_seq);
  const supporters = [];
  const seen = new Set(proposer ? [proposer.participantId] : []);
  for (const s of cand.supporters ?? []) {
    const m = msgAt(s.seq);
    if (!m) continue;
    if (seen.has(m.participantId)) { problems.push(`supporter seq ${s.seq} is the proposer or a repeat sender`); continue; }
    if (!norm(m.text).includes(norm(s.quote)) || !norm(s.quote)) { problems.push(`quote for seq ${s.seq} is not in the message`); continue; }
    seen.add(m.participantId);
    supporters.push({ seq: s.seq, participantId: m.participantId, quote: s.quote });
  }
  const objectors = [];
  for (const seq of cand.objectors ?? []) {
    const m = msgAt(seq);
    if (m) objectors.push({ seq, participantId: m.participantId });
  }
  const evidence = { proposerSeq: proposer ? cand.proposer_seq : null, supporters, objectors, reversed: !!cand.reversed, modelConfidence: cand.model_confidence ?? null, problems };
  const acceptance = (Array.isArray(cand.acceptance) ? cand.acceptance : []).map((x) => String(x ?? '').trim().slice(0, 200)).filter(Boolean).slice(0, 4);
  if (acceptance.length) evidence.acceptance = acceptance;
  let tier;
  if (!proposer) tier = 'none';
  else if (objectors.length || cand.reversed) tier = 'none';
  else if (supporters.length === 0) tier = 'low';
  else if (problems.length) tier = 'medium';
  else tier = cand.model_confidence === 'high' ? 'high' : 'medium';
  return { evidence, tier, proposerId: proposer ? proposer.participantId : null };
}

export function tierToStatus(tier) {
  return tier === 'high' ? 'agreed' : 'proposed';
}

export function recordNew(db, { text, type, evidence, tier, proposerId }) {
  const status = tierToStatus(tier);
  const id = db.insertDecision({ text, type, confidence: tier, evidence, proposerId, status });
  db.addEvent({ decisionId: id, version: 1, event: 'detected', to: status, who: 'facilitator', note: `confidence ${tier}` });
  return db.decision(id);
}

// 3.10: a pass may update an entry it already knows. Text changes bump the version and drop status
// back to agreed at most (5.8); more evidence may lift proposed -> agreed; a reversal on anything at
// agreed or beyond only flags a dispute, it never changes status by itself.
export function applyUpdate(db, d, { text, type, evidence, tier }) {
  const textChanged = text && norm(text) !== norm(d.text);
  let version = d.version;
  let status = d.status;
  let note = null;
  if (textChanged) {
    version += 1;
    if (['confirmed', 'authorized'].includes(status)) { status = 'agreed'; note = 'text changed; confirmation discarded'; }
  }
  const disputed = (evidence.reversed || evidence.objectors.length) && !['proposed'].includes(status);
  if (status === 'proposed' && tier === 'high') status = 'agreed';
  const next = { ...d, version, text: textChanged ? text : d.text, type: type ?? d.type, confidence: tier, evidence: { ...(d.evidence?.acceptance ? { acceptance: d.evidence.acceptance } : {}), ...evidence, disputed: disputed || false }, status };
  db.updateDecision(next);
  db.addEvent({ decisionId: d.id, version, event: textChanged ? 'edited' : 'updated', from: d.status, to: status, who: 'facilitator', note: note ?? (disputed ? 'dispute: reversal or objection detected' : `confidence ${tier}`) });
  return db.decision(d.id);
}

// 5.3 / 5.5 / 5.7: human acts. Policy `any`: any human other than the proposer confirms. `named` and
// `all` confirm the same way for now (`all` is still to be decided); authorization is a separate act by the
// authority and arrives with the work queue.
export function act(db, participant, id, action, note = '') {
  const d = db.decision(id);
  if (!d) throw new Error(`unknown decision #${id}`);
  if (participant.kind !== 'human') throw new Error('agents have a voice but not a vote');
  const move = (to, event) => {
    if (!canMove(d.status, to)) throw new Error(`#${id} is ${d.status}; cannot ${action}`);
    db.updateDecision({ ...d, status: to });
    db.addEvent({ decisionId: id, version: d.version, event, from: d.status, to, who: participant.id, note });
  };
  switch (action) {
    case 'confirm': {
      const humans = db.listParticipants().filter((p) => p.kind === 'human').length;
      if (d.proposerId === participant.id && humans > 1) throw new Error('the proposer cannot confirm their own proposal');
      if (d.proposerId === participant.id) note = note || 'solo session: confirmed by the proposer, the only person in the room';
      if (d.objectionBy && d.objectionBy !== participant.id) throw new Error(`an objection from ${db.participant(d.objectionBy)?.name ?? d.objectionBy} stands; withdraw it, park or reject`);
      // A reopened decision is confirmed again the same way: back through agreed, then confirmed.
      if (d.status === 'reopened') { db.updateDecision({ ...d, status: 'agreed' }); db.addEvent({ decisionId: id, version: d.version, event: 'agreed again', from: 'reopened', to: 'agreed', who: participant.id }); d.status = 'agreed'; }
      if (d.status === 'proposed') { db.updateDecision({ ...d, status: 'agreed' }); db.addEvent({ decisionId: id, version: d.version, event: 'promoted', from: 'proposed', to: 'agreed', who: participant.id }); d.status = 'agreed'; }
      move('confirmed', 'confirmed');
      break;
    }
    case 'object': {
      const withdrawing = d.objectionBy === participant.id;
      db.updateDecision({ ...d, objectionBy: withdrawing ? null : participant.id });
      db.addEvent({ decisionId: id, version: d.version, event: withdrawing ? 'objection withdrawn' : 'objection', who: participant.id, note });
      break;
    }
    case 'park': {
      move('parked', 'parked');
      db.addQuestion({ text: d.text, raisedBy: participant.id, decisionId: id });
      break;
    }
    case 'authorize': {
      if (d.type !== 'BUILD') throw new Error(`#${id} is a RECORD decision; only BUILD decisions are implemented (say "build it #${id}" to change it)`);
      const s = db.getSession();
      const authority = s.authorityId || db.listParticipants().find((p) => p.isHost)?.id;
      if (participant.id !== authority) throw new Error(`only ${db.participant(authority)?.name ?? 'the authority'} can authorize work under this policy`);
      if (d.objectionBy) throw new Error(`an objection from ${db.participant(d.objectionBy)?.name ?? 'someone'} stands`);
      move('authorized', 'authorized');
      break;
    }
    case 'build': {
      if (d.type === 'BUILD') throw new Error(`#${id} is already BUILD`);
      db.updateDecision({ ...d, type: 'BUILD', version: d.version + 1, status: ['confirmed', 'authorized'].includes(d.status) ? 'agreed' : d.status });
      db.addEvent({ decisionId: id, version: d.version + 1, event: 'changed to BUILD', from: d.status, to: ['confirmed', 'authorized'].includes(d.status) ? 'agreed' : d.status, who: participant.id, note: 'type changed; confirmation discarded' });
      break;
    }
    case 'reject': move('rejected', 'rejected'); break;
    case 'reopen': move('reopened', 'reopened'); break;
    case 'unpark': move('proposed', 'unparked'); break;
    default: throw new Error(`unknown action ${action}`);
  }
  return db.decision(id);
}

// The discussion state shown under the goal: the facilitator's read, advanced by the log itself.
export function discussionPhase(db) {
  const now = db.listBoard().find((c) => c.key === 'now');
  let phase = (now && now.sections && now.sections.phase) || 'exploring';
  const ds = db.listDecisions();
  const order = ['exploring', 'comparing', 'clarifying', 'proposed', 'confirmed'];
  const at = (p) => order.indexOf(p);
  if (ds.some((d) => ['agreed', 'proposed', 'reopened'].includes(d.status)) && at(phase) < at('proposed')) phase = 'proposed';
  if (ds.some((d) => ['confirmed', 'authorized', 'implemented', 'simulated'].includes(d.status)) && !ds.some((d) => ['agreed', 'proposed', 'reopened'].includes(d.status))) phase = 'confirmed';
  return phase;
}

// A finished result kept from an earlier build of exactly this version, to show if a live build fails.
export function preparedFor(db, d) { const p = (db.getMeta('prepared') || {})[d.id]; return p && p.version === d.version ? p : null; }

export function publicDecision(db, d) {
  const name = (pid) => db.participant(pid)?.name ?? pid;
  return {
    ...d,
    authorityId: db.getSession()?.authorityId || db.listParticipants().find((p) => p.isHost)?.id || null,
    proposerName: d.proposerId ? name(d.proposerId) : null,
    supporters: (d.evidence.supporters ?? []).map((s) => ({ ...s, name: name(s.participantId) })),
    objectionByName: d.objectionBy ? name(d.objectionBy) : null,
    prepared: !!preparedFor(db, d),
    // What people actually said: the proposal and each agreement, clipped, with the message to jump to.
    quotes: [d.evidence.proposerSeq ? { seq: d.evidence.proposerSeq } : null, ...(d.evidence.supporters ?? [])].filter((x) => x && x.seq).slice(0, 4).map((x) => { const m = db.message(x.seq); return m ? { seq: m.seq, name: name(m.participantId), text: m.text.length > 160 ? `${m.text.slice(0, 157)}...` : m.text } : null; }).filter(Boolean),
  };
}
