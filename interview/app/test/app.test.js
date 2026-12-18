import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

async function withApp(run, options = {}) {
  const server = createApp({ meta: { commit: 'abc1234', port: 0 }, ...options });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await run(base);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

const queueIds = (state) => state.incidents.filter((incident) => incident.needsAttention).map((incident) => incident.id);

test('api: the seeded Needs attention queue is the two new incidents nobody owns', async () => {
  await withApp(async (base) => {
    const state = await (await fetch(`${base}/api/state`)).json();
    assert.equal(state.incidents.length, 6);
    assert.deepEqual(queueIds(state), ['INC-101', 'INC-102']);
    assert.equal(state.summary.needsAttention, 2);
    assert.equal(state.summary.open, 4);
    assert.deepEqual(state.summary.affectedServices, ['checkout-api', 'dashboards', 'notifications', 'search']);
    assert.equal(state.meta.commit, 'abc1234');
  });
});

test('api: reopening the resolved, owned incident (INC-104) keeps it out of Needs attention', async () => {
  await withApp(async (base) => {
    const state = await (await fetch(`${base}/api/incidents/INC-104/reopen`, { method: 'POST' })).json();
    assert.equal(state.incidents.find((incident) => incident.id === 'INC-104').status, 'reopened');
    assert.deepEqual(queueIds(state), ['INC-101', 'INC-102']);
    assert.equal(state.summary.needsAttention, 2);
    assert.equal(state.summary.open, 5, 'it is open again');
    assert.ok(state.summary.affectedServices.includes('payments'));
  });
});

// THE COUNT AND THE QUEUE USE THE SAME RULE.
// The number in the top row (summary.needsAttention) and the queue (the incidents
// flagged needsAttention) must always agree, after every action.
test('the Needs attention count and the queue agree after every action', async () => {
  await withApp(async (base) => {
    const steps = [['GET', 'api/state'], ['POST', 'api/incidents/INC-104/reopen'], ['POST', 'api/incidents/INC-101/resolve'],
      ['POST', 'api/incidents/INC-105/reopen'], ['POST', 'api/incidents/INC-101/reopen'], ['POST', 'api/reset']];
    for (const [method, url] of steps) {
      const state = await (await fetch(`${base}/${url}`, { method })).json();
      assert.equal(state.summary.needsAttention, queueIds(state).length, `${method} ${url}`);
    }
  });
});

// Swap the rule and both follow it: neither has a second copy of the rule.
test('with a different rule, the count and the queue both change', async () => {
  const reopenedComesBack = (incident) => incident.status === 'reopened' || (incident.status === 'new' && !incident.owner);
  await withApp(async (base) => {
    const state = await (await fetch(`${base}/api/incidents/INC-104/reopen`, { method: 'POST' })).json();
    assert.deepEqual(queueIds(state), ['INC-101', 'INC-102', 'INC-104', 'INC-106']);
    assert.equal(state.summary.needsAttention, 4);
  }, { rule: reopenedComesBack });
});

test('api: resolve removes an incident from Needs attention, reset brings it back', async () => {
  await withApp(async (base) => {
    const resolved = await (await fetch(`${base}/api/incidents/INC-101/resolve`, { method: 'POST' })).json();
    assert.deepEqual(queueIds(resolved), ['INC-102']);
    const reset = await (await fetch(`${base}/api/reset`, { method: 'POST' })).json();
    assert.deepEqual(queueIds(reset), ['INC-101', 'INC-102']);
  });
});

test('api: the timeline covers six hours and shows a spike where each incident started', async () => {
  await withApp(async (base) => {
    const state = await (await fetch(`${base}/api/state`)).json();
    assert.equal(state.timeline[0].minAgo, 360);
    assert.equal(state.timeline.at(-1).minAgo, 0);
    const at = (minAgo) => state.timeline.find((point) => point.minAgo === minAgo).rate;
    for (const incident of state.incidents) {
      const start = Math.floor(incident.startedMinAgo / 5) * 5;
      assert.ok(at(start - 10) > at(start + 5), `${incident.id}: the rate is higher ten minutes in than just before it started`);
    }
  });
});

test('api: unknown incident is a 404, and the page is served', async () => {
  await withApp(async (base) => {
    assert.equal((await fetch(`${base}/api/incidents/INC-999/resolve`, { method: 'POST' })).status, 404);
    const page = await fetch(`${base}/`);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /On-Call Triage/);
  });
});

// The app must work behind a reverse proxy that adds a path prefix,
// so the page may only use relative URLs.
test('page uses only relative URLs (no absolute paths, no <base>)', async () => {
  await withApp(async (base) => {
    for (const file of ['', 'app.js', 'styles.css']) {
      const res = await fetch(`${base}/${file}`, { redirect: 'manual' });
      assert.equal(res.status, 200, `${file || 'index'} is served without a redirect`);
      const text = await res.text();
      assert.doesNotMatch(text, /\b(?:href|src|action)\s*=\s*["']\//, `${file || 'index'}: absolute href/src/action`);
      assert.doesNotMatch(text, /fetch\(\s*["'`]\//, `${file || 'index'}: absolute fetch`);
      assert.doesNotMatch(text, /call\(\s*["'`]\//, `${file || 'index'}: absolute API call`);
      assert.doesNotMatch(text, /url\(\s*["']?\//, `${file || 'index'}: absolute url()`);
      assert.doesNotMatch(text, /<base\b/i, `${file || 'index'}: base tag`);
    }
  });
});
