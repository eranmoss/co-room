import { spawn } from 'node:child_process';
import { agentEnv } from '../env.js';
import { RESTRICTED } from './stream.js';

// The facilitator is Claude Code started in the session's repo. This driver runs it headless with a
// structured-output schema, resumes the same session id every pass, restricts tools per mode, caps the
// budget per call, and returns what it cost. Nothing else in the room knows how the model is reached.
export function claudeDriver({ cwd, model = process.env.COROOM_MODEL || 'sonnet', effort = process.env.COROOM_EFFORT || 'low', budgetUsd = Number(process.env.COROOM_PASS_BUDGET_USD || 1), timeoutMs = 180000, bin = process.env.COROOM_CLAUDE_BIN || 'claude' } = {}) {
  return {
    kind: 'claude',
    async run({ prompt, schema, resume = null, appendSystem = null, tools = ['Read', 'Grep', 'Glob'], permissionMode = null, extraArgs = [] }) {
      // Restricted: read-only agents (facilitator, reviewers) see their own folder and what --add-dir names, nothing else on the host.
      const args = ['-p', prompt, ...RESTRICTED, '--output-format', 'json', '--json-schema', JSON.stringify(schema), '--max-budget-usd', String(budgetUsd), '--tools', tools.length ? tools.join(',') : '', ...extraArgs];
      if (model) args.push('--model', model);
      if (effort) args.push('--effort', effort);
      if (resume) args.push('--resume', resume);
      if (appendSystem) args.push('--append-system-prompt', appendSystem);
      if (permissionMode) args.push('--permission-mode', permissionMode);
      const t0 = Date.now();
      const { stdout, stderr, code } = await exec(bin, args, { cwd, timeoutMs });
      const durationMs = Date.now() - t0;
      let parsed = null;
      try { parsed = JSON.parse(stdout); } catch { /* fall through */ }
      if (!parsed) return { ok: false, error: `claude exited ${code}: ${(stderr || stdout).slice(0, 400)}`, durationMs };
      if (parsed.is_error || parsed.subtype !== 'success') return { ok: false, error: `claude ${parsed.subtype ?? 'error'}: ${String(parsed.result ?? '').slice(0, 400)}`, sessionId: parsed.session_id ?? null, costUsd: parsed.total_cost_usd ?? null, durationMs };
      return { ok: true, output: parsed.structured_output ?? null, text: parsed.result ?? '', sessionId: parsed.session_id ?? null, costUsd: parsed.total_cost_usd ?? null, durationMs };
    },
  };
}

function exec(bin, args, { cwd, timeoutMs }) {
  return new Promise((resolve) => {
    const child = spawn(bin, args, { cwd, env: agentEnv(), stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    const timer = setTimeout(() => { child.kill('SIGTERM'); stderr += ' (timed out)'; }, timeoutMs);
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('error', (e) => { clearTimeout(timer); resolve({ stdout, stderr: `${stderr} ${e.message}`, code: -1 }); });
    child.on('close', (code) => { clearTimeout(timer); resolve({ stdout, stderr, code }); });
  });
}

// Test double: a function of the prompt that returns the structured output. Records every call.
export function fakeDriver(reply) {
  const calls = [];
  return {
    kind: 'fake',
    calls,
    async run(req) {
      calls.push(req);
      const output = typeof reply === 'function' ? await reply(req, calls.length) : reply;
      if (output && output.__error) return { ok: false, error: output.__error, durationMs: 1 };
      return { ok: true, output, text: '', sessionId: 'fake-session', costUsd: 0.01, durationMs: 1 };
    },
  };
}
