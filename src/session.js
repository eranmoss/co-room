import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join as pathJoin, basename } from 'node:path';
import { execFileSync } from 'node:child_process';
import { openDb } from './db.js';
import { parseOverride } from './overrides.js';
import { createRequire } from 'node:module';
const requireCjs = createRequire(import.meta.url);

export const POLICIES = ['any', 'all', 'named'];
const MAX_MESSAGE = 4000;
const token = (n = 18) => randomBytes(n).toString('base64url');
const pid = (prefix) => `${prefix}_${randomBytes(6).toString('base64url')}`;

// Section 1: a session is opened on a goal, a repository and a decision policy. The repo may
// declare .coroom.json with { preview: { command, url }, brief: "path" }.
export function createSession({ dbPath, goal = '', repo, policy = 'any', style = 'active' }) {
  if (!['active', 'quiet'].includes(style)) throw new Error('style must be active or quiet');
  if (!POLICIES.includes(policy)) throw new Error(`policy must be one of ${POLICIES.join(', ')}`);
  const repoPath = inspectRepo(repo);
  const db = openDb(dbPath);
  if (db.getSession()) throw new Error(`a session already exists in ${dbPath}; one session per database`);
  const repoConfig = readRepoConfig(repoPath);
  const s = { goal: String(goal ?? '').trim().slice(0, 300), repo: repoPath, policy, repoConfig, joinToken: token(), hostToken: token() };
  db.transaction(() => {
    db.createSession(s);
    db.setMeta('style', style);
    // 3.1: exactly one facilitator, present from the start, structural kind = agent. It says nothing until step 2.
    db.insertParticipant({ id: 'facilitator', name: 'facilitator', kind: 'agent', role: 'facilitator' });
    db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: `Session opened on ${basename(repoPath)}. ${s.goal ? `Goal: ${s.goal}.` : 'No goal yet; the facilitator will ask.'} Policy: ${policy}.`, system: true });
  });
  return { db, session: db.getSession() };
}

function inspectRepo(repo) {
  if (!repo) throw new Error('repo is required (a local path to a git repository)');
  const p = resolve(repo);
  if (!existsSync(p) || !statSync(p).isDirectory()) throw new Error(`repo path does not exist: ${p}`);
  try {
    execFileSync('git', ['-C', p, 'rev-parse', '--show-toplevel'], { stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    throw new Error(`not a git repository: ${p}`);
  }
  return p;
}

function readRepoConfig(repoPath) {
  const f = pathJoin(repoPath, '.coroom.json');
  if (!existsSync(f)) return {};
  const cfg = JSON.parse(readFileSync(f, 'utf8'));
  const out = {};
  if (cfg.preview && typeof cfg.preview === 'object') out.preview = { command: String(cfg.preview.command ?? ''), url: String(cfg.preview.url ?? '') };
  if (cfg.brief) out.brief = String(cfg.brief);
  // Shell commands the executor runs in the worktree: setup before the agent starts (install dependencies),
  // check after it finishes (a fast test run). A change is only reported as built when the check passes.
  if (cfg.setup) out.setup = String(cfg.setup);
  if (cfg.check) out.check = String(cfg.check);
  return out;
}

export function openSession(dbPath) {
  const db = openDb(dbPath);
  const session = db.getSession();
  if (!session) throw new Error(`no session in ${dbPath}; run start first`);
  return { db, session };
}

// 1.2 / 2.1 / 2.2: the host joins with the host link, no approval. Everyone else asks to enter
// (requestEntry) and the host lets them in (decideEntry); join() is then called with an approval.
export function join(db, { joinToken, hostToken, name, approvedEntrant = null }) {
  const s = db.getSession();
  if (s.closedAt) throw new Error('session is closed');
  const isHost = !!hostToken && hostToken === s.hostToken;
  if (!isHost && !approvedEntrant) throw new Error(joinToken === s.joinToken ? 'entry needs the host\'s approval; ask to enter first' : 'invalid join link');
  const n = String(name ?? '').trim().slice(0, 40);
  if (!n) throw new Error('display name is required');
  // The host link is the host's credential: opening it from any browser reconnects the existing host.
  const existingHost = isHost ? db.listParticipants().find((p) => p.isHost) : null;
  if (existingHost) { db.touch(existingHost.id); return existingHost; }
  assertNameFree(db, n, approvedEntrant ? approvedEntrant.id : null);
  const p = { id: pid('h'), name: n, kind: 'human', token: token(24), isHost };
  db.transaction(() => {
    db.insertParticipant(p);
    if (isHost && s.policy !== 'named' && !s.authorityId) db.setAuthority(p.id);
    db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: `${n} joined${isHost ? ' as host' : ''}.`, system: true });
  });
  return db.participant(p.id);
}

