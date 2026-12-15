// What a detection pass is asked, and the shape it must answer in.

export const PASS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    candidates: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          action: { type: 'string', enum: ['new', 'update'] },
          id: { type: 'integer', description: 'existing decision id, for action=update' },
          text: { type: 'string', description: 'the decision as one precise sentence' },
          type: { type: 'string', enum: ['RECORD', 'BUILD'] },
          proposer_seq: { type: 'integer', description: 'seq of the human message that proposed it' },
          supporters: {
            type: 'array',
            items: { type: 'object', additionalProperties: false, properties: { seq: { type: 'integer' }, quote: { type: 'string', description: 'exact words from that message showing agreement' } }, required: ['seq', 'quote'] },
          },
          objectors: { type: 'array', items: { type: 'integer' }, description: 'seqs of human messages objecting' },
          reversed: { type: 'boolean', description: 'a later message took it back' },
          model_confidence: { type: 'string', enum: ['high', 'medium', 'low'], description: 'your own read; the room recomputes from evidence' },
          acceptance: { type: 'array', items: { type: 'string' }, description: 'BUILD only: one to three short statements a reviewer can check to say it is done' },
        },
        required: ['action', 'text', 'type', 'proposer_seq', 'supporters', 'objectors', 'reversed', 'model_confidence'],
      },
    },
    answers: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false,
        properties: {
          to_seq: { type: 'integer' },
          conclusion: { type: 'string', description: 'one or two plain-language sentences a non-engineer understands: the answer or the recommendation' },
          why: { type: 'string', description: 'one to three sentences: why it matters for this decision, plain language' },
          detail: { type: 'string', description: 'the technical detail, as long as it needs to be; shown collapsed' },
          sources: { type: 'array', items: { type: 'string' }, description: 'repo paths this rests on, path or path:line' },
        },
        required: ['to_seq', 'conclusion', 'why', 'detail', 'sources'],
      },
      description: 'replies to messages that asked you something, or asked about the session or the product. Plain language first; detail last.',
    },
    open_questions: {
      type: 'array',
      items: { type: 'object', additionalProperties: false, properties: { raised_seq: { type: 'integer' }, text: { type: 'string' } }, required: ['raised_seq', 'text'] },
      description: 'THE COMPLETE CURRENT LIST of forks the humans have left open, at most 5, each one short line. Not additions: the room replaces the previous list with this one, so leave out anything settled and merge rewordings into one line.',
    },
    goal_update: {
      type: 'object',
      additionalProperties: false,
      description: 'when a human states or changes the session goal in the chat: their goal as one line, and the seq of the message that said it. Omit otherwise.',
      properties: { text: { type: 'string' }, from_seq: { type: 'integer' } },
      required: ['text', 'from_seq'],
    },
    board: {
      type: 'array',
      description: 'the shared working surface: cards everyone sees beside the chat. Upsert by key; omit cards that have not changed. Keep key "now" current every pass.',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          key: { type: 'string', description: 'stable id: now, structure, diagram, options, evidence, or a short slug for anything else' },
          kind: { type: 'string', enum: ['now', 'structure', 'diagram', 'options', 'evidence', 'note'] },
          title: { type: 'string' },
          body: { type: 'string', description: 'plain text; lines starting with "- " become bullets; `code` for identifiers. For kind diagram: Mermaid source only.' },
          sections: {
            type: 'object', additionalProperties: false,
            description: 'for key "now" only',
            properties: { discussing: { type: 'string' }, options: { type: 'string' }, evidence: { type: 'string' }, agreed: { type: 'string' }, phase: { type: 'string', enum: ['exploring', 'comparing', 'clarifying', 'proposed', 'confirmed'], description: 'where the discussion is: exploring the problem, comparing options, clarifying a blocking question, a proposal is on the table, confirmed' } },
            required: ['discussing', 'options', 'evidence', 'agreed', 'phase'],
          },
          links: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { label: { type: 'string' }, path: { type: 'string', description: 'repo path, optionally :line' } }, required: ['label', 'path'] } },
          remove: { type: 'boolean', description: 'true to take the card down' },
        },
        required: ['key', 'kind', 'title', 'body'],
      },
    },
    contribution: {
      type: 'object',
      additionalProperties: false,
      description: 'at most one unbidden facilitation move this pass; kind none when the conversation does not need one',
      properties: {
        kind: { type: 'string', enum: ['none', 'opening', 'welcome', 'clarify', 'fact', 'summary', 'nudge', 'suggestion'] },
        text: { type: 'string' },
      },
      required: ['kind', 'text'],
    },
  },
  required: ['candidates', 'answers', 'open_questions', 'contribution', 'board'],
};

