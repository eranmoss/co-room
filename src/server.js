import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import { openSession, join, reconnect, postMessage, closeSession, setGoal, correctMessage, publicSession, publicParticipant, createInvite, requestEntry, pendingEntrants, invites, decideEntry, entryStatus, addFile, MAX_FILE, filesDir, inviteAgent, dismissAgent, ensureReviewer } from './session.js';
import { AgentRouter } from './agents.js';
import { makeDriver as makeProviderDriver, providerList } from './providers/index.js';
import { WorkQueue } from './queue.js';
import { createExecutor, stubExecutor } from './executor.js';
import { Previews } from './preview.js';
import { writeRecordToRepo, writeMemoryNote, buildRecord } from './record.js';
import { createAgentInvite } from './session.js';
import { collapse } from './questions.js';
import { execFileSync } from 'node:child_process';
import { createReadStream, readdirSync, existsSync, statSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join as pathJoin, basename, resolve as pathResolve } from 'node:path';
import { act, publicDecision, discussionPhase } from './decisions.js';
import { Facilitator } from './facilitator/index.js';
import { claudeDriver, fakeDriver } from './facilitator/driver.js';
import { pageHtml } from './page.js';
import { Budget } from './budget.js';
import { mailConfigured, sendMail, inviteText } from './mail.js';