// 2.2: reconnecting with the token restores the same participant, never a second one.
export function reconnect(db, participantToken) {
  const p = participantToken ? db.participantByToken(participantToken) : null;
  if (!p) throw new Error('unknown participant token');
  db.touch(p.id);
  return p;
}

// 2.3 / 5.5 / 5.6: every message carries sender id and kind; override phrases are handled here,
// before anything else sees the text. Excluded messages are stored and delivered, flagged.
export function postMessage(db, participant, text, { spoken = false, lang = null } = {}) {
  const s = db.getSession();
  if (s.closedAt) throw new Error('session is closed');
  const t = String(text ?? '').trim();
  if (!t) throw new Error('empty message');
  if (t.length > MAX_MESSAGE) throw new Error(`message too long (max ${MAX_MESSAGE})`);
  const ov = participant.kind === 'human' ? parseOverride(t) : null;
  let excludedMode = db.getMeta('excluded') === true;
  let effect = null;
  if (ov && ov.op === 'exclude') { excludedMode = true; db.setMeta('excluded', true); effect = 'exclude'; }
  if (ov && ov.op === 'include') { db.setMeta('excluded', false); effect = 'include'; excludedMode = false; }
  const seq = db.insertMessage({ participantId: participant.id, kind: participant.kind, text: t, excluded: excludedMode && effect !== 'include', ref: spoken ? { spoken: true, lang: lang || null } : null });
  db.touch(participant.id);
  const message = db.message(seq);
  return { message, override: ov && ov.op !== 'exclude' && ov.op !== 'include' ? ov : null, effect };
}

// 1.1: the goal can be stated in the room. Unset: any human may set it. Set: only the host changes it.
export function setGoal(db, participant, goal, { via = 'page' } = {}) {
  const g = String(goal ?? '').trim().slice(0, 300);
  if (!g) throw new Error('goal cannot be empty');
  const s = db.getSession();
  if (s.closedAt) throw new Error('session is closed');
  if (s.goal && !participant.isHost) throw new Error('only the host can change a goal that is already set');
  if (g === s.goal) return { changed: false, goal: g };
  db.setGoal(g);
  db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: `${s.goal ? 'Goal updated' : 'Goal set'} (${via}, ${participant.name}): ${g}`, system: true });
  return { changed: true, goal: g };
}

