// What the room hands to the processes it starts. Two rules:
// - Agents (the facilitator, reviewers, the build agent) never get the room's own secrets: the keys
//   loaded from the room's .env (mail, tunnel, TURN). They keep what the agent CLI needs to sign in.
// - Repository code the room runs (setup, check, previews) gets less: anything that looks like a
//   credential is removed too, because that code is not ours and a guest's change may be in it.

const roomKeys = new Set();   // names loaded from the room's .env this run

// Read KEY=value lines into process.env without overriding what is already set. Remembers the names.
export function loadRoomEnv(text) {
  for (const line of String(text).split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    roomKeys.add(m[1]);
    if (process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}

export function roomEnvKeys() { return [...roomKeys]; }

const ROOM_ONLY = /^(COROOM_TURN_|COROOM_MAIL_|COROOM_SMTP_|NGROK_|SMTP_|MAIL_|ACS_)/;
const CREDENTIAL = /(KEY|TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL|CONNECTION_STRING|_PASS|_AUTH|AUTH_|^SSH_|^AWS_|^AZURE_|^ARM_|^GH_|^GITHUB_|^ANTHROPIC_|^OPENAI_|^CLAUDE_|^DATABASE_URL$)/i;

// For agent CLIs: the room's own secrets are removed, sign-in variables stay.
export function agentEnv(extra = {}, source = process.env) {
  const out = {};
  for (const [k, v] of Object.entries(source)) {
    if (v === undefined || roomKeys.has(k) || ROOM_ONLY.test(k)) continue;
    if (k === 'CLAUDECODE' || k === 'CLAUDE_CODE_ENTRYPOINT') continue;   // a nested agent must not think it is the outer one
    out[k] = v;
  }
  // An agent that updates its own CLI mid-call takes the command away from the calls after it.
  return { DISABLE_AUTOUPDATER: '1', ...out, ...extra };
}

// For repository code (setup, check, preview): nothing that looks like a credential.
export function appEnv(extra = {}, source = process.env) {
  const out = {};
  for (const [k, v] of Object.entries(source)) {
    if (v === undefined || roomKeys.has(k) || ROOM_ONLY.test(k) || CREDENTIAL.test(k)) continue;
    if (k === 'NODE_TEST_CONTEXT') continue;   // with it, node --test runs nothing and still reports success
    out[k] = v;
  }
  return { ...out, ...extra };
}
