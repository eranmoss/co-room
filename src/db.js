import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

// One SQLite file per session (1.5: state lives here, not in the process).
const SCHEMA = `
CREATE TABLE IF NOT EXISTS session (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  goal TEXT NOT NULL, repo TEXT NOT NULL, policy TEXT NOT NULL, authority_id TEXT,
  repo_config_json TEXT NOT NULL DEFAULT '{}',
  join_token TEXT NOT NULL, host_token TEXT NOT NULL,
  created_at TEXT NOT NULL, closed_at TEXT
);
CREATE TABLE IF NOT EXISTS participants (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('human','agent')),
  token TEXT UNIQUE, is_host INTEGER NOT NULL DEFAULT 0, role TEXT,
  created_at TEXT NOT NULL, last_seen TEXT
);
CREATE TABLE IF NOT EXISTS messages (
  seq INTEGER PRIMARY KEY AUTOINCREMENT, participant_id TEXT NOT NULL, kind TEXT NOT NULL,
  text TEXT NOT NULL, excluded INTEGER NOT NULL DEFAULT 0, system INTEGER NOT NULL DEFAULT 0,
  ref_json TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS spend (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, usd REAL NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS agents (
  participant_id TEXT PRIMARY KEY, name TEXT NOT NULL, cwd TEXT NOT NULL, role TEXT NOT NULL, session_id TEXT,
  context TEXT NOT NULL DEFAULT 'recent', invited_by TEXT, dismissed_at TEXT, remote INTEGER NOT NULL DEFAULT 0, owner TEXT, provider TEXT NOT NULL DEFAULT 'claude', created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS agent_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, agent_id TEXT NOT NULL, seq INTEGER, ok INTEGER NOT NULL, cost_usd REAL, duration_ms INTEGER, error TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS files (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, size INTEGER NOT NULL, mime TEXT NOT NULL, path TEXT NOT NULL,
  uploaded_by TEXT NOT NULL, seq INTEGER, excluded INTEGER NOT NULL DEFAULT 0, derived_from TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS board (
  key TEXT PRIMARY KEY, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, sections_json TEXT, links_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL, updated_pass INTEGER
);
CREATE TABLE IF NOT EXISTS entrants (
  id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL CHECK (kind IN ('invite','request')),
  email TEXT, name TEXT, token TEXT UNIQUE NOT NULL, wait_token TEXT UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('invited','waiting','approved','denied')),
  invite_id INTEGER, participant_id TEXT, created_by TEXT, created_at TEXT NOT NULL, decided_at TEXT, decided_by TEXT
);
CREATE TABLE IF NOT EXISTS decisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, version INTEGER NOT NULL DEFAULT 1,
  text TEXT NOT NULL, type TEXT NOT NULL CHECK (type IN ('RECORD','BUILD')),
  confidence TEXT NOT NULL CHECK (confidence IN ('high','medium','low','none')),
  evidence_json TEXT NOT NULL, proposer_id TEXT, status TEXT NOT NULL,
  objection_by TEXT, asked INTEGER NOT NULL DEFAULT 0, carried_over INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS decision_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT, decision_id INTEGER NOT NULL, version INTEGER NOT NULL,
  event TEXT NOT NULL, from_status TEXT, to_status TEXT, who TEXT, note TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS open_questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT NOT NULL, raised_by TEXT, raised_seq INTEGER,
  decision_id INTEGER, resolved INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS reviews (
  decision_id INTEGER NOT NULL, participant_id TEXT NOT NULL, vote TEXT NOT NULL CHECK (vote IN ('yes','no','unsure')), created_at TEXT NOT NULL,
  PRIMARY KEY (decision_id, participant_id)
);
CREATE TABLE IF NOT EXISTS work (
  id INTEGER PRIMARY KEY AUTOINCREMENT, decision_id INTEGER NOT NULL, version INTEGER NOT NULL, status TEXT NOT NULL,
  queued_by TEXT, queued_at TEXT NOT NULL, started_at TEXT, finished_at TEXT, summary TEXT, artifacts_json TEXT, progress_json TEXT NOT NULL DEFAULT '[]', cost_usd REAL
);
CREATE TABLE IF NOT EXISTS check_logs (
  work_id INTEGER NOT NULL, run TEXT NOT NULL, title TEXT NOT NULL, command TEXT NOT NULL, ok INTEGER NOT NULL, output TEXT NOT NULL,
  PRIMARY KEY (work_id, run)
);
CREATE TABLE IF NOT EXISTS assignments (
  id INTEGER PRIMARY KEY AUTOINCREMENT, task TEXT NOT NULL, assignee TEXT NOT NULL, status TEXT NOT NULL,
  source_seq INTEGER, decision_id INTEGER, decision_version INTEGER, result TEXT, findings_json TEXT NOT NULL DEFAULT '{}',
  result_seq INTEGER, created_by TEXT, created_at TEXT NOT NULL, finished_at TEXT
);
CREATE TABLE IF NOT EXISTS passes (
  id INTEGER PRIMARY KEY AUTOINCREMENT, started_at TEXT NOT NULL, finished_at TEXT,
  from_seq INTEGER NOT NULL, to_seq INTEGER NOT NULL, versions_json TEXT NOT NULL,
  trigger TEXT NOT NULL, cost_usd REAL, duration_ms INTEGER, agent_session_id TEXT,
  candidates INTEGER NOT NULL DEFAULT 0, applied INTEGER NOT NULL DEFAULT 0, error TEXT
);
`;