// A room is one session mounted at a base path (''+'/…' for the single-room CLI, '/s/<id>' inside the
// app). It owns its database, facilitator, agent router and WebSocket clients, and never sees the path
// prefix: every route below is relative.
export function createRoom({ dbPath, base = '', guests = null, capUsd = undefined, heartbeatMs = 10000, driver = null, facilitatorOptions = {}, publicUrl = null, onClosed = () => {}, agentDriver = null, executor = null, semanticCheck = undefined, previewConfig = undefined }) {
  const { db, session } = openSession(dbPath);
  const pub = () => (guests ? guests.url : typeof publicUrl === 'function' ? publicUrl() : publicUrl);
  const budget = new Budget({ db, ...(capUsd !== undefined ? { capUsd } : {}) });
  collapse(db); // sessions from before the evolving-set rule may hold a pile of near-duplicates
  const html = pageHtml();
  const sockets = new Map(); // ws -> participant id
  const media = new Map();   // participant id -> { mic, voice, camera, screen }
  const online = () => new Set(sockets.values());

  let shownSpend = '', shut = false;       // shut: the database is closed; late events from dying sockets are ignored
  const broadcast = (obj) => {
    if (shut) return;
    const data = wire(obj);
    for (const ws of sockets.keys()) if (ws.readyState === ws.OPEN) ws.send(data);
    // Spend changes whenever some call finishes, and every finished call announces something.
    const spend = budget.state(), key = JSON.stringify(spend);
    if (key !== shownSpend) { shownSpend = key; broadcast({ type: 'spend', spend }); }
  };
  const presence = () => broadcast({ type: 'presence', online: [...online()], media: Object.fromEntries([...media].filter(([id]) => online().has(id))) });
  const agentsState = () => { const st = db.agentStats(); return db.listAgents().map((a) => ({ ...a, sessionId: undefined, cwd: a.remote ? a.cwd : basename(a.cwd), connected: a.remote ? [...sockets.values()].includes(a.participantId) : true, stats: st[a.participantId] || { runs: 0, costUsd: 0 } })); };
  const decisionsState = () => ({ decisions: db.listDecisions().map((d) => publicDecision(db, d)), questions: db.openQuestions(), board: db.listBoard(), phase: discussionPhase(db) });
  const decisionsPayload = () => ({ type: 'decisions', ...decisionsState() });
  const lastMessage = () => withName(db, db.message(db.maxSeq()));

  // The facilitator is Claude Code started in the session's repo (spec: Suggested stack, 3.2, 3.4).
  const drv = driver ?? (process.env.COROOM_DRIVER === 'fake' ? fakeDriver({ candidates: [], answers: [], open_questions: [] }) : makeProviderDriver(process.env.COROOM_FACILITATOR_PROVIDER || 'claude', { cwd: session.repo }));
  const facilitator = new Facilitator({
    db, driver: budget.guard(drv), options: { filesDir: filesDir(dbPath), sessionId: basename(dbPath).replace(/[.]db$/, ''), ...facilitatorOptions },
    post: (text, ref) => { db.insertMessage({ participantId: 'facilitator', kind: 'agent', text, ref: ref ?? null }); broadcast({ type: 'message', message: lastMessage() }); },
    emit: (obj) => broadcast(obj),
  });

  // Remote agents: an 'ask' goes to the agent's own socket; its 'answer' resolves the waiting promise.
  const pendingAsks = new Map();
  let askSeq = 0;
  const askRemote = (participantId, payload) => new Promise((resolve, reject) => {
    const target = [...sockets].find(([w, pid]) => pid === participantId && w.readyState === w.OPEN);
    if (!target) return reject(new Error('the agent is not connected right now'));
    const id = ++askSeq;
    pendingAsks.set(id, { resolve, participantId });
    target[0].send(JSON.stringify({ type: 'ask', id, ...payload }));
  });
  const router = new AgentRouter({
    db, filesDir: filesDir(dbPath), ask: askRemote,
    makeDriver: (a) => budget.guard(agentDriver || (process.env.COROOM_DRIVER === 'fake' ? fakeDriver({ text: '' }) : makeProviderDriver(a.provider, { cwd: a.cwd }))),
    post: (agentId, text, ref) => { const seq = db.insertMessage({ participantId: agentId, kind: 'agent', text, ref: ref ?? null }); broadcast({ type: 'message', message: withName(db, db.message(seq)) }); return seq; },
    emit: (obj) => broadcast(obj),
  });
  const routeAgents = (m) => router.onMessage(m).then((replies) => { for (const r of replies) facilitator.onMessage(r); }).catch((e) => console.error('agent routing:', e.message));

  // The work queue and the executor (sections 6 and 9). The stub runs under the fake driver and in tests.
  const sessionId = basename(dbPath).replace(/[.]db$/, '');
  const useStub = !!executor || process.env.COROOM_DRIVER === 'fake' || (driver && driver.kind === 'fake');
  const exec = executor || (useStub ? stubExecutor() : createExecutor({ repo: session.repo, sessionId, setup: session.repoConfig?.setup || '', check: session.repoConfig?.check || '', prove: session.repoConfig?.prove !== false, keepWorktree: !!session.repoConfig?.preview?.command }));
  const semantic = semanticCheck !== undefined ? semanticCheck : (useStub ? null : async ({ decision, later }) => {
    const r = await budget.guard(drv).run({
      prompt: `Decision about to be implemented:\n#${decision.id} v${decision.version}: ${decision.text}\n\nDecisions confirmed or reopened SINCE it was authorized:\n${later.map((x) => `#${x.id} v${x.version} [${x.status}]: ${x.text}`).join('\n')}\n\nDoes any later decision contradict, replace, or change the ground under the first one, so that implementing it as stated would be wrong? Answer in the schema.`,
      schema: { type: 'object', additionalProperties: false, properties: { ok: { type: 'boolean', description: 'true if it is still right to implement the decision as stated' }, reason: { type: 'string' } }, required: ['ok', 'reason'] },
      appendSystem: 'You are a careful reviewer. Only say a decision is contradicted when a later decision actually changes what should be built; overlap or related work is not contradiction.',
    });
    db.recordSpend('check', r);
    if (!r.ok || !r.output) return { ok: true, note: r.error || 'no verdict' };
    return { ok: r.output.ok !== false, reason: r.output.reason || '' };
  });
  // Open questions are the facilitator's list, and it only revisits them on a pass. A decision settled by a
  // button brings no chat message, so ask for a pass: otherwise answered questions sit under Still open.
  const TIDY = 'A decision changed status through its card (see the log). Bring open_questions and the board up to date: drop every question the log now answers, including any that asked whether a now confirmed, implemented, rejected or parked decision should go ahead. Do not post a contribution for this (contribution kind none) and do not create candidates from it.';
  const tidy = () => { if (!db.getSession().closedAt) facilitator.schedule('decision changed', 2000, { note: TIDY, allowEmpty: true }); };
  const previews = new Previews({ config: previewConfig !== undefined ? previewConfig : (useStub ? null : session.repoConfig?.preview), onChange: () => { try { broadcast({ type: 'work', ...queue.state() }); } catch { /* the room is closing */ } } });
  const queue = new WorkQueue({
    previews, budget,
    db, executor: exec, facilitator, semanticCheck: semantic, session: () => db.getSession(),
    post: (text, ref) => { db.insertMessage({ participantId: 'facilitator', kind: 'agent', text, ref: ref ?? null }); broadcast({ type: 'message', message: lastMessage() }); },
    emit: (obj) => { if (obj.type === 'decisions_changed') { broadcast(decisionsPayload()); tidy(); } else broadcast(obj); },
  });
  // The original app: the repo's own checkout, started once and kept beside every candidate preview.
  const startBase = () => {
    if (!previews.enabled) return;
    let sha = null;
    try { sha = execFileSync('git', ['-C', session.repo, 'rev-parse', '--short', 'HEAD'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* no commits yet */ }
    previews.start({ key: 'base', dir: session.repo, sha }).catch((e) => console.error('original app:', e.message));
  };
  if (!session.closedAt) startBase();

  // Assignments: a person asks an agent to review a message or one exact version of a decision. The result
  // lands on the assignments panel and in the conversation. Reviews only; building goes through the queue.
  const nameOf = (id) => db.participant(id)?.name ?? id;
  const assignmentsState = () => db.listAssignments().map((a) => { const d = a.decisionId ? db.decision(a.decisionId) : null; return { ...a, assigneeName: nameOf(a.assignee), createdByName: nameOf(a.createdBy), stale: !!d && d.version !== a.decisionVersion }; });
  const sendAssignments = () => broadcast({ type: 'assignments', assignments: assignmentsState() });
  const assign = (p, body) => {
    if (p.kind !== 'human') throw new Error('people assign work');
    if (db.getSession().closedAt) throw new Error('session is closed');
    let agent;
    if (body.assignee === 'reviewer') {
      const before = db.listAgents().length;
      agent = ensureReviewer(db, p);
      if (db.listAgents().length > before) { broadcast({ type: 'participants', participants: db.listParticipants().map(publicParticipant) }); broadcast({ type: 'agents', agents: agentsState() }); broadcast({ type: 'message', message: lastMessage() }); }
    } else agent = db.agent(String(body.assignee ?? ''));
    if (!agent || agent.dismissedAt) throw new Error('pick an agent that is in the room');
    let source, about, sourceSeq = null, d = null;
    if (body.decisionId != null) {
      d = db.decision(Number(body.decisionId));
      if (!d) throw new Error('unknown decision');
      const pd = publicDecision(db, d);
      const acc = d.evidence.acceptance || [];
      source = `Decision #${d.id} v${d.version} [${d.status}] ${d.type}: ${d.text}${acc.length ? `\nDone when:\n${acc.map((x) => `- ${x}`).join('\n')}` : ''}${pd.quotes.length ? `\nWhat was said:\n${pd.quotes.map((x) => `- ${x.name}: "${x.text}"`).join('\n')}` : ''}`;
      about = `#${d.id} v${d.version}`;
    } else {
      const m = db.message(Number(body.seq));
      if (!m || m.system) throw new Error('unknown message');
      if (m.excluded) throw new Error('that message is excluded from AI context');
      source = `[${m.seq}] ${nameOf(m.participantId)} (${m.kind}): ${m.text}`;
      about = `${nameOf(m.participantId)}'s message`;
      sourceSeq = m.seq;
    }
    const task = String(body.task ?? '').trim().slice(0, 400) || (d ? 'Review this decision before it is built: risks, edge cases, and the tests that would prove it.' : 'Review this suggestion: is it sound, what could go wrong, and how would we test it?');
    const id = db.insertAssignment({ task, assignee: agent.participantId, sourceSeq, decisionId: d ? d.id : null, decisionVersion: d ? d.version : null, createdBy: p.id });
    db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: `${p.name} asked @${agent.name} for a review (about ${about}): ${task}`, ref: { assignment: id, ...(d ? { decision: d.id } : {}) } });
    broadcast({ type: 'message', message: lastMessage() });
    sendAssignments();
    (async () => {
      db.setAssignmentStatus(id, 'running'); sendAssignments();
      const r = await router.assign(agent, { id, task, source, by: p.name });
      if (r.ok) { db.finishAssignment(id, { status: 'done', result: r.text, findings: r.findings, tests: r.tests, dropped: r.dropped, verified: r.verified, resultSeq: r.seq }); const m = db.message(r.seq); if (m) facilitator.onMessage(m); }
      else { db.finishAssignment(id, { status: 'failed', result: r.error }); db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: `@${agent.name} could not finish the review: ${r.error}`, ref: { assignment: id } }); broadcast({ type: 'message', message: lastMessage() }); }
      sendAssignments();
    })().catch((e) => console.error('assignment:', e.message));
    return db.assignment(id);
  };

  // What the last process left unfinished is closed here, so nothing on the page waits for work nobody is doing.
  db.interruptPasses();
  for (const a of db.listAssignments()) if (!a.finishedAt) db.finishAssignment(a.id, { status: 'failed', result: 'the room stopped during this review' });
  queue.recover();

  // The guest link, as each person may see it: everyone learns whether it works, only the host gets the links.
  const guestLinks = (p, origin) => { const s = db.getSession(); const o = pub() || origin; return p.isHost ? { join: `${o}${base}/join?t=${s.joinToken}`, host: `${o}${base}/host?t=${s.hostToken}` } : null; };
  const sendGuests = () => { for (const [ws, pid] of sockets) { const p = db.participant(pid); if (p && ws.readyState === ws.OPEN) ws.send(wire({ type: 'guests', guests: guests.state(), links: guestLinks(p, ws.origin) })); } };
  // Who is waiting to enter, with their email, is for the host only.
  const sendLobby = () => { const data = wire({ type: 'lobby', pending: pendingEntrants(db) }); for (const [ws, pid] of sockets) if (ws.readyState === ws.OPEN && db.participant(pid)?.isHost) ws.send(data); };
  // A tunnel that closes can leave the connections it already carries open. Closing to guests means nobody from
  // outside stays in, so those are ended here.
  const onGuests = (g) => { if (g.status === 'closed' || g.status === 'opening') for (const ws of sockets.keys()) if (ws.outside) ws.terminate(); sendGuests(); };
  const unwatch = guests ? guests.onChange(onGuests) : () => {};

  const authorityOf = () => { const s = db.getSession(); return db.participant(s.authorityId) || db.listParticipants().find((p) => p.isHost) || null; };

  // Links meant for guests use the public address whenever a tunnel is open, whatever address the host is on.
  const guestOrigin = (req) => pub() || `${req.headers['x-forwarded-proto'] || 'http'}://${req.headers.host}`;

  const handle = async (req, res, sub) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (sub === undefined) sub = url.pathname;
    if (sub === '') sub = '/';
    try {
      if (req.method === 'GET' && (sub === '/' || sub === '/join' || sub === '/host')) {
        return send(res, 200, html, 'text/html; charset=utf-8');
      }
      if (sub.startsWith('/preview/')) {
        // A preview, served through the room so it works wherever the room's own address works.
        const [slug, ...rest] = sub.slice('/preview/'.length).split('/');
        const rec = previews.bySlug(slug);
        if (!rec) return send(res, 404, 'This preview is not running. Open it again from the room.', 'text/plain; charset=utf-8');
        if (!rest.length) { res.writeHead(302, { location: `${slug}/${url.search}` }); return res.end(); }
        return previews.proxy(rec, `/${rest.join('/')}${url.search}`, req, res);
      }
      if (req.method === 'POST' && sub === '/api/assign') {
        const body = JSON.parse(await readBody(req));
        const p = reconnect(db, body.token);
        return json(res, 200, { assignment: assign(p, body) });
      }
      if (req.method === 'POST' && sub === '/api/join') {
        // Host only. Everyone else goes through /api/request and the host's approval.
        const body = JSON.parse(await readBody(req));
        if (!body.hostToken) return json(res, 400, { error: 'entry needs the host\'s approval; ask to enter first' });
        const humansBefore = db.listParticipants().filter((x) => x.kind === 'human').length;
        const p = join(db, body);
        const humansAfter = db.listParticipants().filter((x) => x.kind === 'human').length;
        broadcast({ type: 'participants', participants: db.listParticipants().map(publicParticipant) });
        broadcast({ type: 'message', message: lastMessage() });
        if (humansAfter > humansBefore) facilitator.onJoin(p, { isFirstHuman: humansBefore === 0 });
        return json(res, 200, { participant: publicParticipant(p), token: p.token });
      }
      if (req.method === 'POST' && sub === '/api/request') {
        const body = JSON.parse(await readBody(req));
        const r = requestEntry(db, body);
        broadcast({ type: 'message', message: lastMessage() });
        sendLobby();
        return json(res, 200, { waitToken: r.waitToken, name: r.name });
      }
      if (req.method === 'GET' && sub === '/api/wait') {
        return json(res, 200, entryStatus(db, url.searchParams.get('w')));
      }
      if (req.method === 'POST' && sub === '/api/decide') {
        const body = JSON.parse(await readBody(req));
        const host = reconnect(db, body.token);
        const humansBefore = db.listParticipants().filter((x) => x.kind === 'human').length;
        const r = decideEntry(db, host, body.id, !!body.allow);
        broadcast({ type: 'message', message: lastMessage() });
        sendLobby();
        if (r.status === 'approved') {
          broadcast({ type: 'participants', participants: db.listParticipants().map(publicParticipant) });
          facilitator.onJoin(r.participant, { isFirstHuman: humansBefore === 0 });
        }
        return json(res, 200, { status: r.status });
      }
      if (req.method === 'POST' && sub === '/api/invite') {
        const body = JSON.parse(await readBody(req));
        const host = reconnect(db, body.token);
        const inv = createInvite(db, host, body.email);
        const link = `${guestOrigin(req)}${base}/join?i=${inv.token}`;
        if (!pub() && /^https?:[/][/](127[.]0[.]0[.]1|localhost)/.test(link) && !body.local) return json(res, 400, { error: 'No public address is open, so this link would only work on your own machine. Open the room to guests from the console first, then invite.' });
        let mail = { sent: false, reason: 'email not configured' };
        if (mailConfigured()) {
          const s1 = db.getSession();
          mail = await sendMail({ to: inv.email, subject: `Join the co-work room: ${s1.goal || 'session'}`, text: inviteText({ hostName: host.name, goal: s1.goal, link, publicUrl: pub() }) });
          db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: mail.sent ? `Invitation emailed to ${inv.email}.` : `Could not email ${inv.email} (${mail.reason}); the host has the link.`, system: true });
          broadcast({ type: 'message', message: lastMessage() });
        }
        return json(res, 200, { email: inv.email, link, sent: mail.sent, reason: mail.reason ?? null, existing: inv.existing, invites: invites(db) });
      }
      if (req.method === 'POST' && sub === '/api/review') {
        // 7.1: before the record, each person says per decision whether it was really decided.
        const body = JSON.parse(await readBody(req));
        const p = reconnect(db, body.token);
        if (p.kind !== 'human') return json(res, 400, { error: 'people review' });
        for (const [id, vote] of Object.entries(body.votes || {})) if (['yes', 'no', 'unsure'].includes(vote) && db.decision(Number(id))) db.setReview(Number(id), p.id, vote);
        broadcast({ type: 'reviewed', by: p.name, count: Object.keys(body.votes || {}).length });
        return json(res, 200, { ok: true });
      }
      if (req.method === 'GET' && sub === '/api/close-info') {
        // What the host is told before closing: what is decided, what is built, and whether pushing is possible at all.
        const p = reconnect(db, url.searchParams.get('token'));
        if (!p.isHost) return json(res, 403, { error: 'only the host can close the session' });
        let hasRemote = false;
        try { hasRemote = !!execFileSync('git', ['-C', db.getSession().repo, 'remote', 'get-url', 'origin'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { hasRemote = false; }
        const st = queue.state();
        return json(res, 200, { hasRemote, reviewable: db.listDecisions().filter((d) => !['proposed', 'rejected'].includes(d.status)).length, unpushed: queue.unpushed().map((w) => ({ id: w.id, decisionId: w.decisionId, branch: w.artifacts.branch })), running: st.running != null, queued: st.items.filter((w) => w.status === 'queued').length });
      }
      if (req.method === 'POST' && sub === '/api/close') {
        const body = JSON.parse(await readBody(req));
        const p = reconnect(db, body.token);
        if (!p.isHost) return json(res, 400, { error: 'only the host can close the session' });
        const reviewable = db.listDecisions().filter((d) => !['proposed', 'rejected'].includes(d.status));
        // The host's choices from the close dialog. Asked once, remembered for the finishing press.
        if (body.push !== undefined) db.setMeta('close_push', !!body.push);
        const wantPush = !!db.getMeta('close_push');
        if (!body.reviewed && body.validate !== false && reviewable.length) {
          // First press: open the close review for everyone; the host presses again to finish.
          db.setMeta('closing', true);
          broadcast({ type: 'review', decisions: reviewable.map((d) => publicDecision(db, d)), by: p.name });
          db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: `${p.name} is closing the session. Before the record is written: for each decision, was it really decided? Vote on the panel; the host finishes when everyone has.`, system: true });
          broadcast({ type: 'message', message: lastMessage() });
          return json(res, 200, { review: true, decisions: reviewable.length });
        }
        closeSession(db, p);
        facilitator.stop();
        // Pushing is the host's explicit choice. Each built branch is pushed by itself, so one failure does not hide the others.
        const pushedNow = [], pushFailed = [];
        if (wantPush) for (const w of queue.unpushed()) { try { queue.push(w.id, p); pushedNow.push(w.artifacts.branch); } catch (e) { pushFailed.push(`${w.artifacts.branch} (${String(e.message).split('\n')[0].slice(0, 120)})`); } }
        const kept = wantPush ? [] : queue.unpushed().map((w) => w.artifacts.branch);
        const codeNote = `${pushedNow.length ? ` Pushed: ${pushedNow.join(', ')}.` : ''}${pushFailed.length ? ` Could not push: ${pushFailed.join('; ')}.` : ''}${kept.length ? ` Built and committed on this machine, not pushed: ${kept.join(', ')}.` : ''}`;
        let record = null, note = null, err = null;
        try {
          if (process.env.COROOM_NO_RECORD !== '1') {
            record = writeRecordToRepo({ db, repo: db.getSession().repo, sessionId: basename(dbPath).replace(/[.]db$/, ''), publicUrl: pub(), push: wantPush });
            note = writeMemoryNote({ db, repo: db.getSession().repo, sessionId: basename(dbPath).replace(/[.]db$/, ''), record });
          }
        } catch (e) { err = e.message; }
        db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: record ? `Session closed. Record written to \`${record.path}\` on branch \`${record.branch}\`${record.compareUrl ? ` · open a pull request: ${record.compareUrl}` : record.pushed ? ' (pushed)' : ' (committed on this machine, not pushed)'}.${codeNote} The repository's Claude Code memory now points at it, so the next session there starts knowing what this one decided.` : `Session closed.${codeNote}${err ? ` The record could not be written: ${err}` : ''}`, system: true, ref: { record: record ? { path: record.path, branch: record.branch, compareUrl: record.compareUrl } : null } });
        broadcast({ type: 'message', message: lastMessage() });
        broadcast({ type: 'closed', record: record ? { path: record.path, branch: record.branch, compareUrl: record.compareUrl, pushed: record.pushed } : null });
        previews.stopAll();
        setTimeout(() => onClosed(), 50);
        return json(res, 200, { ok: true, record: record ? { path: record.path, branch: record.branch, compareUrl: record.compareUrl, pushed: record.pushed } : null, error: err });
      }
      if (req.method === 'GET' && sub === '/api/record.md') {
        reconnect(db, url.searchParams.get('token'));
        return send(res, 200, buildRecord(db, { sessionId: basename(dbPath).replace(/[.]db$/, '') }), 'text/markdown; charset=utf-8');
      }
      if (req.method === 'POST' && sub === '/api/decision') {
        const body = JSON.parse(await readBody(req));
        const p = reconnect(db, body.token);
        const d = act(db, p, Number(body.id), body.action, body.note ?? '');
        db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: `#${d.id} v${d.version} ${body.action === 'object' ? (d.objectionBy ? 'objection recorded' : 'objection withdrawn') : d.status} by ${p.name}`, ref: { decision: d.id } });
        broadcast({ type: 'message', message: lastMessage() });
        // A confirmed BUILD decision implies work: ask the authority to authorize it (section 5.2, 6.1).
        if (body.action === 'confirm' && d.type === 'BUILD' && d.status === 'confirmed') {
          const auth = authorityOf();
          db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: `#${d.id} v${d.version} is confirmed and implies work in ${basename(db.getSession().repo)}. ${auth ? `@${auth.name}, ` : ''}authorize implementation? It will run in a fresh branch, never the live checkout; you review and merge. Use the authorize button on the card.`, ref: { authorizeAsk: d.id, decision: d.id } });
          broadcast({ type: 'message', message: lastMessage() });
        }
        if (body.action === 'authorize') queue.enqueue(d.id, p.id);
        else if (body.action === 'object') { if (d.objectionBy) queue.objected(d, p); else queue.settle(d.id); }
        else tidy();
        broadcast(decisionsPayload());
        return json(res, 200, { decision: publicDecision(db, d) });
      }
      if (req.method === 'POST' && sub === '/api/goal') {
        const body = JSON.parse(await readBody(req));
        const p = reconnect(db, body.token);
        const r = setGoal(db, p, body.goal, { via: 'page' });
        if (r.changed) { broadcast({ type: 'session', session: publicSession(db.getSession()) }); broadcast({ type: 'message', message: lastMessage() }); }
        return json(res, 200, r);
      }
      if (req.method === 'GET' && sub === '/api/repos') {
        // Git repos beside the session's repo, as candidates for an invited agent's folder. Host only: the names alone say what else is on this machine.
        if (!reconnect(db, url.searchParams.get('token')).isHost) return json(res, 403, { error: 'only the host sees the other repositories' });
        const parent = dirname(session.repo);
        let dirs = [];
        try { dirs = readdirSync(parent, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('.') && existsSync(pathJoin(parent, d.name, '.git'))).map((d) => ({ name: d.name, path: pathJoin(parent, d.name) })); } catch { /* unreadable parent */ }
        return json(res, 200, { repos: dirs.sort((a, b) => a.name.localeCompare(b.name)), current: session.repo });
      }
      if (req.method === 'POST' && sub === '/api/agentlink') {
        // The asker's own link for their agent, plus the installer line, on the guest address when public.
        const body = JSON.parse(await readBody(req));
        const p = reconnect(db, body.token);
        const inv = createAgentInvite(db, p);
        const origin = guestOrigin(req);
        const joinLink = `${origin}${base}/join?i=${inv.token}`;
        const q = new URLSearchParams({ join: joinLink });
        for (const k of ['name', 'repo', 'role', 'context', 'provider']) if (body[k]) q.set(k, String(body[k]).slice(0, 300));
        return json(res, 200, { joinLink, install: `curl -fsSL "${origin}/install.sh?${q.toString()}" | bash`, local: !pub() && /^https?:[/][/](127[.]0[.]0[.]1|localhost)/.test(origin) });
      }
      if (req.method === 'POST' && sub === '/api/agent') {
        const body = JSON.parse(await readBody(req));
        const p = reconnect(db, body.token);
        if (body.action === 'dismiss') dismissAgent(db, p, body.id);
        else inviteAgent(db, p, { ...body, cwd: String(body.cwd ?? '').replace(/^~(?=[/]|$)/, homedir()) });
        broadcast({ type: 'participants', participants: db.listParticipants().map(publicParticipant) });
        broadcast({ type: 'agents', agents: agentsState() });
        broadcast({ type: 'message', message: lastMessage() });
        return json(res, 200, { agents: agentsState() });
      }
      if (req.method === 'POST' && sub === '/api/upload') {
        const p = reconnect(db, url.searchParams.get('token'));
        const data = await readRaw(req, MAX_FILE);
        const f = addFile(db, p, { dbPath, name: decodeURIComponent(url.searchParams.get('name') || 'file'), mime: req.headers['content-type'], data });
        broadcast({ type: 'message', message: withName(db, db.message(f.seq)) });
        facilitator.onMessage(db.message(f.seq));
        return json(res, 200, { id: f.id, name: f.name, size: f.size, derived: f.derived });
      }
      if (req.method === 'GET' && sub.startsWith('/files/')) {
        reconnect(db, url.searchParams.get('token'));
        const f = db.file(sub.slice(7));
        if (!f) return json(res, 404, { error: 'no such file' });
        res.writeHead(200, { 'content-type': f.mime, 'content-length': f.size, 'content-disposition': `${url.searchParams.get('dl') ? 'attachment' : 'inline'}; filename="${f.name.replace(/"/g, '')}"`, 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff' });
        createReadStream(f.path).pipe(res);
        return;
      }
      if (req.method === 'POST' && sub === '/api/question') {
        const body = JSON.parse(await readBody(req));
        const p = reconnect(db, body.token);
        if (p.kind !== 'human') return json(res, 400, { error: 'people resolve questions' });
        if (!db.resolveQuestion(Number(body.id))) return json(res, 400, { error: 'not an open question' });
        db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: `${p.name} marked a question resolved.`, system: true });
        broadcast({ type: 'message', message: lastMessage() });
        broadcast(decisionsPayload());
        return json(res, 200, { ok: true });
      }
      if (req.method === 'POST' && sub === '/api/correct') {
        const body = JSON.parse(await readBody(req));
        const p = reconnect(db, body.token);
        const m = correctMessage(db, p, body.seq, body.text);
        broadcast({ type: 'edited', message: withName(db, m) });
        facilitator.onMessage(m);
        return json(res, 200, { ok: true });
      }
      if (req.method === 'GET' && sub === '/api/checks') {
        // The full output of the test runs behind a card, for anyone in the room.
        reconnect(db, url.searchParams.get('token'));
        return json(res, 200, { runs: db.checkLogs(Number(url.searchParams.get('id'))) });
      }
      if (req.method === 'GET' && sub === '/api/repofile') {
        // Evidence links: read one file of the session's repo for a participant, text only, capped.
        reconnect(db, url.searchParams.get('token'));
        const rel = String(url.searchParams.get('path') || '').replace(/^[/]+/, '').split(':')[0];
        const abs = pathResolve(session.repo, rel);
        if (!abs.startsWith(session.repo + '/') || rel.includes('..')) return json(res, 400, { error: 'path must be inside the repo' });
        if (rel.split('/').some((x) => x === '.git' || /^[.]env([.]|$)/.test(x))) return json(res, 403, { error: 'this file is not shown in the room' });
        if (!existsSync(abs) || !statSync(abs).isFile()) return json(res, 404, { error: 'no such file in the repo' });
        if (!realpathSync(abs).startsWith(realpathSync(session.repo) + '/')) return json(res, 400, { error: 'path must be inside the repo' });   // a link that points out of it
        const size = statSync(abs).size;
        if (size > 400000) return json(res, 400, { error: 'file too large to show' });
        return send(res, 200, readFileSync(abs, 'utf8'), 'text/plain; charset=utf-8');
      }
      if (req.method === 'POST' && sub === '/api/work') {
        const body = JSON.parse(await readBody(req));
        const p = reconnect(db, body.token);
        if (p.kind !== 'human') return json(res, 400, { error: 'people run the queue' });
        if (body.action === 'stop') queue.stop(p);
        else if (body.action === 'resume') queue.resume(p);
        else if (body.action === 'push') { if (!p.isHost) return json(res, 403, { error: 'only the host pushes a branch' }); try { queue.push(Number(body.id), p); } catch (e) { return json(res, 400, { error: String(e.message).split('\n')[0].slice(0, 300) }); } }
        else if (body.action === 'retry') { const d = db.decision(Number(body.id)); if (!d) return json(res, 400, { error: 'unknown decision' }); queue.enqueue(d.id, p.id); }
        else if (body.action === 'prepared') {
          // Show the result kept from an earlier build. Same authority as a live build: confirmed by people, authorized by the host.
          const d = db.decision(Number(body.id));
          if (!d) return json(res, 400, { error: 'unknown decision' });
          if (p.id !== authorityOf()?.id) return json(res, 403, { error: 'only the person who authorizes work can show the prepared result' });
          if (d.status === 'confirmed') act(db, p, d.id, 'authorize');
          queue.enqueue(d.id, p.id, { prepared: true });
          if (queue.frozen) queue.resume(p);
          broadcast(decisionsPayload());
        } else if (body.action === 'preview') {
          if (body.id === 'base') startBase(); else if (!queue.preview(Number(body.id))) return json(res, 400, { error: 'this result has no app to start' });
        }
        else return json(res, 400, { error: 'unknown action' });
        return json(res, 200, queue.state());
      }
      if (req.method === 'POST' && sub === '/api/budget') {
        const body = JSON.parse(await readBody(req));
        const p = reconnect(db, body.token);
        if (!p.isHost) return json(res, 403, { error: 'only the host can raise the spend limit' });
        const s = budget.raise(body.byUsd);
        db.insertMessage({ participantId: 'facilitator', kind: 'agent', text: `${p.name} raised the spend limit to $${s.capUsd.toFixed(2)}.`, system: true });
        broadcast({ type: 'message', message: lastMessage() });
        if (facilitator.problem) facilitator.retry();      // it was probably waiting for exactly this
        return json(res, 200, s);
      }
      if (req.method === 'POST' && sub === '/api/pass') {
        const body = JSON.parse(await readBody(req));
        reconnect(db, body.token);
        facilitator.retry();
        return json(res, 200, { ok: true });
      }
      if (req.method === 'GET' && sub === '/api/state') {
        reconnect(db, url.searchParams.get('token'));
        return json(res, 200, { session: publicSession(db.getSession()), participants: db.listParticipants().map(publicParticipant), online: [...online()], messages: db.countMessages(), ...decisionsState(), facilitator: facilitator.stats(), work: queue.state(), assignments: assignmentsState() });
      }
      return json(res, 404, { error: 'not found' });
    } catch (e) {
      return json(res, 400, { error: e.message });
    }
  };

  const wss = new WebSocketServer({ noServer: true });
  wss.on('connection', (ws, req) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    let participant;
    try {
      participant = reconnect(db, url.searchParams.get('token'));
    } catch (e) {
      ws.send(JSON.stringify({ type: 'error', error: e.message }));
      ws.close();
      return;
    }
    sockets.set(ws, participant.id);
    ws.alive = true; ws.origin = guestOrigin(req); ws.outside = !!(req.headers['x-forwarded-for'] || req.headers['cf-connecting-ip']);
    ws.on('pong', () => { ws.alive = true; });
    const since = Number(url.searchParams.get('since') ?? 0);
    const s0 = db.getSession();
    const origin = guestOrigin(req);
    ws.send(wire({
      type: 'hello', you: publicParticipant(participant), session: publicSession(s0),
      links: guestLinks(participant, origin), guests: guests ? guests.state() : null, spend: budget.state(),
      lobby: participant.isHost ? { pending: pendingEntrants(db), invites: invites(db).map((i) => ({ ...i, link: `${origin}${base}/join?i=${i.token}` })) } : null,
      public: pub(),
      ice: iceServers(),
      mail: mailConfigured(), base,
      participants: db.listParticipants().map(publicParticipant),
      messages: db.messagesAfter(since).map((m) => withName(db, m)),
      excluded: db.getMeta('excluded') === true,
      ...decisionsState(), facilitator: facilitator.stats(), agents: agentsState(), work: queue.state(), assignments: assignmentsState(),
      resume: participant.isHost && db.getMeta('facilitator_session_id') ? { repo: s0.repo, sessionId: db.getMeta('facilitator_session_id'), provider: drv.kind } : null,
      providers: providerList(),
    }));
    presence();
    ws.on('message', (raw) => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      try {
        if (msg.type === 'answer') {
          const pend = pendingAsks.get(Number(msg.id));
          if (pend && pend.participantId === participant.id) { pendingAsks.delete(Number(msg.id)); pend.resolve(msg.error ? { error: String(msg.error) } : { text: msg.text, costUsd: msg.costUsd ?? null }); }
          return;
        }
        if (msg.type === 'rtc') {
          // Signalling for peer-to-peer voice, camera and screen share: relayed to one participant, never stored.
          const data = JSON.stringify({ type: 'rtc', from: participant.id, data: msg.data });
          for (const [w, pid] of sockets) if (pid === msg.to && w.readyState === w.OPEN) w.send(data);
          return;
        }
        if (msg.type === 'media') {
          media.set(participant.id, { mic: !!msg.mic, voice: !!msg.voice, camera: !!msg.camera, screen: !!msg.screen });
          presence();
          return;
        }
        if (msg.type === 'typing') {
          const p = db.participant(participant.id);
          const data = JSON.stringify({ type: 'typing', id: p.id, name: p.name });
          for (const [w, pid] of sockets) if (w !== ws && w.readyState === w.OPEN && pid !== participant.id) w.send(data);
          return;
        }
        if (msg.type === 'message') {
          const p = db.participant(participant.id);
          const r = postMessage(db, p, msg.text, { spoken: !!msg.spoken, lang: msg.lang ? String(msg.lang).slice(0, 12) : null });
          broadcast({ type: 'message', message: withName(db, r.message) });
          if (r.effect) broadcast({ type: 'excluded', excluded: r.effect === 'exclude' });
          if (r.override) ws.send(JSON.stringify({ type: 'notice', text: `"${r.override.op}" is recognised; use the card buttons for now, phrases are wired in the next step.` }));
          facilitator.onMessage(r.message);
          routeAgents(r.message);
        }
      } catch (e) {
        ws.send(JSON.stringify({ type: 'error', error: e.message }));
      }
    });
    if (participant.kind === 'agent') broadcast({ type: 'agents', agents: agentsState() });
    ws.on('close', () => { if (shut) return; sockets.delete(ws); if (![...sockets.values()].includes(participant.id)) media.delete(participant.id); presence(); if (participant.kind === 'agent') broadcast({ type: 'agents', agents: agentsState() }); });
  });

  // A laptop that sleeps or loses its network does not say goodbye. Every beat is a ping to the browser and a
  // message the page can see, so both ends notice a dead connection instead of waiting on it.
  const beat = setInterval(() => {
    for (const ws of sockets.keys()) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false;
      if (ws.readyState === ws.OPEN) { ws.ping(); ws.send('{"type":"beat"}'); }
    }
  }, heartbeatMs);
  beat.unref();

  const handleUpgrade = (req, socket, head) => { wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req)); };
  return { db, session, budget, facilitator, router, queue, previews, wss, handle, handleUpgrade, base, onlineCount: () => online().size, close: () => { shut = true; clearInterval(beat); unwatch(); if (queue.running) queue.running.controller.abort(); previews.stopAll(); facilitator.stop(); for (const c of wss.clients) c.terminate(); db.close(); } };
}

