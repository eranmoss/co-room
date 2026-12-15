// Override vocabulary (5.5). Deterministic, server-side, before any model call.
// A phrase matches only as the whole message or as its prefix. "we haven't decided" never matches.
// Step 1 handles exclude / include (5.6). The decision phrases are recognised here so the parser
// is complete, and handed to the decision log when step 3 lands.

const PHRASES = [
  { re: /^exclude\b/i, op: 'exclude' },
  { re: /^include\b/i, op: 'include' },
  { re: /^(?:lock it|decided)\b\s*(#\S+)?/i, op: 'confirm' },
  { re: /^(?:not yet|still thinking)\b\s*(#\S+)?/i, op: 'park' },
  { re: /^drop it\b\s*(#\S+)?/i, op: 'reject' },
  { re: /^park it\b\s*(#\S+)?/i, op: 'park' },
  { re: /^build it\b\s*(#\S+)?/i, op: 'build' },
  { re: /^reopen\b\s*(#\S+)?/i, op: 'reopen' },
];

export function parseOverride(text) {
  const t = String(text ?? '').trim();
  for (const { re, op } of PHRASES) {
    const m = t.match(re);
    if (!m) continue;
    // whole message or prefix followed by whitespace/end; the regexes anchor at start and use \b
    const target = m[1] ? m[1].replace(/^#/, '') : null;
    return { op, target, rest: t.slice(m[0].length).trim() };
  }
  return null;
}