export function openDb(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  if (path !== ':memory:') db.pragma('journal_mode = WAL');
  db.exec(SCHEMA);
  try { db.exec("ALTER TABLE agents ADD COLUMN context TEXT NOT NULL DEFAULT 'recent'"); } catch { /* already there */ }
  try { db.exec('ALTER TABLE files ADD COLUMN derived_from TEXT'); } catch { /* already there */ }
  try { db.exec('ALTER TABLE agents ADD COLUMN remote INTEGER NOT NULL DEFAULT 0'); } catch { /* already there */ }
  try { db.exec('ALTER TABLE agents ADD COLUMN owner TEXT'); } catch { /* already there */ }
  try { db.exec("ALTER TABLE agents ADD COLUMN provider TEXT NOT NULL DEFAULT 'claude'"); } catch { /* already there */ }
  try { db.exec('ALTER TABLE entrants ADD COLUMN agent_json TEXT'); } catch { /* already there */ }
  return wrap(db);
}

function wrap(db) {
  const now = () => new Date().toISOString();
  const q = {
    insSession: db.prepare('INSERT INTO session (id, goal, repo, policy, authority_id, repo_config_json, join_token, host_token, created_at) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)'),
    getSession: db.prepare('SELECT * FROM session WHERE id = 1'),
    closeSession: db.prepare('UPDATE session SET closed_at = ? WHERE id = 1 AND closed_at IS NULL'),
    reopenSession: db.prepare('UPDATE session SET closed_at = NULL WHERE id = 1 AND closed_at IS NOT NULL'),
    setGoal: db.prepare('UPDATE session SET goal = ? WHERE id = 1'),
    setAuthority: db.prepare('UPDATE session SET authority_id = ? WHERE id = 1'),
    insParticipant: db.prepare('INSERT INTO participants (id, name, kind, token, is_host, role, created_at, last_seen) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    byToken: db.prepare('SELECT * FROM participants WHERE token = ?'),
    byId: db.prepare('SELECT * FROM participants WHERE id = ?'),
    listParticipants: db.prepare('SELECT * FROM participants ORDER BY created_at'),
    touch: db.prepare('UPDATE participants SET last_seen = ? WHERE id = ?'),
    insMessage: db.prepare('INSERT INTO messages (participant_id, kind, text, excluded, system, ref_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'),
    getMessage: db.prepare('SELECT * FROM messages WHERE seq = ?'),
    setMessageRef: db.prepare('UPDATE messages SET ref_json = ? WHERE seq = ?'),
    listMessages: db.prepare('SELECT * FROM messages WHERE seq > ? ORDER BY seq LIMIT ?'),
    listBetween: db.prepare('SELECT * FROM messages WHERE seq > ? AND seq <= ? ORDER BY seq'),
    countMessages: db.prepare('SELECT COUNT(*) AS n FROM messages'),
    maxSeq: db.prepare('SELECT COALESCE(MAX(seq), 0) AS m FROM messages'),
    lastHumanAt: db.prepare("SELECT created_at FROM messages WHERE kind = 'human' ORDER BY seq DESC LIMIT 1"),
    setMeta: db.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'),
    insAgent: db.prepare('INSERT INTO agents (participant_id, name, cwd, role, context, invited_by, remote, owner, provider, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    listAgents: db.prepare('SELECT * FROM agents ORDER BY created_at'),
    getAgent: db.prepare('SELECT * FROM agents WHERE participant_id = ?'),
    setAgentSession: db.prepare('UPDATE agents SET session_id = ? WHERE participant_id = ?'),
    dismissAgent: db.prepare('UPDATE agents SET dismissed_at = ? WHERE participant_id = ? AND dismissed_at IS NULL'),
    insAgentRun: db.prepare('INSERT INTO agent_runs (agent_id, seq, ok, cost_usd, duration_ms, error, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'),
    insSpend: db.prepare('INSERT INTO spend (kind, usd, created_at) VALUES (?, ?, ?)'),
    spent: db.prepare('SELECT COALESCE(SUM(usd), 0) AS usd FROM spend'),
    agentStats: db.prepare('SELECT agent_id, COUNT(*) AS n, COALESCE(SUM(cost_usd), 0) AS cost FROM agent_runs GROUP BY agent_id'),
    insFile: db.prepare('INSERT INTO files (id, name, size, mime, path, uploaded_by, seq, excluded, derived_from, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    getFile: db.prepare('SELECT * FROM files WHERE id = ?'),
    listFiles: db.prepare('SELECT * FROM files ORDER BY created_at'),
    upsertBoard: db.prepare('INSERT INTO board (key, kind, title, body, sections_json, links_json, updated_at, updated_pass) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET kind = excluded.kind, title = excluded.title, body = excluded.body, sections_json = excluded.sections_json, links_json = excluded.links_json, updated_at = excluded.updated_at, updated_pass = excluded.updated_pass'),
    listBoard: db.prepare('SELECT * FROM board ORDER BY CASE key WHEN \'now\' THEN 0 ELSE 1 END, updated_at DESC, key'),
    delBoard: db.prepare('DELETE FROM board WHERE key = ?'),
    insEntrant: db.prepare('INSERT INTO entrants (kind, email, name, token, wait_token, status, invite_id, created_by, agent_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    entrantByToken: db.prepare('SELECT * FROM entrants WHERE token = ?'),
    entrantByWait: db.prepare('SELECT * FROM entrants WHERE wait_token = ?'),
    entrantById: db.prepare('SELECT * FROM entrants WHERE id = ?'),
    listEntrants: db.prepare('SELECT * FROM entrants ORDER BY id'),
    decideEntrant: db.prepare('UPDATE entrants SET status = ?, participant_id = ?, decided_at = ?, decided_by = ? WHERE id = ?'),
    getMeta: db.prepare('SELECT value FROM meta WHERE key = ?'),
    insDecision: db.prepare('INSERT INTO decisions (text, type, confidence, evidence_json, proposer_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    insCarried: db.prepare('INSERT INTO decisions (text, type, confidence, evidence_json, proposer_id, status, carried_over, created_at, updated_at) VALUES (?, ?, ?, ?, NULL, ?, 1, ?, ?)'),
    getDecision: db.prepare('SELECT * FROM decisions WHERE id = ?'),
    listDecisions: db.prepare('SELECT * FROM decisions ORDER BY id'),
    updDecision: db.prepare('UPDATE decisions SET version = ?, text = ?, type = ?, confidence = ?, evidence_json = ?, status = ?, objection_by = ?, asked = ?, updated_at = ? WHERE id = ?'),
    insEvent: db.prepare('INSERT INTO decision_events (decision_id, version, event, from_status, to_status, who, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    listEvents: db.prepare('SELECT * FROM decision_events WHERE decision_id = ? ORDER BY id'),
    insQuestion: db.prepare('INSERT INTO open_questions (text, raised_by, raised_seq, decision_id, created_at) VALUES (?, ?, ?, ?, ?)'),
    listQuestions: db.prepare('SELECT * FROM open_questions WHERE resolved = 0 ORDER BY id'),
    resolveQuestion: db.prepare('UPDATE open_questions SET resolved = 1 WHERE id = ? AND resolved = 0'),
    updQuestion: db.prepare('UPDATE open_questions SET text = ? WHERE id = ?'),
    upsertReview: db.prepare('INSERT INTO reviews (decision_id, participant_id, vote, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(decision_id, participant_id) DO UPDATE SET vote = excluded.vote, created_at = excluded.created_at'),
    listReviews: db.prepare('SELECT * FROM reviews ORDER BY decision_id'),
    insWork: db.prepare('INSERT INTO work (decision_id, version, status, queued_by, queued_at) VALUES (?, ?, ?, ?, ?)'),
    listWork: db.prepare('SELECT * FROM work ORDER BY id'),
    getWork: db.prepare('SELECT * FROM work WHERE id = ?'),
    startWork: db.prepare("UPDATE work SET status = 'running', started_at = ? WHERE id = ?"),
    finishWork: db.prepare('UPDATE work SET status = ?, finished_at = ?, summary = ?, artifacts_json = ?, cost_usd = ? WHERE id = ?'),
    insCheckLog: db.prepare('INSERT OR REPLACE INTO check_logs (work_id, run, title, command, ok, output) VALUES (?, ?, ?, ?, ?, ?)'),
    checkLogs: db.prepare("SELECT run, title, command, ok, output FROM check_logs WHERE work_id = ? ORDER BY CASE run WHEN 'after' THEN 0 WHEN 'old' THEN 1 ELSE 2 END"),
    setWorkArtifacts: db.prepare('UPDATE work SET artifacts_json = ? WHERE id = ?'),
    progressWork: db.prepare('UPDATE work SET progress_json = ? WHERE id = ?'),
    insAssignment: db.prepare('INSERT INTO assignments (task, assignee, status, source_seq, decision_id, decision_version, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    listAssignments: db.prepare('SELECT * FROM assignments ORDER BY id'),
    getAssignment: db.prepare('SELECT * FROM assignments WHERE id = ?'),
    setAssignmentStatus: db.prepare('UPDATE assignments SET status = ? WHERE id = ?'),
    finishAssignment: db.prepare('UPDATE assignments SET status = ?, result = ?, findings_json = ?, result_seq = ?, finished_at = ? WHERE id = ?'),
    insPass: db.prepare('INSERT INTO passes (started_at, from_seq, to_seq, versions_json, trigger) VALUES (?, ?, ?, ?, ?)'),
    finishPass: db.prepare('UPDATE passes SET finished_at = ?, cost_usd = ?, duration_ms = ?, agent_session_id = ?, candidates = ?, applied = ?, error = ? WHERE id = ?'),
    lastPass: db.prepare('SELECT * FROM passes ORDER BY id DESC LIMIT 1'),
    passStats: db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(cost_usd), 0) AS cost, MAX(finished_at) AS last FROM passes WHERE finished_at IS NOT NULL'),
  };
  const parseSession = (r) => r && ({
    goal: r.goal, repo: r.repo, policy: r.policy, authorityId: r.authority_id, repoConfig: JSON.parse(r.repo_config_json),
    joinToken: r.join_token, hostToken: r.host_token, createdAt: r.created_at, closedAt: r.closed_at,
  });
  const parseParticipant = (r) => r && ({ id: r.id, name: r.name, kind: r.kind, token: r.token, isHost: !!r.is_host, role: r.role, createdAt: r.created_at, lastSeen: r.last_seen });
  const parseAgent = (r) => r && ({ participantId: r.participant_id, name: r.name, cwd: r.cwd, role: r.role, sessionId: r.session_id, context: r.context || 'recent', invitedBy: r.invited_by, dismissedAt: r.dismissed_at, remote: !!r.remote, owner: r.owner, provider: r.provider || 'claude', createdAt: r.created_at });
  const parseMessage = (r) => r && ({ seq: r.seq, participantId: r.participant_id, kind: r.kind, text: r.text, excluded: !!r.excluded, system: !!r.system, ref: r.ref_json ? JSON.parse(r.ref_json) : null, createdAt: r.created_at });
  const parseWork = (r) => r && ({ id: r.id, decisionId: r.decision_id, version: r.version, status: r.status, queuedBy: r.queued_by, queuedAt: r.queued_at, startedAt: r.started_at, finishedAt: r.finished_at, summary: r.summary, artifacts: r.artifacts_json ? JSON.parse(r.artifacts_json) : {}, progress: JSON.parse(r.progress_json || '[]'), costUsd: r.cost_usd });
  // Claude Code reports a resumed conversation's cost as a running total (2.1.277 and later), so what one
  // call cost is the rise since the last call. A figure that did not rise is already the cost of one call.
  const callCost = (sessionId, reported) => {
    if (reported == null || !sessionId) return reported ?? null;
    const key = `session_cost:${sessionId}`;
    const row = q.getMeta.get(key);
    const before = row ? JSON.parse(row.value) : 0;
    q.setMeta.run(key, JSON.stringify(reported));
    return reported > before ? reported - before : reported;
  };
  // The ledger behind the room's spend cap. A guest's own agent runs on the guest's account, so it is not in it.
  const spend = (kind, usd) => { if (usd > 0) q.insSpend.run(kind, usd, now()); return usd; };
  const parseAssignment = (r) => r && ({ id: r.id, task: r.task, assignee: r.assignee, status: r.status, sourceSeq: r.source_seq, decisionId: r.decision_id, decisionVersion: r.decision_version, result: r.result, ...JSON.parse(r.findings_json || '{}'), resultSeq: r.result_seq, createdBy: r.created_by, createdAt: r.created_at, finishedAt: r.finished_at });
  const parseDecision = (r) => r && ({
    id: r.id, version: r.version, text: r.text, type: r.type, confidence: r.confidence, evidence: JSON.parse(r.evidence_json),
    proposerId: r.proposer_id, status: r.status, objectionBy: r.objection_by, asked: !!r.asked, carriedOver: !!r.carried_over, createdAt: r.created_at, updatedAt: r.updated_at,
  });
  return {
    raw: db,
    transaction: (fn) => db.transaction(fn)(),
    createSession: (s) => q.insSession.run(s.goal, s.repo, s.policy, s.authorityId ?? null, JSON.stringify(s.repoConfig ?? {}), s.joinToken, s.hostToken, now()),
    getSession: () => parseSession(q.getSession.get()),
    closeSession: () => q.closeSession.run(now()).changes > 0,
    reopenSession: () => q.reopenSession.run().changes > 0,
    setGoal: (g) => q.setGoal.run(g),
    setAuthority: (id) => q.setAuthority.run(id),
    insertParticipant: (p) => q.insParticipant.run(p.id, p.name, p.kind, p.token ?? null, p.isHost ? 1 : 0, p.role ?? null, now(), null),
    participantByToken: (t) => parseParticipant(q.byToken.get(t)),
    participant: (id) => parseParticipant(q.byId.get(id)),
    listParticipants: () => q.listParticipants.all().map(parseParticipant),
    touch: (id) => q.touch.run(now(), id),
    insertMessage: (m) => Number(q.insMessage.run(m.participantId, m.kind, m.text, m.excluded ? 1 : 0, m.system ? 1 : 0, m.ref ? JSON.stringify(m.ref) : null, now()).lastInsertRowid),
    message: (seq) => parseMessage(q.getMessage.get(seq)),
    setMessageRef: (seq, ref) => q.setMessageRef.run(JSON.stringify(ref), seq),
    messagesAfter: (seq, limit = 500) => q.listMessages.all(seq, limit).map(parseMessage),
    messagesBetween: (from, to) => q.listBetween.all(from, to).map(parseMessage),
    countMessages: () => q.countMessages.get().n,
    maxSeq: () => q.maxSeq.get().m,
    lastHumanAt: () => q.lastHumanAt.get()?.created_at ?? null,
    setMeta: (k, v) => q.setMeta.run(k, JSON.stringify(v)),
    insertAgent: (a) => { q.insAgent.run(a.participantId, a.name, a.cwd, a.role, a.context === 'full' ? 'full' : 'recent', a.invitedBy ?? null, a.remote ? 1 : 0, a.owner ?? null, a.provider === 'codex' ? 'codex' : 'claude', now()); if (a.sessionId) q.setAgentSession.run(a.sessionId, a.participantId); },
    listAgents: () => q.listAgents.all().map(parseAgent),
    agent: (id) => parseAgent(q.getAgent.get(id)),
    setAgentSession: (id, sid) => q.setAgentSession.run(sid, id),
    dismissAgent: (id) => q.dismissAgent.run(now(), id).changes > 0,
    spent: () => q.spent.get().usd,
    recordSpend: (kind, r) => spend(kind, callCost(r.sessionId, r.costUsd)),
    recordAgentRun: (r) => q.insAgentRun.run(r.agentId, r.seq ?? null, r.ok ? 1 : 0, r.remote ? (r.costUsd ?? null) : spend('agent', callCost(r.sessionId, r.costUsd)), r.durationMs ?? null, r.error ?? null, now()),
    agentStats: () => Object.fromEntries(q.agentStats.all().map((r) => [r.agent_id, { runs: r.n, costUsd: Math.round(r.cost * 1000) / 1000 }])),
    insertFile: (f) => q.insFile.run(f.id, f.name, f.size, f.mime, f.path, f.uploadedBy, f.seq ?? null, f.excluded ? 1 : 0, f.derivedFrom ?? null, now()),
    file: (id) => q.getFile.get(id) ?? null,
    listFiles: () => q.listFiles.all(),
    upsertBoard: (c, passId) => q.upsertBoard.run(c.key, c.kind, c.title, c.body ?? '', c.sections ? JSON.stringify(c.sections) : null, JSON.stringify(c.links ?? []), now(), passId ?? null),
    listBoard: () => q.listBoard.all().map((r) => ({ key: r.key, kind: r.kind, title: r.title, body: r.body, sections: r.sections_json ? JSON.parse(r.sections_json) : null, links: JSON.parse(r.links_json), updatedAt: r.updated_at, updatedPass: r.updated_pass })),
    removeBoard: (key) => q.delBoard.run(key),
    insertEntrant: (e) => Number(q.insEntrant.run(e.kind, e.email ?? null, e.name ?? null, e.token, e.waitToken ?? null, e.status, e.inviteId ?? null, e.createdBy ?? null, e.agent ? JSON.stringify(e.agent) : null, now()).lastInsertRowid),
    entrantByToken: (t) => q.entrantByToken.get(t) ?? null,
    entrantByWait: (t) => q.entrantByWait.get(t) ?? null,
    entrant: (id) => q.entrantById.get(id) ?? null,
    listEntrants: () => q.listEntrants.all(),
    decideEntrant: (id, status, participantId, by) => q.decideEntrant.run(status, participantId ?? null, now(), by ?? null, id),
    getMeta: (k) => { const r = q.getMeta.get(k); return r ? JSON.parse(r.value) : null; },
    insertCarried: (d) => Number(q.insCarried.run(d.text, d.type, 'none', JSON.stringify({ carriedFrom: d.from, supporters: [], objectors: [], problems: [] }), d.status, now(), now()).lastInsertRowid),
    insertDecision: (d) => Number(q.insDecision.run(d.text, d.type, d.confidence, JSON.stringify(d.evidence), d.proposerId ?? null, d.status, now(), now()).lastInsertRowid),
    decision: (id) => parseDecision(q.getDecision.get(id)),
    listDecisions: () => q.listDecisions.all().map(parseDecision),
    updateDecision: (d) => q.updDecision.run(d.version, d.text, d.type, d.confidence, JSON.stringify(d.evidence), d.status, d.objectionBy ?? null, d.asked ? 1 : 0, now(), d.id),
    addEvent: (e) => q.insEvent.run(e.decisionId, e.version, e.event, e.from ?? null, e.to ?? null, e.who ?? null, e.note ?? null, now()),
    events: (id) => q.listEvents.all(id),
    addQuestion: (qn) => Number(q.insQuestion.run(qn.text, qn.raisedBy ?? null, qn.raisedSeq ?? null, qn.decisionId ?? null, now()).lastInsertRowid),
    openQuestions: () => q.listQuestions.all(),
    resolveQuestion: (id) => q.resolveQuestion.run(id).changes > 0,
    updateQuestion: (id, text) => q.updQuestion.run(text, id),
    setReview: (decisionId, participantId, vote) => q.upsertReview.run(decisionId, participantId, vote, now()),
    listReviews: () => q.listReviews.all(),
    insertWork: (w) => Number(q.insWork.run(w.decisionId, w.version, 'queued', w.by ?? null, now()).lastInsertRowid),
    listWork: () => q.listWork.all().map(parseWork),
    work: (id) => parseWork(q.getWork.get(id)),
    saveCheckLogs: (id, logs) => { for (const l of logs || []) q.insCheckLog.run(id, l.run, l.title, l.command, l.ok ? 1 : 0, l.output); },
    checkLogs: (id) => q.checkLogs.all(id).map((l) => ({ ...l, ok: !!l.ok })),
    startWork: (id) => q.startWork.run(now(), id),
    finishWork: (id, r) => q.finishWork.run(r.status, now(), r.summary ?? null, JSON.stringify(r.artifacts ?? {}), spend('build', r.costUsd ?? null), id),
    // A process that stopped leaves its calls open in the database; nothing is running them any more.
    interruptPasses: () => db.prepare("UPDATE passes SET finished_at = ?, error = 'the room stopped during this call' WHERE finished_at IS NULL").run(now()).changes,
    setWorkArtifacts: (id, artifacts) => q.setWorkArtifacts.run(JSON.stringify(artifacts ?? {}), id),
    appendProgress: (id, text) => { const w = q.getWork.get(id); const p = w ? JSON.parse(w.progress_json || '[]') : []; p.push({ t: now(), text: String(text).slice(0, 400) }); q.progressWork.run(JSON.stringify(p.slice(-200)), id); },
    insertAssignment: (a) => Number(q.insAssignment.run(a.task, a.assignee, 'queued', a.sourceSeq ?? null, a.decisionId ?? null, a.decisionVersion ?? null, a.createdBy ?? null, now()).lastInsertRowid),
    listAssignments: () => q.listAssignments.all().map(parseAssignment),
    assignment: (id) => parseAssignment(q.getAssignment.get(id)),
    setAssignmentStatus: (id, status) => q.setAssignmentStatus.run(status, id),
    finishAssignment: (id, r) => q.finishAssignment.run(r.status, r.result ?? null, JSON.stringify({ findings: r.findings ?? [], tests: r.tests ?? [], dropped: r.dropped ?? 0, verified: !!r.verified }), r.resultSeq ?? null, now(), id),
    startPass: (p) => Number(q.insPass.run(now(), p.fromSeq, p.toSeq, JSON.stringify(p.versions), p.trigger).lastInsertRowid),
    finishPass: (id, r) => q.finishPass.run(now(), spend('facilitator', callCost(r.agentSessionId, r.costUsd)), r.durationMs ?? null, r.agentSessionId ?? null, r.candidates ?? 0, r.applied ?? 0, r.error ?? null, id),
    lastPass: () => q.lastPass.get(),
    passStats: () => q.passStats.get(),
    close: () => db.close(),
  };
}