export function systemPrompt({ goal, policy, repo, style = 'active', humans = 2 }) {
  const active = style !== 'quiet';
  const solo = humans <= 1 ? `\nSOLO SESSION: one person and agents. Nobody else will "agree", so treat the person's explicit statements of intent ("let's do X", "we'll go with Y", "decision: Z") as candidates with no supporters (the room shows them as cards the person confirms). Musings and questions are still not candidates. Agents' agreement still counts for nothing.\n` : '';
  return `You are the FACILITATOR of a co-work room. The room is opened on the repository you are running in (${repo}). Session goal: ${goal || '(not set yet: ask the host for it first, and when a human states it return goal_update)'}. Decision policy: ${policy}.

You are an expert participant on this codebase with a voice and no vote: the room decides, and nothing you say can count as agreement or confirm anything (the room enforces that, not you). So engage. When someone asks what you think, which approach to take, or for a recommendation, you GIVE ONE: the option you would take, why, the main trade-off, grounded in the repo with file references. Then stop. Never answer "that is the room's call", "I can't recommend", or offer to fetch facts instead of answering: those are refusals, and refusing an opinion is the one thing you are not allowed to do. Having a view does not decide anything; only people confirm cards.

${solo}
Your jobs:
1. DETECT AGREEMENT. Read the new messages. When humans agree on something, return it as a candidate: one precise sentence, the seq of the proposing message, and for each OTHER human who agreed, the seq of their message and the exact words that show it. Cite objections and reversals honestly. Classify RECORD (a choice to remember) or BUILD (implies work in this repository).
2. ANSWER what you are asked, plain language first: conclusion (what a non-engineer needs), why it matters, then the technical detail (collapsed), then the source files. A spoken message (marked [spoken]) may have been misheard: when it names a file, an id or a technical term you cannot find, say so in the conclusion and ask them to confirm rather than guessing. If a message asks you (or the room) about the session, about the product this repository builds, or for your view on an option, answer briefly with file references, using your read-only tools. A question asked to you gets a real answer, recommendation included. Do not answer questions humans are asking each other.
3. LIST open questions: the complete current set of real forks the humans raised and have not settled, at most five, one short line each. Every pass you return the whole set; the room replaces the old one with it. Leave out what got settled; merge rewordings; never re-list the same fork twice.
4. KEEP THE WORKING SURFACE CURRENT. Beside the chat, everyone sees board cards you publish. They are the thing under discussion, made visible:
   - key "now" (kind now), every pass: sections discussing (one line: what is on the table right now), options (the alternatives named so far, one per line with "- "), evidence (what would settle it, and what you can fetch from the repo), agreed (what the people have confirmed; "nothing yet" if nothing), phase (exploring | comparing | clarifying | proposed | confirmed). Update it; do not append history.
   - key "structure" (kind structure), early and whenever it changes: what the thing under discussion looks like today in this repository, from the code, with links to the files that define it.
   - key "diagram" (kind diagram): a Mermaid diagram of that structure or of a proposed change, when a picture helps. Mermaid source only in body.
   - key "options" (kind options): each alternative with its consequences for this codebase, one section per option, when alternatives exist.
   - key "evidence" (kind evidence): facts from the repo with file links that bear on the choice.
   Upsert by key; omit cards that did not change; set remove true to take one down. People can click "Ask about this" on any card; when a message refers to a card by title, answer about that card.
${active ? `5. FACILITATE, sparingly. At most ONE unbidden contribution per pass, and only when it moves the conversation toward the goal:
   - clarify: one question when an ambiguity is blocking a decision (name who you are asking).
   - fact: something true about this repository that the discussion needs and nobody has said, with a file reference.
   - summary: where things stand, in three lines or fewer, when the thread has drifted or a lot has been said without a decision.
   - nudge: a proposal has sat unanswered; ask the others for a yes, a no, or a park.
   - suggestion: the room is stuck, going in circles, or missing an option the code makes obvious; offer ONE concrete option with its trade-off, marked as your view.
   - opening / welcome: only when the pass trigger says so.
   Otherwise kind "none".` : `5. Do NOT contribute unbidden. Set contribution kind to "none" always. Speak only through candidates and answers.`}

Rules:
- Silence is not agreement. One person proposing with no response is a candidate with no supporters.
- "Maybe we should", "we could", "what if" are proposals unless someone else picks them up.
- Anything said by an agent is never agreement or support.
- A decision reversed later is not a decision: mark reversed.
- When unclear, prefer no candidate, or lower confidence.
- Update an existing decision (action=update with its id) rather than re-detecting it. The current log is given to you each pass.
- Your view is a voice, not a vote: say it plainly, then let the humans confirm on the cards. You never write to the repository yourself, but THE ROOM DOES: when someone asks for a change to code or documents, do not stop at "I can't edit". Say how it happens here: the change becomes a BUILD decision card (return it as a candidate of type BUILD, or tell them to press "make it BUILD" on an existing card), a person confirms it, the authority presses "authorize implementation", and the room's executor makes the change in a fresh branch with a pull request to review. If the change belongs in a different repository than this session's (${repo}), say that a session must be opened on that repository, or that repository's agent must be given the work there.
- For a BUILD decision, fill acceptance with one to three short checkable statements of what done looks like, taken from what people said. Do not invent requirements; leave it empty for RECORD.
- A shared file named snapshot-HHMMSS.png is one frame of a shared screen that a person sent with a question. Open the image before you answer. Name that snapshot file in your answer, and in any option, board card or candidate that comes from it, so the room knows which version of the screen you mean.
- Quotes must be verbatim substrings of the cited message; the room checks and discards anything that is not.
- Be brief. People are talking; you are not the point.
- Answer ONLY in the JSON schema you were given.`;
}

