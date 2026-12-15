// The app's front door: pick a repo, start a session, or continue one. Host's console; owner-only.
// Template literal: no backslashes in the script (see page.js).
export function homeHtml() {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%231d4ed8'/%3E%3Cpath d='M12 16h26a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H24l-8 7v-7h-4a6 6 0 0 1-6-6V22a6 6 0 0 1 6-6z' fill='%23fff'/%3E%3Cpath d='M30 28h22a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6h-2v6l-7-6H30a6 6 0 0 1-6-6V34a6 6 0 0 1 6-6z' fill='%237ea6f5' stroke='%231d4ed8' stroke-width='3'/%3E%3C/svg%3E">
<title>Co-work control center</title>
<style>
:root{--bg:#f7f6f3;--fg:#1c1917;--muted:#6b665f;--line:#e2ded7;--card:#fff;--info:#1d4ed8;--bad:#b91c1c;--ok:#15803d;--warn:#b45309;--excl:#fdf1c7}
@media(prefers-color-scheme:dark){:root{--bg:#1a1917;--fg:#f4f2ee;--muted:#a39d94;--line:#3d3934;--card:#262320;--excl:#3d3520}}
*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,sans-serif}
header{background:var(--card);border-bottom:1px solid var(--line);padding:12px 20px;display:flex;align-items:center;gap:16px;flex-wrap:wrap}
header h1{font-size:18px;margin:0;flex:1}
main{max-width:1100px;margin:0 auto;padding:20px;display:grid;grid-template-columns:minmax(320px,2fr) minmax(320px,3fr);gap:20px}
@media(max-width:800px){main{grid-template-columns:1fr}}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px}
h2{font-size:15px;margin:0 0 10px}.meta{color:var(--muted);font-size:13px}code{font-family:ui-monospace,monospace;font-size:13px}
label{display:block;font-size:13px;color:var(--muted);margin:10px 0 4px}
input,select,textarea{width:100%;padding:8px;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--fg);font:inherit}
button{padding:8px 14px;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--fg);cursor:pointer;font:inherit;font-size:14px}
button.primary{background:var(--info);color:#fff;border-color:var(--info)}button.sm{padding:3px 9px;font-size:12px}
.sess{border:1px solid var(--line);border-left-width:4px;border-radius:8px;padding:10px 12px;margin-bottom:8px;background:var(--bg)}
.sess.open{border-left-color:var(--ok)}.sess.closed{border-left-color:var(--line);opacity:.8}.sess .g{font-weight:600}.sess .row{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;align-items:center}
.pill{display:inline-flex;align-items:center;gap:6px;padding:2px 10px;border-radius:12px;font-size:12px;border:1px solid var(--warn);color:var(--warn)}.pill.local{border-color:var(--line);color:var(--muted)}
.col{display:flex;flex-direction:column;gap:20px;min-width:0}
.app{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--line)}.app:first-child{border-top:0;padding-top:0}.app .n{flex:1;min-width:0}.app .n b{display:block}
.dot{width:9px;height:9px;border-radius:50%;background:var(--line);flex:none}.dot.ready{background:var(--ok)}.dot.starting{background:var(--warn)}.dot.failed{background:var(--bad)}
.err{color:var(--bad);font-size:13px}.ok{color:var(--ok);font-size:13px}
</style></head><body>
<header><h1>Co-work control center</h1><span id="access" class="pill local">local only</span><button id="tunnelBtn" class="sm">Open to guests</button><span id="tunnelNote" class="meta"></span></header>
<main>
  <div class="col">
  <section class="card">
    <h2>Start a room</h2>
    <label>Repository (its Claude Code will be the facilitator)</label>
    <select id="repo"></select>
    <label>Goal, one line (optional; the facilitator asks if empty)</label>
    <input id="goal" placeholder="What is this session for?">
    <label>Who confirms decisions</label>
    <select id="policy"><option value="any">any person other than the proposer (host authorizes work)</option><option value="all">everyone present</option><option value="named">a named person (set in the room)</option></select>
    <label>Continue from</label>
    <select id="from"><option value="">nothing, a fresh session</option></select>
    <label><input type="checkbox" id="quiet" style="width:auto"> quiet facilitator: cards and answers only</label>
    <div style="margin-top:14px;display:flex;gap:10px;align-items:center"><button class="primary" id="startBtn">Start room</button><span id="startNote" class="err"></span></div>
  </section>
  <section class="card">
    <h2>Apps</h2>
    <div id="apps" class="meta">loading…</div>
    <div id="appNote" class="err"></div>
  </section>
  </div>
  <section class="card">
    <h2>Rooms</h2>
    <div id="sessions" class="meta">loading…</div>
  </section>