// Personal invitation: the host names an email and gets a link for that person.
export function createInvite(db, host, email) {
  if (!host.isHost) throw new Error('only the host can invite');
  const e = String(email ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new Error('a valid email is required');
  const open = db.listEntrants().find((x) => x.kind === 'invite' && x.email === e && x.status === 'invited');
  if (open) return { id: open.id, email: e, token: open.token, existing: true };
  const t = token(18);
  const id = db.insertEntrant({ kind: 'invite', email: e, token: t, status: 'invited', createdBy: host.id });
  return { id, email: e, token: t, existing: false };
}

// A participant's own single-use link for bringing their agent. Entry still goes through the host.
export function createAgentInvite(db, participant) {
  if (participant.kind !== 'human') throw new Error('people bring agents');
  const s = db.getSession();
  if (s.closedAt) throw new Error('session is closed');
  const open = db.listEntrants().find((x) => x.kind === 'invite' && x.status === 'invited' && x.created_by === participant.id && x.email === null);
  if (open) return { token: open.token, existing: true };
  const t = token(18);
  db.insertEntrant({ kind: 'invite', email: null, token: t, status: 'invited', createdBy: participant.id });
  return { token: t, existing: false };
}

// Anyone with a link asks to enter with a name. They wait until the host decides.
export function requestEntry(db, { joinToken, inviteToken, name, agent = null }) {
  const s = db.getSession();
  if (s.closedAt) throw new Error('session is closed');
  const n = String(name ?? '').trim().slice(0, 40);
  if (!n) throw new Error('display name is required');
  assertNameFree(db, n);
  let invite = null;
  if (inviteToken) {
    invite = db.entrantByToken(inviteToken);
    if (!invite || invite.kind !== 'invite') throw new Error('invalid invitation link');
    if (invite.status === 'approved') throw new Error('this invitation was already used');
  } else if (joinToken !== s.joinToken) {
    throw new Error('invalid join link');
  }
  let agentInfo = null;
  if (agent) {
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,29}$/.test(n)) throw new Error('agent name: letters, digits, - or _, up to 30 characters, no spaces');
    agentInfo = { role: String(agent.role ?? '').trim().slice(0, 600) || 'a remote agent', repo: String(agent.repo ?? '').trim().slice(0, 200), owner: String(agent.owner ?? '').trim().slice(0, 80), context: agent.context === 'full' ? 'full' : 'recent', provider: agent.provider === 'codex' ? 'codex' : 'claude' };
  }
  const waitToken = token(18);
  const id = db.insertEntrant({ kind: 'request', email: invite?.email ?? null, name: n, token: token(12), waitToken, status: 'waiting', inviteId: invite?.id ?? null, agent: agentInfo });
  db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: agentInfo ? `Agent @${n} (${agentInfo.owner ? agentInfo.owner + '\'s ' : ''}${agentInfo.provider === 'codex' ? 'Codex' : 'Claude Code'} on ${agentInfo.repo || 'a remote machine'}) is asking to enter: ${agentInfo.role}` : `${n}${invite ? ` (${invite.email})` : ''} is waiting to enter.`, system: true, ref: { entrant: id } });
  return { id, waitToken, name: n, email: invite?.email ?? null, agent: agentInfo };
}

// 2.1 needs people to be tellable apart, for the humans and for the facilitator's attributions.
function assertNameFree(db, n, exceptEntrantId = null) {
  const taken = db.listParticipants().some((p) => p.name.toLowerCase() === n.toLowerCase()) || db.listEntrants().some((e) => e.kind === 'request' && e.status === 'waiting' && e.id !== exceptEntrantId && (e.name || '').toLowerCase() === n.toLowerCase());
  if (taken) throw new Error(`"${n}" is already in the room; add something that tells you apart, like a surname or a team`);
}

export function pendingEntrants(db) {
  return db.listEntrants().filter((e) => e.kind === 'request' && e.status === 'waiting').map((e) => ({ id: e.id, name: e.name, email: e.email, since: e.created_at, agent: e.agent_json ? JSON.parse(e.agent_json) : null }));
}

export function invites(db) {
  return db.listEntrants().filter((e) => e.kind === 'invite').map((e) => ({ id: e.id, email: e.email, status: e.status, token: e.token }));
}

// The host decides. Approve creates the participant and returns it (with its token for the waiter).
export function decideEntry(db, host, entrantId, allow) {
  if (!host.isHost) throw new Error('only the host approves entry');
  const e = db.entrant(Number(entrantId));
  if (!e || e.kind !== 'request') throw new Error('unknown request');
  if (e.status !== 'waiting') throw new Error(`already ${e.status}`);
  if (!allow) {
    db.decideEntrant(e.id, 'denied', null, host.id);
    db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: `${e.name} was not let in.`, system: true });
    return { status: 'denied' };
  }
  const info = e.agent_json ? JSON.parse(e.agent_json) : null;
  let p;
  if (info) {
    // A remote agent: someone's Claude Code on their machine. Kind agent, its own token, answers over its connection.
    assertNameFree(db, e.name, e.id);
    const id = pid('a');
    db.transaction(() => {
      db.insertParticipant({ id, name: e.name, kind: 'agent', token: token(24), role: 'remote' });
      db.insertAgent({ participantId: id, name: e.name, cwd: `remote:${info.repo || 'unknown'}`, role: info.role, context: info.context, invitedBy: host.id, remote: true, owner: info.owner || null, provider: info.provider || 'claude' });
      db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: `${host.name} let in agent @${e.name} (remote, ${info.owner || 'unknown owner'}, ${info.repo || 'unknown repo'}): ${info.role}`, system: true });
    });
    p = db.participant(id);
  } else {
    p = join(db, { name: e.name, approvedEntrant: e });
  }
  db.decideEntrant(e.id, 'approved', p.id, host.id);
  if (e.invite_id) db.decideEntrant(e.invite_id, 'approved', p.id, host.id);
  return { status: 'approved', participant: p };
}