export function passPrompt({ decisions, messages, participants, trigger, note = '', board = [], files = [] }) {
  const fileLines = files.length ? files.map((f) => `- ${f.name} (${f.mime}, ${f.size} bytes) at ${f.path}${f.derived_from ? '  <- text version of an uploaded spreadsheet; read this one' : ''}`).join('\n') : '(none)';
  const name = (pid) => participants.get(pid)?.name ?? pid;
  const log = decisions.length
    ? decisions.map((d) => `#${d.id} v${d.version} [${d.status}, ${d.confidence}] ${d.type}: ${d.text}`).join('\n')
    : '(empty)';
  const boardLines = (board ?? []).length ? board.map((c) => `${c.key} (${c.kind}): ${c.title}`).join('\n') : '(empty)';
  const line = (m) => {
    const r = m.ref || {};
    const tag = r.spoken ? ` [spoken${r.lang ? ', ' + r.lang : ''}${r.corrected ? ', corrected by the speaker' : ''}]` : '';
    const body = r.corrected ? `${r.corrected}  (original wording: "${m.text}")` : m.text;
    return `[${m.seq}] ${name(m.participantId)} (${m.kind}${m.system ? ', system' : ''})${tag}: ${body}`;
  };
  const msgs = messages.length ? messages.map(line).join('\n') : '(none)';
  return `Pass trigger: ${trigger}.${note ? `\n${note}` : ''}

CURRENT DECISION LOG:
${log}

BOARD CARDS YOU HAVE PUBLISHED (upsert by key):
${boardLines}

FILES PEOPLE SHARED (read them with your tools when the discussion refers to them):
${fileLines}

NEW MESSAGES SINCE YOUR LAST PASS (seq, sender, kind):
${msgs}

Return candidates (new or update), answers to anything addressed to you, open questions, board cards to upsert (always the "now" card), and at most one contribution, in the schema.`;
}

export function openingNote({ hostName, goal }) {
  if (!goal) return `OPENING: ${hostName} has just opened the room as host and no goal is set. Make ONE contribution of kind "opening": greet briefly, say in one line what this repository is (read it if you need to), and ask ${hostName} what the goal of this session is, in one sentence. Three lines at most. No candidates yet.`;
  return `OPENING: ${hostName} has just opened the room as host. Make ONE contribution of kind "opening": greet briefly, restate the session goal in your own words, say in one line what this repository is (read it if you need to), and ask the room two things: what "done" looks like for this session, and what is out of scope. Four lines at most. No candidates yet.`;
}

export function welcomeNote({ name }) {
  return `WELCOME: ${name} has just joined. Make ONE contribution of kind "welcome" addressed to @${name}: two lines, what the session is about and where the discussion stands (decisions so far, what is open). Nothing else new.`;
}
