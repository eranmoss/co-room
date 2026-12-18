// Browser side. All URLs are relative so the app also works behind a path prefix.
// The server applies the attention rule (src/triage.js): it sends a needsAttention
// flag with each incident and the count in summary.needsAttention.
// Nothing here re-implements the rule.

const byId = (id) => document.getElementById(id);
const board = byId('board');
const errorBox = byId('error');
const tabs = [...document.querySelectorAll('.tab')];
const sorters = [...document.querySelectorAll('.sort')];

let data = { incidents: [], summary: { open: 0, needsAttention: 0, affectedServices: [] }, timeline: [], windowMin: 360 };
let view = location.hash === '#attention' ? 'attention' : 'all';
let selected = null;        // incident id shown in the detail panel
let lastChanged = null;
let sort = { key: 'severity', dir: 1 };

const STATUS_LABEL = { new: 'New', reopened: 'Reopened', resolved: 'Resolved' };
const STATUS_ORDER = { new: 0, reopened: 1, resolved: 2 };
const THRESHOLD = 2;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svg(tag, attrs = {}, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

function ago(min) {
  if (min <= 0) return 'just now';
  if (min < 60) return min + 'm ago';
  const h = Math.floor(min / 60), m = min % 60;
  return h + 'h' + (m ? ' ' + m + 'm' : '') + ' ago';
}

const SORT_VALUE = {
  severity: (i) => i.severity,
  id: (i) => i.id,
  service: (i) => i.service,
  status: (i) => STATUS_ORDER[i.status] ?? 9,
  owner: (i) => (i.owner ? '1' + i.owner : '0'),
  updated: (i) => i.updatedMinAgo,
};

function sorted(list) {
  const value = SORT_VALUE[sort.key];
  return [...list].sort((a, b) => {
    const x = value(a), y = value(b);
    if (x !== y) return (x < y ? -1 : 1) * sort.dir;
    return a.updatedMinAgo - b.updatedMinAgo || a.id.localeCompare(b.id);
  });
}

// ---------- the error-rate timeline ----------

function drawChart() {
  const node = byId('chart');
  const W = 900, H = 270, left = 40, right = 14, top = 34, bottom = 26;
  const span = data.windowMin || 360;
  const points = data.timeline;
  const max = Math.max(4, Math.ceil(Math.max(...points.map((p) => p.rate), 0) / 2) * 2);
  const plotW = W - left - right, plotH = H - top - bottom;
  const x = (minAgo) => left + ((span - minAgo) / span) * plotW;
  const y = (rate) => top + plotH - (rate / max) * plotH;
  const out = [];

  for (let rate = 0; rate <= max; rate += 2) {
    out.push(svg('line', { x1: left, x2: W - right, y1: y(rate), y2: y(rate), class: 'gridline' }));
    out.push(svg('text', { x: left - 8, y: y(rate) + 4, class: 'axis', 'text-anchor': 'end' }, rate + '%'));
  }
  for (let minAgo = span; minAgo >= 0; minAgo -= 60) {
    out.push(svg('text', { x: x(minAgo), y: H - 7, class: 'axis', 'text-anchor': minAgo === 0 ? 'end' : 'middle' }, minAgo === 0 ? 'now' : '-' + minAgo / 60 + 'h'));
  }

  // The selected incident's time on the chart, as shaded bands.
  const chosen = data.incidents.find((incident) => incident.id === selected);
  for (const [start, duration] of chosen?.spikes ?? []) {
    const end = Math.max(0, start - duration);
    out.push(svg('rect', { x: x(start), y: top, width: Math.max(2, x(end) - x(start)), height: plotH, class: 'band' }));
  }

  if (points.length) {
    const line = points.map((p, i) => (i ? 'L' : 'M') + x(p.minAgo).toFixed(1) + ' ' + y(p.rate).toFixed(1)).join(' ');
    out.push(svg('path', { d: line + ' L' + x(0) + ' ' + y(0) + ' L' + x(span) + ' ' + y(0) + ' Z', class: 'area' }));
    out.push(svg('path', { d: line, class: 'rate-line' }));
  }
  out.push(svg('line', { x1: left, x2: W - right, y1: y(THRESHOLD), y2: y(THRESHOLD), class: 'threshold' }));

  // One marker per incident, where it started. Drawn oldest first so newer ones sit on top.
  for (const incident of [...data.incidents].sort((a, b) => b.startedMinAgo - a.startedMinAgo)) {
    const mx = x(incident.startedMinAgo);
    const g = svg('g', { class: 'marker marker-' + incident.status + (incident.id === selected ? ' is-selected' : '') + (incident.needsAttention ? ' is-hot' : ''), tabindex: 0, role: 'button', 'data-id': incident.id, 'aria-label': 'Open ' + incident.id + ': ' + incident.title });
    g.append(
      svg('line', { x1: mx, x2: mx, y1: top - 6, y2: top + plotH, class: 'marker-line' }),
      svg('rect', { x: mx - 19, y: 4, width: 38, height: 20, rx: 3, class: 'marker-pill' }),
      svg('text', { x: mx, y: 18, class: 'marker-text', 'text-anchor': 'middle' }, incident.id.replace('INC-', '')),
      svg('title', {}, incident.id + ' · ' + incident.title + ' · started ' + ago(incident.startedMinAgo)),
    );
    out.push(g);
  }
  node.replaceChildren(...out);
}

// ---------- the incident panel ----------

function actionButton(incident, className) {
  const verb = incident.status === 'resolved' ? 'reopen' : 'resolve';
  const button = el('button', className, verb === 'reopen' ? 'Reopen' : 'Resolve');
  button.type = 'button';
  button.dataset.action = verb;
  button.dataset.id = incident.id;
  button.setAttribute('aria-label', button.textContent + ' ' + incident.id + ': ' + incident.title);
  return button;
}

function statusBadge(incident) {
  const badge = el('span', 'badge badge-' + incident.status, STATUS_LABEL[incident.status] ?? incident.status);
  badge.dataset.role = 'status';
  return badge;
}

function drawDetail() {
  const node = byId('detail');
  const incident = data.incidents.find((i) => i.id === selected);
  if (!incident) {
    node.replaceChildren(el('h2', null, 'Incident'), el('p', 'detail-none', 'Click a marker on the chart, or a row in the queue, to inspect an incident.'));
    return;
  }
  node.dataset.id = incident.id;
  const head = el('div', 'detail-head');
  head.append(el('span', 'card-id', incident.id), el('span', 'sev sev-' + incident.severity, incident.severity.toUpperCase()), statusBadge(incident));
  if (incident.needsAttention) head.append(el('span', 'flag', 'Needs attention'));

  const facts = el('dl', 'facts');
  const fact = (name, value, cls) => { const d = el('div'); d.append(el('dt', null, name), el('dd', cls, value)); facts.append(d); };
  fact('Service', incident.service, 'mono');
  fact('Owner', incident.owner || 'Unacknowledged', incident.owner ? null : 'none');
  fact('Started', ago(incident.startedMinAgo));
  fact('Last update', ago(incident.updatedMinAgo));

  const events = el('ol', 'events');
  for (const event of [...incident.events].sort((a, b) => a.minAgo - b.minAgo)) {
    const li = el('li');
    li.append(el('span', 'event-time', ago(event.minAgo)), el('span', null, event.text));
    events.append(li);
  }

  const foot = el('div', 'detail-foot');
  foot.append(actionButton(incident, 'btn btn-main'));

  node.replaceChildren(head, el('h3', 'detail-title', incident.title), el('p', 'detail-desc', incident.description), facts, events, foot);
}

// ---------- the queue ----------

function row(incident) {
  const li = el('li', 'row card');
  li.dataset.id = incident.id;
  li.dataset.status = incident.status;
  if (incident.needsAttention) li.classList.add('in-attention');
  if (incident.id === selected) li.classList.add('is-selected');
  if (incident.id === lastChanged) li.classList.add('just-changed');

  const what = el('div', 'what');
  const line = el('div', 'what-line');
  line.append(el('span', 'card-id', incident.id));
  if (incident.needsAttention) line.append(el('span', 'flag', 'Needs attention'));
  what.append(line, el('span', 'card-title', incident.title));

  const owner = el('span', incident.owner ? 'owner' : 'owner owner-none');
  if (incident.owner) owner.append(el('span', 'avatar', incident.owner.slice(0, 1)), el('span', null, incident.owner));
  else owner.textContent = 'Unacknowledged';

  li.append(
    el('span', 'sev sev-' + incident.severity, incident.severity.toUpperCase()),
    what,
    el('span', 'service', incident.service),
    statusBadge(incident),
    owner,
    el('span', 'updated', ago(incident.updatedMinAgo)),
    actionButton(incident, 'btn btn-row'),
  );
  return li;
}

function render() {
  const { incidents, summary } = data;
  const attention = incidents.filter((incident) => incident.needsAttention);
  const shown = sorted(view === 'attention' ? attention : incidents);

  // Top row. The Needs attention number is the server's count; the tab count is the queue's length.
  byId('stat-open').textContent = summary.open;
  byId('stat-open-note').textContent = 'of ' + incidents.length + ' in 6h';
  byId('stat-attention').textContent = summary.needsAttention;
  byId('stat-attention-note').textContent = summary.needsAttention ? 'waiting for someone' : 'all clear';
  byId('stat-services').textContent = summary.affectedServices.length;
  byId('services').replaceChildren(...summary.affectedServices.map((name) => el('li', null, name)));
  const now = data.timeline.length ? data.timeline[data.timeline.length - 1].rate : 0;
  byId('stat-rate').textContent = now.toFixed(1) + '%';
  byId('stat-rate-note').textContent = now >= THRESHOLD ? 'above the 2% threshold' : 'below the 2% threshold';
  byId('stat-rate').parentElement.parentElement.classList.toggle('is-bad', now >= THRESHOLD);

  byId('count-all').textContent = incidents.length;
  byId('count-attention').textContent = attention.length;
  for (const tab of tabs) {
    const active = tab.dataset.view === view;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  }
  for (const button of sorters) {
    const active = button.dataset.sort === sort.key;
    button.setAttribute('aria-sort', active ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none');
    button.dataset.dir = active ? (sort.dir === 1 ? 'up' : 'down') : '';
  }
  board.dataset.view = view;
  board.setAttribute('aria-labelledby', 'tab-' + view);
  board.replaceChildren(...shown.map(row));
  byId('empty').hidden = shown.length > 0;

  drawChart();
  drawDetail();
}

function showMeta(meta = {}) {
  const parts = [];
  if (meta.commit) parts.push('commit ' + meta.commit + (meta.modified ? ' + local changes' : ''));
  else parts.push('commit unknown');
  if (meta.branch && meta.branch !== 'HEAD') parts.push(meta.branch);
  if (meta.port) parts.push('port ' + meta.port);
  byId('build').textContent = parts.join(' · ');
}

async function call(url, method = 'GET') {
  try {
    const res = await fetch(url, { method });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || 'Request failed (' + res.status + ')');
    errorBox.hidden = true;
    data = body;
    // Start with the most severe incident that needs attention open, so the panel is never empty.
    if (!data.incidents.some((i) => i.id === selected)) {
      const first = [...data.incidents].sort((a, b) => Number(b.needsAttention) - Number(a.needsAttention) || a.severity.localeCompare(b.severity))[0];
      selected = first ? first.id : null;
    }
    showMeta(data.meta);
    render();
  } catch (err) {
    errorBox.textContent = 'Could not reach the server: ' + err.message;
    errorBox.hidden = false;
  }
}

function select(id) {
  selected = id;
  lastChanged = null;
  render();
}

function setView(next) {
  view = next;
  lastChanged = null;
  history.replaceState(null, '', next === 'attention' ? '#attention' : '#all');
  render();
}

for (const tab of tabs) {
  tab.addEventListener('click', () => setView(tab.dataset.view));
  tab.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const other = tabs.find((t) => t !== tab);
    setView(other.dataset.view);
    other.focus();
  });
}