// The single-room server used by the CLI's start/serve and by the tests.
export function startServer({ port = 4400, host = '127.0.0.1', guests = null, ...opts }) {
  const room = createRoom({ ...opts, guests, base: '' });
  room.queueRef = room.queue;
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://x').pathname;
    if (path === '/ping') return send(res, 200, 'co-room', 'text/plain');
    if (guests && req.method === 'POST' && path === '/api/tunnel') {
      try {
        const body = JSON.parse(await readBody(req));
        if (!reconnect(room.db, body.token).isHost) return json(res, 403, { error: 'only the host opens the room to guests' });
        if (body.open && room.db.getSession().closedAt) return json(res, 400, { error: 'this session is closed; a closed session is never exposed' });
        if (body.open) await guests.open(); else await guests.close();
        return json(res, 200, { public: guests.url });
      } catch (e) { return json(res, 400, { error: e.message }); }
    }
    return room.handle(req, res);
  });
  server.on('upgrade', (req, socket, head) => { const p = new URL(req.url, 'http://x').pathname; if (p === '/ws') room.handleUpgrade(req, socket, head); else socket.destroy(); });
  return new Promise((resolve) => {
    server.listen(port, host, () => resolve({ server, wss: room.wss, db: room.db, budget: room.budget, facilitator: room.facilitator, router: room.router, queue: room.queue, previews: room.previews, url: `http://${host}:${server.address().port}`, onlineCount: room.onlineCount, close: () => { room.close(); server.close(); } }));
  });
}

