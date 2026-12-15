import { execFileSync } from 'node:child_process';
import { claudeDriver } from '../facilitator/driver.js';
import { codexDriver } from './codex.js';

// The agents people bring are, in practice, Claude Code or Codex. Both sit behind the same driver
// contract; the room never knows which model it is talking to. The facilitator and the executor stay
// on Claude Code unless COROOM_FACILITATOR_PROVIDER says otherwise; invited and guest agents choose
// per agent.
export const PROVIDERS = {
  claude: { label: 'Claude Code', bin: () => process.env.COROOM_CLAUDE_BIN || 'claude', make: (o) => claudeDriver(o) },
  codex: { label: 'Codex', bin: () => process.env.COROOM_CODEX_BIN || 'codex', make: (o) => codexDriver(o) },
};

export function providerNames() { return Object.keys(PROVIDERS); }

export function makeDriver(provider, opts = {}) {
  const p = PROVIDERS[provider] || PROVIDERS.claude;
  return p.make(opts);
}

export function providerAvailable(provider) {
  const p = PROVIDERS[provider];
  if (!p) return false;
  try { execFileSync('sh', ['-c', `command -v ${p.bin()}`], { stdio: 'ignore' }); return true; } catch { return false; }
}

export function providerList() {
  return providerNames().map((name) => ({ name, label: PROVIDERS[name].label, available: providerAvailable(name) }));
}