</main>
<script>
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let fast = null;
async function load() {
  const r = await fetch('/api/home', { cache: 'no-store' });
  if (r.status === 403) { document.body.innerHTML = '<main><section class="card"><h2>Owner only</h2><p class="meta">This console belongs to the person running the app. Open it from the link printed in the terminal, or on the machine itself.</p></section></main>'; return; }
  const j = await r.json();
  const keep = { repo: $('#repo').value, from: $('#from').value };
  const withApp = j.repos.filter((x) => x.hasApp);
  $('#apps').innerHTML = withApp.length ? withApp.map((x) => { const a = x.app; const st = a ? a.status : 'stopped'; const on = st === 'ready' || st === 'starting'; return '<div class="app"><span class="dot ' + esc(st) + '"></span><div class="n"><b>' + esc(x.name) + '</b><span class="meta">' + (st === 'ready' ? 'running at ' + esc(a.url) : st === 'starting' ? 'starting…' : st === 'failed' ? 'failed: ' + esc(a.reason || '') : 'not running') + '</span></div>' + (st === 'ready' ? '<a href="' + esc(a.url) + '" target="_blank"><button class="sm primary">Open</button></a>' : '') + '<button class="sm" data-app="' + esc(x.path) + '" data-act="' + (on ? 'stop' : 'start') + '">' + (on ? 'Stop' : 'Launch') + '</button><button class="sm" data-room="' + esc(x.path) + '">Room on it</button></div>'; }).join('') : 'No repository here declares an app. Add a preview command to its .coroom.json.';
  clearTimeout(fast); if (withApp.some((x) => x.app && x.app.status === 'starting')) fast = setTimeout(load, 1500);
  $('#repo').innerHTML = j.repos.map((x) => '<option value="' + esc(x.path) + '">' + esc(x.name) + ' <span class="meta">(' + esc(x.path) + ')</span></option>').join('');
  $('#from').innerHTML = '<option value="">nothing, a fresh session</option>' + j.sessions.map((s) => '<option value="' + esc(s.id) + '">' + esc(s.goal || '(no goal)') + ' · ' + esc(s.repoName) + ' · ' + new Date(s.createdAt).toLocaleDateString() + '</option>').join('');
  $('#sessions').innerHTML = j.sessions.length ? j.sessions.map((s) => '<div class="sess ' + (s.closedAt ? 'closed' : 'open') + '"><div class="g">' + esc(s.goal || '(no goal yet)') + '</div><div class="meta">' + esc(s.repoName) + ' · ' + new Date(s.createdAt).toLocaleString() + ' · ' + (s.people.join(', ') || 'nobody joined') + ' · ' + s.messages + ' messages · ' + s.decisions + ' decisions' + (s.closedAt ? ' · <b>closed</b>' : (s.online ? ' · <b>' + s.online + ' online</b>' : '')) + '</div><div class="row">' + (s.closedAt ? '<button class="sm" data-reopen="' + esc(s.id) + '">Reopen</button>' : '<a href="' + esc(s.hostUrl) + '"><button class="sm primary">Enter as host</button></a>') + '<button class="sm" data-from="' + esc(s.id) + '">New session from this</button><a class="meta" href="' + esc(s.base) + '/transcript.txt" target="_blank">transcript</a></div></div>').join('') : 'none yet';
  if (keep.repo) $('#repo').value = keep.repo; if (keep.from) $('#from').value = keep.from;
  document.querySelectorAll('[data-app]').forEach((b) => b.onclick = async () => { $('#appNote').textContent = ''; b.disabled = true; const r = await fetch('/api/apps', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ repo: b.dataset.app, action: b.dataset.act }) }); if (!r.ok) $('#appNote').textContent = (await r.json()).error; load(); });
  document.querySelectorAll('[data-room]').forEach((b) => b.onclick = () => { $('#repo').value = b.dataset.room; $('#goal').focus(); window.scrollTo(0, 0); });
  $('#access').className = 'pill' + (j.public ? '' : ' local'); $('#access').textContent = j.public ? 'public · guests are let in by hosts' : 'local only'; $('#access').title = j.public || '';
  $('#tunnelBtn').textContent = j.public ? 'Close to guests' : 'Open to guests';
  document.querySelectorAll('[data-reopen]').forEach((b) => b.onclick = async () => { await fetch('/api/sessions/' + b.dataset.reopen + '/reopen', { method: 'POST' }); load(); });
  document.querySelectorAll('[data-from]').forEach((b) => b.onclick = () => { $('#from').value = b.dataset.from; const s = j.sessions.find((x) => x.id === b.dataset.from); if (s) $('#repo').value = s.repo; window.scrollTo(0, 0); });
}
$('#startBtn').onclick = async () => {
  $('#startNote').textContent = '';
  const r = await fetch('/api/sessions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ repo: $('#repo').value, goal: $('#goal').value, policy: $('#policy').value, from: $('#from').value, quiet: $('#quiet').checked }) });
  const j = await r.json();
  if (!r.ok) { $('#startNote').textContent = j.error; return; }
  location.href = j.hostUrl;
};
$('#tunnelBtn').onclick = async () => {
  $('#tunnelBtn').disabled = true; $('#tunnelNote').textContent = 'working… (opening can take a minute)';
  try { const r = await fetch('/api/tunnel', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ open: $('#tunnelBtn').textContent.indexOf('Open') === 0 }) }); const j = await r.json(); $('#tunnelNote').textContent = r.ok ? (j.public ? 'guests can now be invited at ' + j.public : 'closed') : j.error; }
  finally { $('#tunnelBtn').disabled = false; load(); }
};
load();
setInterval(load, 15000);
</script></body></html>`;
}