for (const button of sorters) {
  button.addEventListener('click', () => {
    sort = sort.key === button.dataset.sort ? { key: sort.key, dir: -sort.dir } : { key: button.dataset.sort, dir: 1 };
    lastChanged = null;
    render();
  });
}

function act(button) {
  lastChanged = button.dataset.id;
  selected = button.dataset.id;
  call('api/incidents/' + encodeURIComponent(button.dataset.id) + '/' + button.dataset.action, 'POST');
}

board.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (button) return act(button);
  const li = event.target.closest('li[data-id]');
  if (li) select(li.dataset.id);
});

byId('detail').addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (button) act(button);
});

// A marker opens its incident and scrolls the queue row into view.
function openFromMarker(target) {
  const marker = target.closest('.marker');
  if (!marker) return;
  select(marker.dataset.id);
  const li = board.querySelector('li[data-id="' + marker.dataset.id + '"]');
  if (li) li.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
byId('chart').addEventListener('click', (event) => openFromMarker(event.target));
byId('chart').addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openFromMarker(event.target); }
});

byId('reset').addEventListener('click', () => {
  lastChanged = null;
  selected = null;
  call('api/reset', 'POST');
});

window.addEventListener('hashchange', () => {
  view = location.hash === '#attention' ? 'attention' : 'all';
  render();
});

call('api/state');
