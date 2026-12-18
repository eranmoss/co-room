import { launch, terminate, failureText } from './launch.js';
import { estimateUsd } from '../budget.js';

// Claude Code headless with progress: stream-json output, one event per line. Used by the executor
// so the room can show what the agent is doing while it works, not only the result. The tool set is
// what an implementation needs inside its worktree; bash is limited to running tests and reading git.
export const EXEC_TOOLS = ['Read', 'Grep', 'Glob', 'Edit', 'Write', 'MultiEdit'];
// No "node <anything>" and no "cat": the first runs arbitrary code, the second reads any file past the
// Read rules below. Files are read with the Read tool, which the deny rules cover.
export const EXEC_BASH = ['Bash(npm test:*)', 'Bash(npm run test:*)', 'Bash(npm run build:*)', 'Bash(node --test:*)', 'Bash(npx vitest:*)', 'Bash(npx jest:*)', 'Bash(pytest:*)', 'Bash(git status:*)', 'Bash(git diff:*)', 'Bash(git log:*)', 'Bash(ls:*)'];

// What the build agent may never do, whatever the decision text says. A guest's words reach this
// agent, so the limits are rules the CLI enforces, not instructions in the prompt. The test for a
// rule is "can it be taken back?": edits in the worktree can; a leaked secret, a push or a deleted
// folder cannot.
export const EXEC_DENY = [
  // secrets and credentials on the host
  'Read(**/.env)', 'Read(**/.env.*)', 'Read(~/.ssh/**)', 'Read(~/.aws/**)', 'Read(~/.azure/**)', 'Read(~/.config/gh/**)', 'Read(~/.config/gcloud/**)',
  'Read(~/.coroom/owner-token)', 'Read(~/.coroom/sessions/**)', 'Read(~/.npmrc)', 'Read(~/.netrc)', 'Read(~/.git-credentials)', 'Read(~/.docker/**)', 'Read(~/.kube/**)', 'Read(~/.gnupg/**)',
  'Edit(**/.env)', 'Edit(**/.env.*)',
  // things that leave the machine or cannot be undone
  'Bash(git push:*)', 'Bash(git reset:*)', 'Bash(git clean:*)', 'Bash(git checkout:*)', 'Bash(git remote:*)', 'Bash(git config:*)',
  'Bash(rm:*)', 'Bash(curl:*)', 'Bash(wget:*)', 'Bash(ssh:*)', 'Bash(scp:*)', 'Bash(nc:*)', 'Bash(sudo:*)',
  'WebFetch', 'WebSearch',
];

// The settings handed to the build agent. COROOM_EXEC_SANDBOX=1 also asks the CLI to run shell commands
// in its operating-system sandbox (needs bubblewrap and socat on Linux); off by default because a
// machine without them would refuse to run anything.
// --strict-mcp-config with no config means no MCP servers: --restricted alone still offers every room
// agent the connectors on the host's own account (mail, calendar, banking), and guests' words reach them.
// COROOM_UNRESTRICTED=1 turns both off, for a host who needs their own settings, hooks or servers to apply.
export const RESTRICTED = process.env.COROOM_UNRESTRICTED === '1' ? [] : ['--restricted', '--strict-mcp-config'];

export function execSettings({ sandbox = process.env.COROOM_EXEC_SANDBOX === '1' } = {}) {
  const s = { permissions: { deny: EXEC_DENY } };
  if (sandbox) s.sandbox = { enabled: true };
  return s;
}