// The waiter polls with its wait token.
export function entryStatus(db, waitToken) {
  const e = waitToken ? db.entrantByWait(waitToken) : null;
  if (!e) throw new Error('unknown request');
  if (e.status === 'approved') { const p = db.participant(e.participant_id); return { status: 'approved', token: p.token, participant: publicParticipant(p) }; }
  return { status: e.status };
}

// 4.1 / 4.6: a human invites an agent by name: Claude Code started in a folder (usually another repo)
// with a role. The name is what people type after @. Dismissing keeps its history, it just stops answering.
export function inviteAgent(db, participant, { name, cwd, role, context = 'recent', provider = 'claude' }) {
  if (participant.kind !== 'human') throw new Error('only people invite agents');
  if (!participant.isHost) throw new Error('an agent on the host\'s machine is the host\'s to invite; bring your own agent from your machine instead');
  const s = db.getSession();
  if (s.closedAt) throw new Error('session is closed');
  const n = String(name ?? '').trim().replace(/^@/, '');
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,29}$/.test(n)) throw new Error('agent name: letters, digits, - or _, up to 30 characters, no spaces');
  if (n.toLowerCase() === 'facilitator') throw new Error('that name is taken');
  assertNameFree(db, n);
  const dir = inspectRepo(cwd);
  const r = String(role ?? '').trim().slice(0, 600);
  if (!r) throw new Error('say what this agent is for (its role)');
  const id = pid('a');
  db.transaction(() => {
    db.insertParticipant({ id, name: n, kind: 'agent', role: 'invited' });
    const prov = provider === 'codex' ? 'codex' : 'claude';
    db.insertAgent({ participantId: id, name: n, cwd: dir, role: r, context: context === 'full' ? 'full' : 'recent', invitedBy: participant.id, provider: prov });
    db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: `${participant.name} invited agent @${n} (${prov === 'codex' ? 'Codex' : 'Claude Code'} in ${basename(dir)}): ${r}`, system: true });
  });
  return db.agent(id);
}

// The built-in reviewer: an agent in the session's own repo that reads and reports, never edits. The room
// adds it the first time someone assigns work to it, so a guest without an agent of their own has one.
export const REVIEWER_NAME = 'reviewer';
export const REVIEWER_ROLE = 'Reviews proposed changes to this repository before they are built: reads the code the change touches, names concrete risks and edge cases with file references, and suggests the tests that would prove the change works. Reads only; never edits.';
export function ensureReviewer(db, by) {
  const existing = db.listAgents().find((a) => a.name === REVIEWER_NAME && !a.dismissedAt);
  if (existing) return existing;
  const s = db.getSession();
  if (s.closedAt) throw new Error('session is closed');
  assertNameFree(db, REVIEWER_NAME);
  const id = pid('a');
  db.transaction(() => {
    db.insertParticipant({ id, name: REVIEWER_NAME, kind: 'agent', role: 'invited' });
    db.insertAgent({ participantId: id, name: REVIEWER_NAME, cwd: s.repo, role: REVIEWER_ROLE, context: 'recent', invitedBy: by?.id ?? null, provider: 'claude' });
    db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: `The room added its built-in reviewer, @${REVIEWER_NAME} (reads ${basename(s.repo)}, never edits).`, system: true });
  });
  return db.agent(id);
}

