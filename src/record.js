import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { homedir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { createWorktree, removeWorktree, worktreeRoot } from './executor.js';
import { verdictLine } from './verify.js';

// The session record (section 7). On close the room writes one Markdown file into the repository,
// on a branch like any other room work, so the record travels with the code and enters it through a
// merge. It also leaves a short note in the repo's own Claude Code memory, so the next session anyone
// opens in that folder, in a terminal or in a room, starts knowing what this one concluded.

export function buildRecord(db, { sessionId, publicUrl = null } = {}) {
  const s = db.getSession();
  const people = db.listParticipants();
  const name = (id) => people.find((p) => p.id === id)?.name ?? id ?? '?';
  const agents = db.listAgents();
  const decisions = db.listDecisions();
  const reviews = db.listReviews();
  const work = db.listWork();
  const board = db.listBoard();
  const now = board.find((c) => c.key === 'now');
  const questions = db.openQuestions();
  const files = db.listFiles().filter((f) => !f.derived_from && !f.excluded);
  const passes = db.passStats();
  const fmt = (t) => (t ? new Date(t).toISOString().replace('T', ' ').slice(0, 16) + ' UTC' : '');
  const votesFor = (d) => { const v = reviews.filter((r) => r.decision_id === d.id); if (!v.length) return ''; const c = { yes: 0, no: 0, unsure: 0 }; for (const r of v) c[r.vote] = (c[r.vote] || 0) + 1; return ` · review: ${c.yes} yes, ${c.no} no, ${c.unsure} unsure`; };
  const line = (d) => {
    const w = work.filter((x) => x.decisionId === d.id && ['completed', 'simulated'].includes(x.status)).pop();
    const a = w && w.artifacts ? w.artifacts : null;
    const ev = d.evidence || {};
    return `- **#${d.id} v${d.version}** (${d.type}, ${d.status}${d.carriedOver ? ', carried over' : ''}) ${d.text}\n  proposed by ${name(d.proposerId)}${(ev.supporters || []).length ? `; agreed by ${ev.supporters.map((x) => name(x.participantId)).join(', ')}` : ''}${d.objectionBy ? `; objection by ${name(d.objectionBy)}` : ''}${votesFor(d)}${a && a.branch ? `\n  implemented on branch \`${a.branch}\`${a.compareUrl ? ` · [open a pull request](${a.compareUrl})` : a.pushed ? ' (pushed)' : ' (local branch)'}${verdictLine(a.check) ? `\n  ${verdictLine(a.check)}` : ''}` : ''}`;
  };
  const group = (title, statuses) => { const items = decisions.filter((d) => statuses.includes(d.status)); return items.length ? `\n### ${title}\n\n${items.map(line).join('\n')}\n` : ''; };
  const sect = (k) => (now && now.sections && now.sections[k]) ? String(now.sections[k]).trim() : '';
  return `# Co-work room record: ${s.goal || '(no goal stated)'}

Session \`${sessionId}\` on \`${basename(s.repo)}\`, opened ${fmt(s.createdAt)}${s.closedAt ? `, closed ${fmt(s.closedAt)}` : ''}. Decision policy: ${s.policy}.

## People and agents

${people.filter((p) => p.kind === 'human').map((p) => `- ${p.name}${p.isHost ? ' (host)' : ''}`).join('\n') || '- nobody joined'}
${agents.length ? agents.map((a) => `- @${a.name} (agent${a.remote ? `, remote${a.owner ? ', ' + a.owner + "'s" : ''}` : ''}, ${a.cwd.replace(/^remote:/, '')}): ${a.role}`).join('\n') : ''}
- facilitator: Claude Code in this repository, ${passes.n} passes

## Where it ended

${now ? `- **Discussing:** ${sect('discussing') || '—'}\n- **Options:** ${sect('options').replace(/\n/g, ' / ') || '—'}\n- **Evidence needed:** ${sect('evidence') || '—'}\n- **Agreed:** ${sect('agreed') || 'nothing yet'}` : '_the facilitator published no summary_'}

## Decisions
${group('Implemented', ['implemented', 'simulated'])}${group('Decided (confirmed by people)', ['confirmed', 'authorized'])}${group('Agreed, not yet confirmed', ['agreed', 'reopened'])}${group('Proposed only', ['proposed'])}${group('Parked or rejected', ['parked', 'rejected'])}${decisions.length ? '' : '\n_none_\n'}
## Still open

${questions.length ? questions.map((q) => `- ${q.text}${q.raised_by ? ` (raised by ${name(q.raised_by)})` : ''}`).join('\n') : '_nothing_'}

## Board

${board.filter((c) => c.key !== 'now').map((c) => `### ${c.title} (${c.kind})\n\n${c.kind === 'diagram' ? '```mermaid\n' + c.body + '\n```' : c.body}${(c.links || []).length ? '\n\nSources: ' + c.links.map((l) => '`' + l.path + '`').join(', ') : ''}`).join('\n\n') || '_no cards_'}

## Files shared

${files.length ? files.map((f) => `- ${f.name} (${f.mime}, ${f.size} bytes)`).join('\n') : '_none_'}

## Work

${work.length ? work.map((w) => `- #${w.decisionId} v${w.version}: ${w.status}${w.costUsd != null ? `, $${Number(w.costUsd).toFixed(2)}` : ''}${w.artifacts && w.artifacts.branch ? `, \`${w.artifacts.branch}\`` : ''}`).join('\n') : '_none_'}

---
_The full transcript, the board history and the agents' memory files live with the session on the host's machine (\`~/.coroom/sessions/${sessionId}*\`); this record is what the repository keeps. Written by the co-work room._
`;
}

const git = (cwd, args) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

// Writes docs/coroom/<sessionId>.md on a branch of the repo, commits, pushes when it can, removes the worktree.
// push: the host's choice when closing. The record is always committed on its own branch; it leaves the machine only when asked.
export function writeRecordToRepo({ db, repo, sessionId, root = worktreeRoot(), publicUrl = null, push = false }) {
  const md = buildRecord(db, { sessionId, publicUrl });
  const n = (db.getMeta('record_count') || 0) + 1;
  const wt = createWorktree({ repo, sessionId, decisionId: 'record', version: n, root });
  const rel = join('docs', 'coroom', `${sessionId}.md`);
  mkdirSync(join(wt.dir, 'docs', 'coroom'), { recursive: true });
  writeFileSync(join(wt.dir, rel), md);
  const id = { name: (() => { try { return git(wt.liveRepo, ['config', 'user.name']); } catch { return 'co-work room'; } })() || 'co-work room', email: (() => { try { return git(wt.liveRepo, ['config', 'user.email']); } catch { return 'coroom@localhost'; } })() || 'coroom@localhost' };
  git(wt.dir, ['add', '-A']);
  git(wt.dir, ['-c', `user.name=${id.name}`, '-c', `user.email=${id.email}`, 'commit', '-q', '-m', `room: session record ${sessionId}`]);
  let pushed = false, compareUrl = null;
  if (push) try {
    git(wt.dir, ['push', '-q', '-u', 'origin', wt.branch]); pushed = true;
    const url = git(wt.liveRepo, ['remote', 'get-url', 'origin']);
    const m = url.match(/github\.com[:/]([^/]+)\/([^/.]+)(?:\.git)?$/);
    if (m) compareUrl = `https://github.com/${m[1]}/${m[2]}/compare/${encodeURIComponent(wt.branch)}?expand=1`;
  } catch { /* no remote or no credentials: the branch is local */ }
  removeWorktree({ repo, dir: wt.dir, root });
  db.setMeta('record_count', n);
  return { path: rel, branch: wt.branch, pushed, compareUrl, markdown: md };
}

// A short note in the repo's Claude Code memory (the notes every session in that folder loads), pointing at the record.
export function memoryDirFor(repo, home = homedir()) {
  return join(home, '.claude', 'projects', repo.replace(/\//g, '-'), 'memory');
}

export function writeMemoryNote({ db, repo, sessionId, record, home = homedir() }) {
  const dir = memoryDirFor(repo, home);
  mkdirSync(dir, { recursive: true });
  const s = db.getSession();
  const decisions = db.listDecisions();
  const done = decisions.filter((d) => ['implemented', 'simulated'].includes(d.status));
  const decided = decisions.filter((d) => ['confirmed', 'authorized'].includes(d.status));
  const open = db.openQuestions();
  const file = join(dir, 'coroom-sessions.md');
  if (!existsSync(file)) {
    writeFileSync(file, `---\nname: coroom-sessions\ndescription: What co-work room sessions on this repo decided, implemented and left open; one entry per session, newest last\nmetadata:\n  type: project\n---\n\nSessions held in the co-work room on this repository. The full record of each is the Markdown file named below, on a branch (or merged) under docs/coroom/. Read the record before touching what a session decided.\n`);
  }
  const date = new Date().toISOString().slice(0, 10);
  const entry = `\n## ${date} · ${s.goal || '(no goal)'} (${sessionId})\n\nRecord: \`${record.path}\` on branch \`${record.branch}\`${record.compareUrl ? ` (${record.compareUrl})` : ''}.\n${done.length ? `- Implemented: ${done.map((d) => `#${d.id} ${d.text}`).join('; ')}\n` : ''}${decided.length ? `- Decided, not yet implemented: ${decided.map((d) => `#${d.id} ${d.text}`).join('; ')}\n` : ''}${open.length ? `- Still open: ${open.slice(0, 5).map((q) => q.text).join('; ')}\n` : ''}${!done.length && !decided.length && !open.length ? '- Nothing was decided.\n' : ''}`;
  appendFileSync(file, entry);
  const index = join(dir, 'MEMORY.md');
  const pointer = '- [Co-work room sessions](coroom-sessions.md) — what room sessions on this repo decided, implemented and left open; read the record before touching a decided thing';
  const idx = existsSync(index) ? readFileSync(index, 'utf8') : '# Memory index\n\n';
  if (!idx.includes('coroom-sessions.md')) writeFileSync(index, idx.replace(/\s*$/, '\n') + pointer + '\n');
  return { file, index };
}