export function claudeStream({ model = process.env.COROOM_EXEC_MODEL || process.env.COROOM_MODEL || 'sonnet', effort = process.env.COROOM_EXEC_EFFORT || 'high', budgetUsd = Number(process.env.COROOM_EXEC_BUDGET_USD || 5), timeoutMs = Number(process.env.COROOM_EXEC_TIMEOUT_MIN || 20) * 60000, stallMs = Number(process.env.COROOM_EXEC_STALL_MIN || 5) * 60000, bin = process.env.COROOM_CLAUDE_BIN || 'claude' } = {}) {
  return {
    kind: 'claude-stream',
    // onEvent({kind, text}) receives progress; returns {ok, text, costUsd, durationMs, error, sessionId}
    run({ cwd, prompt, appendSystem = null, onEvent = () => {}, signal = null, budgetUsd: limit = budgetUsd }) {
      return new Promise((resolve) => {
        // --restricted: the CLI ignores the host's own settings files, and confines the file tools and the
        // read-only shell commands (cat, head, ...) to the worktree. Checked against a real run: reads outside
        // the worktree, the network, git push and arbitrary node are all refused.
        const args = ['-p', prompt, ...RESTRICTED, '--output-format', 'stream-json', '--verbose', '--permission-mode', 'acceptEdits', '--max-budget-usd', String(Math.min(budgetUsd, limit)), '--tools', [...EXEC_TOOLS, 'Bash'].join(','), '--allowedTools', ...EXEC_BASH, '--settings', JSON.stringify(execSettings())];
        if (model) args.push('--model', model);
        if (effort) args.push('--effort', effort);
        if (appendSystem) args.push('--append-system-prompt', appendSystem);
        const t0 = Date.now();
        let child = null, buf = '', stderr = '', result = null, sessionId = null, done = false, stall = null;
        // Every way out reports a cost: the CLI's own figure, or an estimate when it was cut short.
        const finish = (r) => { if (done) return; done = true; clearTimeout(timer); clearTimeout(stall); const ms = Date.now() - t0; resolve({ costUsd: child ? estimateUsd(ms, limit) : 0, ...r, durationMs: ms, sessionId }); };
        const giveUp = (r) => { if (child) terminate(child); finish(r); };
        const timer = setTimeout(() => giveUp({ ok: false, error: `stopped after ${Math.round(timeoutMs / 60000)} minutes, the time limit for one build` }), timeoutMs);
        const alive = () => { clearTimeout(stall); stall = setTimeout(() => giveUp({ ok: false, error: `the agent went silent for ${Math.round(stallMs / 60000 * 10) / 10} minutes, so it was stopped` }), stallMs); };
        if (signal) signal.addEventListener('abort', () => giveUp({ ok: false, error: 'stopped', stopped: true }), { once: true });
        const line = (l) => {
          let ev; try { ev = JSON.parse(l); } catch { return; }
          if (ev.type === 'system' && ev.session_id) sessionId = ev.session_id;
          if (ev.type === 'assistant' && ev.message && Array.isArray(ev.message.content)) {
            for (const b of ev.message.content) {
              if (b.type === 'text' && b.text && b.text.trim()) onEvent({ kind: 'say', text: b.text.trim().slice(0, 400) });
              if (b.type === 'tool_use') onEvent({ kind: 'tool', text: describeTool(b.name, b.input || {}) });
            }
          }
          if (ev.type === 'result') { result = ev; if (ev.session_id) sessionId = ev.session_id; }
        };
        launch(bin, args, { cwd }, {
          onError: (e) => finish({ ok: false, error: e.message }),
          onStart: (c) => {
            child = c;
            if (done) return terminate(c);
            alive();
            c.stdout.on('data', (d) => { alive(); buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { line(buf.slice(0, i)); buf = buf.slice(i + 1); } });
            c.stderr.on('data', (d) => { stderr += d; });
            c.on('close', (code) => {
              if (buf.trim()) line(buf);
              if (!result) return finish({ ok: false, error: `claude exited ${code}: ${stderr.slice(0, 400)}` });
              const costUsd = result.total_cost_usd ?? estimateUsd(Date.now() - t0, limit);
              if (result.is_error || result.subtype !== 'success') return finish({ ok: false, error: failureText(result.subtype, result.result, Math.min(budgetUsd, limit)), costUsd });
              finish({ ok: true, text: String(result.result ?? ''), costUsd });
            });
          },
        });
      });
    },
  };
}

export function describeTool(name, input) {
  const f = input.file_path || input.path || input.notebook_path;
  switch (name) {
    case 'Read': return `reading ${short(f)}`;
    case 'Edit': case 'MultiEdit': return `editing ${short(f)}`;
    case 'Write': return `writing ${short(f)}`;
    case 'Grep': return `searching for ${JSON.stringify(String(input.pattern || '').slice(0, 60))}`;
    case 'Glob': return `listing ${input.pattern || ''}`;
    case 'Bash': return `running ${String(input.command || '').slice(0, 100)}`;
    default: return `${name}${f ? ' ' + short(f) : ''}`;
  }
}
function short(p) { if (!p) return ''; const s = String(p); return s.length > 70 ? '…' + s.slice(-69) : s; }

// Test double: a scripted run that emits events, optionally touches files in cwd, and returns a result.
export function fakeStream(script) {
  const calls = [];
  return {
    kind: 'fake-stream', calls,
    async run(req) {
      calls.push(req);
      const r = typeof script === 'function' ? await script(req, calls.length) : script;
      for (const ev of r.events || []) { if (req.signal && req.signal.aborted) return { ok: false, error: 'stopped', stopped: true, durationMs: 1 }; req.onEvent(ev); await new Promise((res) => setTimeout(res, r.delayMs || 0)); }
      if (r.error) return { ok: false, error: r.error, durationMs: 1, costUsd: r.costUsd ?? 0.02 };
      return { ok: true, text: r.text || 'done', costUsd: r.costUsd ?? 0.5, durationMs: 1, sessionId: 'fake-exec' };
    },
  };
}
