import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { prepare } from '../interview/seed.js';
import { openSession, join as joinRoom } from '../src/session.js';
import { plan, rooms, targets, wipe } from '../interview/wipe.js';

// The wipe runs here against a scratch copy of the folders it works in, with neighbours that must survive.
const A = 'interview-20260101-100000', B = 'interview-20260101-100001';
const S1 = '11111111-1111-4111-8111-111111111111', S2 = '22222222-2222-4222-8222-222222222222';
const put = (path, text = 'x') => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, text); return path; };
const slug = (p) => p.replace(/[^A-Za-z0-9]/g, '-');
const none = { isRunning: () => [] };

function scratch() {
  const base = mkdtempSync(join(tmpdir(), 'wipe-')), where = { root: join(base, 'coroom'), claude: join(base, 'claude'), tmp: join(base, 'tmp') };
  const made = {};
  for (const [id, sid] of [[A, S1], [B, S2]]) {
    const run = prepare({ root: where.root, id });
    const { db, session } = openSession(run.dbPath); joinRoom(db, { hostToken: session.hostToken, name: `Person of ${id}` }); db.close();
    const wt = join(where.root, 'worktrees', id, '1-v1');
    put(join(where.root, 'sessions', `${id}-files`, 'cv.pdf')); put(join(wt, 'src/a.js'));
    const tr = join(where.claude, 'projects', slug(wt)); put(join(tr, `${sid}.jsonl`), JSON.stringify({ type: 'user', cwd: wt }) + '\n');
    const fr = join(where.claude, 'projects', slug(run.repo)); put(join(fr, `${sid}.jsonl`), JSON.stringify({ type: 'user', cwd: run.repo }) + '\n');
    put(join(where.claude, 'file-history', sid, 'v1')); mkdirSync(join(where.claude, 'session-env', sid), { recursive: true }); mkdirSync(join(where.tmp, slug(wt), sid), { recursive: true });
    made[id] = { run, wt, tr, fr };
  }
  const keep = [put(join(where.root, 'owner-token')), put(join(where.root, 'sessions', 'client-project-20260101-100000.db')), put(join(where.root, 'sessions', `${A}.db.backup`)), put(join(where.claude, 'projects', '-home-me-other', `${S1}.jsonl`), '{"cwd":"/home/me/other"}\n'), put(join(where.claude, 'file-history', '33333333-3333-4333-8333-333333333333', 'v1'))];
  return { base, where, made, keep, clean: () => rmSync(base, { recursive: true }) };
}

test('wipe: everything of one room goes, with the person\'s name; the next room and everything else stays', () => {
  const s = scratch();
  try {
    assert.deepEqual(rooms(s.where), [A, B]);
    const p = plan([A], s.where, none);
    assert.deepEqual(p[0].who.names, [`Person of ${A}`]);
    assert.ok(p[0].targets.every((t) => t.proof)); assert.equal(new Set(p[0].targets.map((t) => t.kind)).size, 8);
    const before = targets(B, s.where).length;
    assert.ok(existsSync(s.made[A].wt), 'planning deletes nothing');
    wipe(p, s.where);
    assert.deepEqual(targets(A, s.where), []); assert.deepEqual(rooms(s.where), [B]);
    for (const d of ['file-history', 'session-env']) { assert.ok(!existsSync(join(s.where.claude, d, S1))); assert.ok(existsSync(join(s.where.claude, d, S2))); }
    for (const f of [...s.keep, s.made[B].wt, s.made[B].run.dbPath, s.made[B].tr]) assert.ok(existsSync(f), `${f} stays`);
    assert.equal(targets(B, s.where).length, before);
  } finally { s.clean(); }
});

test('wipe: refuses anything it cannot prove, before deleting anything', () => {
  const refused = (why, change, opts = none) => {
    const s = scratch();
    try { change(s); assert.throws(() => plan([B, A], s.where, opts), why); assert.ok(existsSync(s.made[B].run.dbPath) && existsSync(s.made[B].wt), 'the other room is untouched too'); } finally { s.clean(); }
  };
  refused(/is a link to somewhere else/, ({ where, base }) => { const real = join(where.root, 'worktrees', A); renameSync(real, join(base, 'elsewhere')); symlinkSync(join(base, 'elsewhere'), real); });
  refused(/ran in \/home\/me\/work/, ({ made }) => put(join(made[A].tr, `${S2}.jsonl`), '{"cwd":"/home/me/work"}\n'));
  refused(/no transcript in it says where it ran/, ({ made }) => put(join(made[A].fr, `${S1}.jsonl`), '{"type":"user"}\n'));
  refused(/is not a session of this room's agents/, ({ where, made }) => mkdirSync(join(where.tmp, slug(made[A].wt), S2 + 'x'), { recursive: true }));
  refused(/still running \(process 77\)/, () => {}, { isRunning: (id) => (id === A ? ['77'] : []) });
  const s = scratch();
  try { for (const id of ['', '..', 'interview-', 'client-project-20260101-100000', `${A}/..`, 'interview-20260101-10000*']) assert.throws(() => targets(id, s.where), /not the id of an interview room/); } finally { s.clean(); }
});