export function dismissAgent(db, participant, agentId) {
  if (participant.kind !== 'human') throw new Error('only people dismiss agents');
  const a = db.agent(agentId);
  if (!a) throw new Error('unknown agent');
  if (!db.dismissAgent(agentId)) throw new Error('already dismissed');
  db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: `${participant.name} dismissed agent @${a.name}.`, system: true });
  return db.agent(agentId);
}

// Files people drop into the room. Stored beside the session, never in the repo; listed to the
// facilitator with their paths unless shared while excluded from AI context.
export const MAX_FILE = 25 * 1024 * 1024;
export function filesDir(dbPath) { return dbPath.replace(/[.]db$/, '') + '-files'; }

export function addFile(db, participant, { dbPath, name, mime, data }) {
  const s = db.getSession();
  if (s.closedAt) throw new Error('session is closed');
  if (!data || !data.length) throw new Error('empty file');
  if (data.length > MAX_FILE) throw new Error(`file too large (max ${Math.round(MAX_FILE / 1024 / 1024)} MB)`);
  const safe = String(name ?? 'file').replace(/[^A-Za-z0-9._ -]+/g, '_').replace(/^[. ]+/, '').slice(0, 120) || 'file';
  const id = `f_${randomBytes(6).toString('base64url')}`;
  const dir = filesDir(dbPath);
  mkdirSync(dir, { recursive: true });
  const path = pathJoin(dir, `${id}-${safe}`);
  writeFileSync(path, data);
  const excluded = db.getMeta('excluded') === true;
  const kb = data.length < 1024 * 1024 ? `${Math.max(1, Math.round(data.length / 1024))} KB` : `${(data.length / 1024 / 1024).toFixed(1)} MB`;
  const seq = db.insertMessage({ participantId: participant.id, kind: participant.kind, text: `shared a file: ${safe} (${kb})`, excluded, ref: { file: id, name: safe, size: data.length, mime: String(mime || 'application/octet-stream') } });
  db.insertFile({ id, name: safe, size: data.length, mime: String(mime || 'application/octet-stream'), path, uploadedBy: participant.id, seq, excluded });
  // Agents read text only. A spreadsheet gets a CSV companion per sheet, listed beside it.
  const derived = deriveText({ name: safe, data, dir, id });
  for (const d of derived) db.insertFile({ id: d.id, name: d.name, size: d.size, mime: 'text/csv', path: d.path, uploadedBy: participant.id, seq, excluded, derivedFrom: id });
  if (derived.length) {
    const m = db.message(seq);
    db.setMessageRef(seq, { ...m.ref, derived: derived.map((d) => ({ file: d.id, name: d.name, size: d.size })) });
  }
  db.touch(participant.id);
  return { id, name: safe, size: data.length, seq, path, derived: derived.map((d) => d.name) };
}

function deriveText({ name, data, dir, id }) {
  const out = [];
  if (!/[.](xlsx|xlsm|xls|ods)$/i.test(name)) return out;
  let X;
  try { X = requireCjs('xlsx'); } catch { return out; }
  let wb;
  try { wb = X.read(data, { type: 'buffer', cellDates: true }); } catch { return out; }
  const base = name.replace(/[.][^.]+$/, '');
  wb.SheetNames.slice(0, 20).forEach((sheet, i) => {
    let csv;
    try { csv = X.utils.sheet_to_csv(wb.Sheets[sheet], { blankrows: false }); } catch { return; }
    if (!csv.trim()) return;
    if (csv.length > 5 * 1024 * 1024) csv = csv.slice(0, 5 * 1024 * 1024) + '\n# truncated at 5 MB\n';
    const safeSheet = String(sheet).replace(/[^A-Za-z0-9._ -]+/g, '_').slice(0, 40) || `sheet${i + 1}`;
    const dName = `${base}.${safeSheet}.csv`;
    const dId = `${id}_${i + 1}`;
    const p = pathJoin(dir, `${dId}-${dName}`);
    writeFileSync(p, csv);
    out.push({ id: dId, name: dName, size: Buffer.byteLength(csv), path: p, sheet });
  });
  return out;
}

