import { exec } from '../facilitator/launch.js';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

// OpenAI's Codex CLI as a room driver: same contract as the Claude driver (prompt + JSON schema in,
// structured output + session id + cost out). `codex exec` with --output-schema gives schema-shaped
// final messages; `codex exec resume <thread>` keeps memory across calls. Codex has no system-prompt
// flag, so the room's instructions are prepended to the prompt. It reports tokens, not dollars.
export function codexDriver({ cwd, model = process.env.COROOM_CODEX_MODEL || null, sandbox = 'read-only', timeoutMs = 180000, bin = process.env.COROOM_CODEX_BIN || 'codex', extraConfig = [] } = {}) {
  return {
    kind: 'codex',
    async run({ prompt, schema, resume = null, appendSystem = null, extraArgs = [] }) {
      const tmp = mkdtempSync(join(tmpdir(), 'coroom-codex-'));
      const schemaFile = join(tmp, 'schema.json');
      const outFile = join(tmp, 'last.json');
      writeFileSync(schemaFile, JSON.stringify(schema));
      const fullPrompt = appendSystem ? `INSTRUCTIONS FOR THIS ROLE (follow them for the whole conversation):\n${appendSystem}\n\n---\n\n${prompt}` : prompt;
      const args = ['exec'];
      if (resume) args.push('resume', resume);
      args.push('--json', '--skip-git-repo-check', '--sandbox', sandbox, '--output-schema', schemaFile, '-o', outFile, '-C', cwd, ...extraConfig.flatMap((c) => ['-c', c]), ...extraArgs);
      if (model) args.push('-m', model);
      args.push(fullPrompt);
      const t0 = Date.now();
      const { stdout, stderr, code, error, notStarted } = await exec(bin, args, { cwd, timeoutMs });
      const durationMs = Date.now() - t0;
      let sessionId = resume || null, usage = null;
      for (const line of stdout.split('\n')) {
        let ev; try { ev = JSON.parse(line); } catch { continue; }
        if (ev && ev.thread_id) sessionId = ev.thread_id;
        if (ev && ev.usage) usage = ev.usage;
      }
      let text = '';
      try { text = readFileSync(outFile, 'utf8').trim(); } catch { /* no final message */ }
      rmSync(tmp, { recursive: true, force: true });
      if (error && !text) return { ok: false, error, notStarted, sessionId, durationMs };
      if (code !== 0 && !text) return { ok: false, error: `codex exited ${code}: ${(stderr || stdout).slice(-400)}`, sessionId, durationMs };
      let output = null;
      try { output = JSON.parse(text); } catch { return { ok: false, error: `codex did not return the schema: ${text.slice(0, 200)}`, sessionId, durationMs }; }
      return { ok: true, output, text, sessionId, costUsd: null, tokens: usage ? { input: usage.input_tokens ?? null, output: usage.output_tokens ?? null } : null, durationMs };
    },
  };
}
