import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

// The guest installer. The room serves /install.sh and /coroom-agent.tgz itself, so a guest needs
// nothing from GitHub: `curl -fsSL <room>/install.sh?... | bash`. When the person filled in the
// handle, folder and role in the room, the script carries them and starts the agent at the end;
// otherwise it asks in the terminal.
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

// Every file the agent command reaches through relative imports. Walked, not listed by hand, so a
// new import inside the driver can never be left out of the package.
export function agentFiles(entry = 'bin/coroom-agent.js') {
  const seen = new Set();
  const walk = (rel) => {
    if (seen.has(rel)) return;
    seen.add(rel);
    const text = readFileSync(join(root, rel), 'utf8');
    for (const m of text.matchAll(/^\s*(?:import|export)\b[^'"\n]*['"](\.{1,2}\/[^'"]+)['"]/gm)) walk(posix.join(posix.dirname(rel), m[1]));
  };
  walk(entry);
  return [...seen].sort();
}

// A minimal package: the agent command and what it imports, and a package.json with one dependency.
export function buildAgentPackage(outDir) {
  mkdirSync(outDir, { recursive: true });
  const stage = join(outDir, 'coroom-agent');
  for (const f of agentFiles()) {
    mkdirSync(dirname(join(stage, f)), { recursive: true });
    execFileSync('cp', [join(root, f), join(stage, f)]);
  }
  writeFileSync(join(stage, 'package.json'), JSON.stringify({ name: 'coroom-agent', version: '0.1.0', private: true, type: 'module', bin: { 'coroom-agent': 'bin/coroom-agent.js' }, dependencies: { ws: '^8.18.0' }, engines: { node: '>=18' } }, null, 2));
  const tgz = join(outDir, 'coroom-agent.tgz');
  execFileSync('tar', ['-czf', tgz, '-C', outDir, 'coroom-agent']);
  return tgz;
}

// Single-quoted shell literal; quotes inside are dropped rather than allowed to break the shell.
const sq = (v) => `'${String(v ?? '').replace(/'/g, '')}'`;

export function installScript({ origin, joinLink = null, name = '', repo = '', role = '', context = 'recent', provider = 'claude' }) {
  const prov = provider === 'codex' ? 'codex' : 'claude';
  return `#!/usr/bin/env bash
# Installs the co-work room guest agent under your home folder and starts it. Nothing runs as root;
# nothing is added outside ~/.coroom-agent and ~/.local/bin. Re-running upgrades in place.
set -euo pipefail
ORIGIN=${sq(origin)}
DEST="$HOME/.coroom-agent/app"
BIN="$HOME/.local/bin"

echo "co-work room guest agent installer"
if ! command -v node >/dev/null 2>&1; then echo "Node.js 18 or newer is required (https://nodejs.org). Install it and run this again."; exit 1; fi
NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]')
if [ "$NODE_MAJOR" -lt 18 ]; then echo "Node.js $(node -v) is too old; 18 or newer is required."; exit 1; fi
PROVIDER=${sq(prov)}
if [ "$PROVIDER" = "codex" ]; then
  if ! command -v codex >/dev/null 2>&1; then echo "Codex CLI is not on your PATH. The agent needs it to answer: npm i -g @openai/codex (then 'codex login'). Continuing the install anyway."; fi
else
  if ! command -v claude >/dev/null 2>&1; then echo "Claude Code is not on your PATH. The agent needs it to answer: https://code.claude.com/docs (then run 'claude' once to log in). Continuing the install anyway."; fi
fi

mkdir -p "$DEST" "$BIN"
TMP=$(mktemp -d)
curl -fsSL -H 'ngrok-skip-browser-warning: 1' "$ORIGIN/coroom-agent.tgz" -o "$TMP/coroom-agent.tgz"
tar -xzf "$TMP/coroom-agent.tgz" -C "$TMP"
rm -rf "$DEST"
mv "$TMP/coroom-agent" "$DEST"
rm -rf "$TMP"
(cd "$DEST" && npm install --omit=dev --no-audit --no-fund --silent)
chmod +x "$DEST/bin/coroom-agent.js"
ln -sf "$DEST/bin/coroom-agent.js" "$BIN/coroom-agent"
case ":$PATH:" in *":$BIN:"*) ;; *) echo "note: add $BIN to your PATH (or call $BIN/coroom-agent directly)";; esac
echo "installed."

# What the agent is: filled in by the room when the person used the form; asked here otherwise.
JOIN=${sq(joinLink || '')}
NAME=${sq(name)}
REPO=${sq(repo)}
ROLE=${sq(role)}
CONTEXT=${sq(context === 'full' ? 'full' : 'recent')}
ask() { local v=""; if [ -r /dev/tty ]; then read -r -p "$1: " v < /dev/tty; fi; printf '%s' "$v"; }
[ -n "$JOIN" ] || JOIN=$(ask "room link (from the host)")
[ -n "$NAME" ] || NAME=$(ask "handle people will @ (e.g. hub)")
[ -n "$REPO" ] || REPO=$(ask "folder of the repo the agent speaks for")
[ -n "$ROLE" ] || ROLE=$(ask "what the agent is for, one line")
case "$REPO" in "~"*) REPO="$HOME\${REPO#~}";; esac
if [ -z "$JOIN" ] || [ -z "$NAME" ] || [ -z "$REPO" ] || [ -z "$ROLE" ]; then
  echo "missing details. Start the agent yourself with:"
  echo "  coroom-agent --join '<room link>' --name <handle> --repo <folder> --role \\"<one line>\\""
  exit 0
fi
RUN="$HOME/.coroom-agent/run-$NAME.sh"
printf '#!/usr/bin/env bash\\nexec %q --join %q --name %q --repo %q --role %q --context %q --provider %q\\n' "$BIN/coroom-agent" "$JOIN" "$NAME" "$REPO" "$ROLE" "$CONTEXT" "$PROVIDER" > "$RUN"
chmod +x "$RUN"
echo
echo "starting your agent @$NAME ($PROVIDER) on $REPO. It asks to enter; the host lets it in. Ctrl-C leaves."
echo "next time, just run: $RUN"
echo
exec "$RUN"
`;
}