export function reopenSession(db) {
  const changed = db.reopenSession();
  if (changed) db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: 'Session reopened; the conversation continues from here.', system: true });
  return changed;
}

// 7.4: a new session starts from a previous one. Goal (if none given), confirmed decisions as
// carried over (reopenable like any other, checked for contradictions like any other), the board.
export function carryOver(db, fromDb, { label = 'previous session', fromDbPath = null, toDbPath = null } = {}) {
  const from = fromDb.getSession();
  const to = db.getSession();
  let decisions = 0, cards = 0, agents = 0;
  db.transaction(() => {
    if (!to.goal && from.goal) db.setGoal(from.goal);
    // Invited agents come along with their memory: the same Claude Code session continues in the new room.
    for (const a of fromDb.listAgents()) {
      if (a.dismissedAt) continue;
      const id = pid('a');
      db.insertParticipant({ id, name: a.name, kind: 'agent', role: 'invited' });
      db.insertAgent({ participantId: id, name: a.name, cwd: a.cwd, role: a.role, context: a.context, sessionId: a.sessionId, invitedBy: a.invitedBy, remote: a.remote, owner: a.owner, provider: a.provider });
      agents += 1;
      if (fromDbPath && toDbPath) {
        const src = pathJoin(filesDir(fromDbPath), `memory-${a.name}.md`);
        if (existsSync(src)) { mkdirSync(filesDir(toDbPath), { recursive: true }); writeFileSync(pathJoin(filesDir(toDbPath), `memory-${a.name}.md`), readFileSync(src, 'utf8') + `\n\n# Carried over into a new session (${new Date().toISOString().slice(0, 10)})\n`); }
      }
    }
    for (const d of fromDb.listDecisions()) {
      if (!['confirmed', 'authorized', 'implemented', 'simulated'].includes(d.status)) continue;
      const id = db.insertCarried({ text: d.text, type: d.type, status: d.status === 'authorized' ? 'confirmed' : d.status, from: `${label} #${d.id}` });
      db.addEvent({ decisionId: id, version: 1, event: 'carried over', to: d.status, who: 'room', note: `${label} #${d.id} v${d.version}` });
      decisions += 1;
    }
    for (const c of fromDb.listBoard()) { db.upsertBoard(c, null); cards += 1; }
    db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: `Carried over from ${label}: ${decisions} decision${decisions === 1 ? '' : 's'}, ${cards} board card${cards === 1 ? '' : 's'}${agents ? `, ${agents} invited agent${agents === 1 ? '' : 's'} with their memory` : ''}${!to.goal && from.goal ? ', the goal' : ''}.`, system: true });
  });
  return { decisions, cards, agents };
}

// A person may correct their own spoken message. The original wording stays; the correction sits beside it.
export function correctMessage(db, participant, seq, text) {
  const m = db.message(Number(seq));
  if (!m) throw new Error('unknown message');
  if (m.participantId !== participant.id) throw new Error('you can only correct your own messages');
  if (!m.ref || !m.ref.spoken) throw new Error('only spoken messages can be corrected');
  const t = String(text ?? '').trim().slice(0, MAX_MESSAGE);
  if (!t) throw new Error('empty correction');
  db.setMessageRef(m.seq, { ...m.ref, corrected: t, correctedAt: new Date().toISOString() });
  return db.message(m.seq);
}

export function closeSession(db, participant) {
  if (!participant.isHost) throw new Error('only the host can close the session');
  const changed = db.closeSession();
  if (changed) db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: 'Session closed by the host.', system: true });
  return changed;
}

export function publicSession(s) {
  const { joinToken, hostToken, ...rest } = s;
  return { ...rest, repo: basename(s.repo) };   // the name; where it is on the host's machine is nobody else's business
}

export function publicParticipant(p) {
  const { token, ...rest } = p;
  return rest;
}

export function links(session, base) {
  return { join: `${base}/join?t=${session.joinToken}`, host: `${base}/host?t=${session.hostToken}` };
}
