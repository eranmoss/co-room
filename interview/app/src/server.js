// Entry point. PORT (default 4300) and HOST (default 127.0.0.1) come from the environment.

import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createApp } from './app.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 4300;
const HOST = process.env.HOST || '127.0.0.1';

// Read once at startup so the page can say which checkout it is running from.
function git(...args) {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

const status = git('status', '--porcelain');
const meta = {
  commit: git('rev-parse', '--short', 'HEAD'),
  branch: git('rev-parse', '--abbrev-ref', 'HEAD'),
  modified: status === null ? null : status.length > 0,
  port: PORT,
};

const server = createApp({ meta });

server.on('error', (err) => {
  console.error(`On-Call Triage could not start on ${HOST}:${PORT}: ${err.message}`);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`On-Call Triage on http://${HOST}:${PORT}/ (commit ${meta.commit ?? 'unknown'})`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