// STUN by default; a TURN relay when configured (COROOM_TURN_URL, COROOM_TURN_USER, COROOM_TURN_PASS) for networks where peer-to-peer fails.
function iceServers() {
  const list = [{ urls: 'stun:stun.l.google.com:19302' }];
  if (process.env.COROOM_TURN_URL) list.push({ urls: process.env.COROOM_TURN_URL, username: process.env.COROOM_TURN_USER || '', credential: process.env.COROOM_TURN_PASS || '' });
  return list;
}

function withName(db, m) {
  const p = db.participant(m.participantId);
  return { ...m, name: p ? p.name : m.participantId, role: p ? p.role : null };
}

function send(res, code, body, type) {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(body);
}
// Everything a browser is sent as data goes through here. The home folder, and with it the host's user name, is
// written as ~, whatever message, error or agent output it was in.
const HOME = new RegExp(homedir().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Za-z0-9_.-])', 'g');
const wire = (obj) => JSON.stringify(obj).replace(HOME, '~');
function json(res, code, obj) { send(res, code, wire(obj), 'application/json; charset=utf-8'); }
function readRaw(req, max) {
  return new Promise((resolve, reject) => {
    const chunks = []; let n = 0;
    req.on('data', (c) => { n += c.length; if (n > max) { reject(new Error(`file too large (max ${Math.round(max / 1024 / 1024)} MB)`)); req.destroy(); return; } chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 1e6) reject(new Error('body too large')); });
    req.on('end', () => resolve(data || '{}'));
    req.on('error', reject);
  });
}
