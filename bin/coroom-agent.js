#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { runAgentClient } from '../src/agent-client.js';

const USAGE = `usage:
  coroom-agent --join <room link> --name <handle> --repo <folder> --role "<one line>" [--provider claude|codex] [--context recent|full] [--owner <your name>]

Brings your own agent into a co-work room: your Claude Code, running here, on the folder you name.
It asks to enter; the host lets it in; from then on it answers when someone writes @<handle>.
Your repo never leaves this machine. Ctrl-C to leave the room (you can come back with the same command).

Env: COROOM_MODEL (default sonnet), COROOM_EFFORT (default low), COROOM_PASS_BUDGET_USD (default 1).`;

const { values: o } = parseArgs({
  options: {
    join: { type: 'string' }, name: { type: 'string' }, repo: { type: 'string', default: process.cwd() }, role: { type: 'string' },
    context: { type: 'string', default: 'recent' }, owner: { type: 'string' }, provider: { type: 'string', default: 'claude' }, help: { type: 'boolean', short: 'h' },
  },
});

if (o.help || !o.join || !o.name || !o.role) { console.log(USAGE); process.exit(o.help ? 0 : 1); }

try {
  const client = await runAgentClient({ joinUrl: o.join, name: o.name, repo: o.repo, role: o.role, context: o.context, owner: o.owner, provider: o.provider });
  process.on('SIGINT', () => { console.log('\nleaving the room'); client.stop(); process.exit(0); });
} catch (e) {
  console.error(`error: ${e.message}`);
  process.exit(1);
}
