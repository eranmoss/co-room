// HTTP app: serves the page and a tiny JSON API. No dependencies.

import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createStore } from './store.js';
import { needsAttention } from './triage.js';
import { errorRate } from './timeline.js';
import { WINDOW_MIN } from './seed.js';

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/styles.css': ['styles.css', 'text/css; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
};

// rule is the attention rule. It is a parameter only so a test can swap it and prove
// that the count and the queue both follow whatever rule is in place.
export function createApp({ store = createStore(), meta = {}, rule = needsAttention } = {}) {
  const timeline = errorRate();

  const state = () => {
    const incidents = store.list().map((incident) => ({ ...incident, needsAttention: rule(incident) }));
    const open = incidents.filter((incident) => incident.status !== 'resolved');
    return {
      incidents,
      // The numbers in the top row. needsAttention counts the same flags the queue shows.
      summary: {
        open: open.length,
        needsAttention: incidents.filter((incident) => incident.needsAttention).length,
        affectedServices: [...new Set(open.map((incident) => incident.service))].sort(),
      },
      timeline,
      windowMin: WINDOW_MIN,
      meta,
    };
  };

  const sendJson = (res, status, body) => {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify(body));
  };

  return http.createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');

    if (req.method === 'GET' && STATIC[pathname]) {
      const [file, type] = STATIC[pathname];
      const body = await readFile(path.join(PUBLIC_DIR, file));
      res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
      return res.end(body);
    }

    if (req.method === 'GET' && pathname === '/api/state') {
      return sendJson(res, 200, state());
    }

    if (req.method === 'POST' && pathname === '/api/reset') {
      store.reset();
      return sendJson(res, 200, state());
    }

    const action = pathname.match(/^\/api\/incidents\/([^/]+)\/(resolve|reopen)$/);
    if (req.method === 'POST' && action) {
      const [, id, verb] = action;
      const incident = store[verb](decodeURIComponent(id));
      if (!incident) return sendJson(res, 404, { error: `No incident ${id}` });
      return sendJson(res, 200, state());
    }

    sendJson(res, 404, { error: 'Not found' });
  });
}
