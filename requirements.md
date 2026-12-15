# Co-work room: prototype requirements

A spec for a testable prototype. Feed this to Claude Code.

## The central requirement

> The room supports free discussion. The facilitator proposes an evidence-backed summary of agreement, participants confirm the exact decision, and the designated authority authorizes any resulting work.

The model may infer that people agreed. It never decides what people confirmed, and it never decides what is authorized. Those are server-enforced acts by identified humans.

## What this prototype is for

The risky, unproven part of this concept is **whether an agent can sit in a multi-person conversation and correctly tell what was decided**. Everything else (running a coding agent, showing diffs, managing a repo) is solved elsewhere and can be bought or bolted on later.

So this prototype tests detection first, on transcripts, before any room exists (section 8). Then it builds the room, the facilitator, the decision log, and the executor that implements what the room authorizes. The executor is real (section 9): it changes code in the repository the session was opened on, in a worktree, on a branch, and posts links to the result. A stub executor exists only as the test double. The flow the room supports, end to end: create a session on a repo, invite people, discuss the product that repo builds, the facilitator detects and proposes decisions, people confirm and the authority authorizes, the agent implements, a new version appears as a link, the discussion continues.

## Scope

**In:** detection harness over labelled transcripts, multi-human chat room opened on a repository, facilitator agent, decision detection and log, decision policy and authorization, work queue with a real executor that changes code in that repository (section 9) and posts links to the new version, session record on close, invited specialist agents.

**Out:** audio (text first, audio is the next step and changes nothing below except the transcript source), an embedded preview of the product (it is viewed outside the room, by link), authentication beyond a join link, persistence across sessions beyond the written record, mobile, more than one concurrent session, floor control (see 6.8).

## Suggested stack

Node + Express + WebSocket for the room, SQLite for session state, a minimal single-page client. Runs locally on the host's machine. Substitute freely, but keep it simple enough that a session can be started in one command.

**The facilitator is Claude Code, running inside the session's repository.** Decided 2026-09-08, reversing an earlier decision to call a model API directly: a model reading a chat window knows nothing about the code being discussed, cannot answer "what does the recall do today", and cannot change anything. Claude Code in the repo has the CLAUDE.md, the code, the history and the tools. The room invokes it headless (`claude -p`) with a structured-output schema, resumes the same session id on every pass so it keeps its memory, and reads the cost it reports. Same brain, two modes, enforced by the room and not by the prompt:

- **Detection pass**: read-only tools (Read, Grep, Glob), no edits, no shell. It returns proposals, notices and answers in the schema. It may read the repo to understand what people are talking about.
- **Execution** (section 9): editing tools enabled, in a worktree on a branch, only for an item the server has recorded as authorized at its current version.

Invited agents (section 4) use the same mechanism with their own system prompt and, if they belong to another repo, that repo as their working directory. Every invocation carries a budget cap; every pass posts its cost to the running total shown in the room. The model and effort for passes are configurable (`COROOM_MODEL`, `COROOM_EFFORT`; default a cheap model at low effort). The cost sits on whatever the host's Claude Code runs under. No Azure OpenAI in the room.

---

## 1. Session and room

1.1. A host starts a session with a stated **goal** (one line, required), a **repository** (a local path or a remote; the session is about the product that repo builds and any work lands in that repo), and a **decision policy** (1.6). All three are visible to everyone for the whole session. The room reads the repo's `.coroom.json` if present: `preview` (a command that starts the product from a worktree and the URL it serves on) and `brief` (a file the facilitator and invited agents get as context).

1.2. The host gets a join link and a separate host link carrying a host token. Others join with a display name. No accounts.

1.3. Target size is 2 to 4 humans. The system does not need to enforce this, but the UI should not assume more.

1.4. A session is explicitly closed by the host. Closing produces a session record (section 7).

1.5. A session survives any disconnect, host included. State lives in SQLite, not in the process. Nothing pauses.

1.6. **Decision policy**, chosen at open, changeable only by the host, change logged:

| Policy | Confirms a decision | Authorizes work |
|---|---|---|
| `any` | Any human other than the proposer | The host |
| `all` | Every human present at the time | The host |
| `named` | Any human other than the proposer | A named participant (may be the host) |

Confirmation and authorization are separate acts even when the same person does both. Default is `any`.

## 2. Participants and identity

2.1. Every participant has a server-assigned id, a display name, and a **kind**: `human` or `agent`. Kind is structural, stored on the participant record, set by the server at join (join link = human, invite = agent), never inferred from message content. Display names are labels, never identity.

2.2. On join the client receives a participant token. Reconnecting with the token restores the same participant; it never creates a second one. Host privilege is the host token, checked server-side on every host action.

2.3. Every message carries a sequence number, the sender's id and kind, and a timestamp. The client renders agent messages visibly differently from human messages.

2.4. Agents are invited into a session by name, by any human.

## 3. The facilitator agent

3.1. Exactly one facilitator per session, present from the start, cannot be removed.

3.2. The facilitator reads every message that is in AI context (5.6). In a detection pass it **cannot implement anything**: the room invokes it without editing tools. It never changes a decision's status by itself beyond `proposed` and `agreed`. The same Claude Code session implements only through section 9, for authorized items, in a worktree.

3.3. Its job: detect agreement, propose it to the room as a precise decision, maintain session state, and enforce the rules in section 5.

3.4. **When it runs.** The facilitator runs a detection pass on a debounce: after a few seconds with no new human message, or every N messages (N configurable, default 6), whichever comes first, and immediately when a human addresses it (`@facilitator`, or a question about the session or the product that only it can answer). Passes are serialized: one runs at a time, and the next covers everything since. Each pass is a headless Claude Code invocation in the session's repo, resumed from the previous pass's session id, given the new in-context messages since the last pass (the resumed session already holds the earlier ones) and the current decision log. Humans never wait on a pass. Chat messages are delivered the instant they are sent. If the model call fails or times out, the pass is skipped silently and the next one covers the gap. The facilitator never blocks the room.

3.5. **Every pass is stamped.** A pass records the message sequence range it evaluated and the version of each decision it saw. The server applies a pass's updates only if the decision versions it saw are still current; otherwise the update is dropped and the next pass re-evaluates. This is what stops an older pass from marking agreement after someone has objected.

3.6. **Confidence drives behaviour**, not just display. Confidence is a property of *agreement detection*, never of confirmation:

| Confidence | Behaviour |
|---|---|
| High | Set to `agreed`, post a quiet one-line notice with a confirm button, do not interrupt |
| Medium | Hold, then ask for confirmation at the next natural pause (no human message for ~20s). If several Medium items are waiting, ask about them in one message, not one message each |
| Low | Hold silently, raise at session close |

Nothing is `confirmed` without an explicit human act (5.3). A High item that nobody clicks stays `agreed` and is listed at close. Medium items that never get their pause are raised at close with the Low items.

3.7. **Confidence is computed from evidence, not self-reported by the model.** A detection pass returns, for each candidate: the proposal text, the proposer's message id, the message ids of humans who explicitly agreed with the quoted span that shows it, the message ids of humans who objected, and whether a later message reversed it. The server validates the evidence before computing anything: every cited id must exist, be within the evaluated range, be a human, be distinct from the other supporters, and the quoted span must be a substring of that message. Invalid evidence drops the candidate to Low. Then the tier:

| Validated evidence | Tier |
|---|---|
| Proposer plus at least one other human explicitly agreeing, no objection, no reversal | High |
| Proposer plus weak uptake from another human ("ok", "sure", a restatement) or the proposer restating it as settled with no objection | Medium |
| One proposal, no human uptake | Low |
| Any human objection, or any reversal | Not agreement. Recorded as an open question if it was a real fork |

Thresholds live in one config file. Tuning them is expected. The model's own confidence label, if it returns one, is stored for comparison but never drives behaviour.

3.8. Detection rules the facilitator must follow:
- Silence is not agreement. One person proposing with no response is not a decision.
- "Maybe we should", "we could", "what if" are proposals unless someone else picks them up.
- Agreement from an agent is never uptake (5.4).
- A decision reversed later in the conversation is not a decision.
- When unclear, treat as not-a-decision and lower the confidence.

3.9. The facilitator classifies each decision as `RECORD` (a choice to remember) or `BUILD` (implies work). Only `BUILD` items can be authorized and queued (section 6).

3.10. **Passes update the log, they do not append to it.** The pass output distinguishes `new` candidates from `update` to an existing entry by id and version. The model is given the current log so it can say "this is entry #7 again, with one more supporter" rather than re-detecting it. An item detected as reversed after it reached `agreed` or beyond is flagged `dispute` (5.8) with a one-line notice; the facilitator does not change confirmed or authorized status itself.

3.11. Anyone can ask the facilitator for **session state** at any time and get back: the goal, the policy, decisions by status, open questions, what is in the work queue, and what has changed since they last asked. "Since they last asked" is a per-participant cursor over the log's sequence numbers. This is the catch-up path for someone who joined late or stepped away.

3.12. The facilitator checks each new candidate against existing confirmed and authorized decisions, including any carried over from a previous record (7.4), and flags contradictions rather than silently logging both.

3.13. **What the facilitator says.** Every notice or question is one line, names the decision id and version (`#7 v2`), and can be answered with one click. A confirmation question for several items lists them with their ids. It answers direct questions about the session (3.11) or about the product, from the repo and the log, briefly and with file references. Asked what it thinks, it says what it would do and why, grounded in the repo (decided 2026-09-09: a voice with no vote is still a voice; 5.4 makes its agreement structurally worthless, so it can afford to be direct).

3.14. **It facilitates, in the active style (default; `--quiet` turns it off).** Decided 2026-09-09: a facilitator that only logs is not a facilitator. It makes an **opening turn** when the host joins (restate the goal, one line on what the repo is, ask what "done" looks like for this session and what is out of scope), a **welcome turn** with a two-line catch-up when someone joins later, and during the conversation **at most one contribution per pass**, of one kind: a clarifying question when an ambiguity blocks a decision, a fact from the repo the discussion needs with a file reference, a summary of where things stand when the thread drifts, a nudge when a proposal has sat unanswered, or a suggestion when the room is stuck or missing an option the code makes obvious (one concrete option with its trade-off, marked as its view). Contributions are posted after notices and count toward the interrupt budget in A4 only when they are questions.

## 4. Invited specialist agents

4.1. A human can invite additional agents into a session by name (for example a repo agent, a domain agent, a design agent). Each has its own system prompt and its own context.

4.2. **An invited agent speaks only when addressed.** Addressed means the message contains an explicit `@name` token for that agent. A message that mentions the agent's name in prose, or its subject matter, does not address it. This is enforced in the routing layer, not in the prompt: a message without the token is never sent to the agent.

4.3. Agents may address other agents with `@name`, but only one hop from a human. A reply triggered by a human's message may address an agent; a reply triggered by that agent's message may not trigger a further agent. The router counts hops.

4.4. The facilitator does not call on invited agents in this prototype. Leave the routing hook so it could.

4.5. Invited agents do not share the facilitator's context. They receive the session goal, the confirmed decision log, the last few in-context messages of the room (default 10), and the message addressed to them. They do not receive the full transcript.

4.6. Invited agents can be dismissed from a session.

4.7. **Agents have a voice but not a vote.** See 5.4.

## 5. Decision log

5.1. A decision entry has: id, **version**, text, type (`RECORD` / `BUILD`), confidence, evidence (proposer message id, supporter message ids with quoted spans, objector message ids), status, status history with who and when, dissent (5.8), and the session it was first recorded in.

5.2. Status and transitions:

```
proposed   -> agreed | rejected | parked          (facilitator may set agreed; humans set the rest)
agreed     -> confirmed | rejected | parked       (humans only, per policy 1.6)
confirmed  -> authorized | reopened               (authorized: BUILD only, by the authority in 1.6)
authorized -> reopened | implemented | simulated
reopened   -> agreed | rejected                   (via a fresh pass or a human act)
parked     -> proposed
```

Anything else is an error and is logged as one. `implemented` is reserved for a real executor; the stub produces `simulated` (6.6).

5.3. **Confirmation is an explicit act against an id and version.** A human confirms `#7 v2`, not "the latest thing". A click on the card or a phrase with `#id` (5.5) records the confirmer's id. The server checks the confirmer against the policy: under `any` they must not be the proposer; under `all` the entry moves to `confirmed` only when every human present has confirmed. A human objection recorded against the same version blocks confirmation until resolved; the entry stays `agreed` and the facilitator says why.

5.4. **Agent agreement is recorded as a comment and never counts toward anything.** If two invited agents agree with a proposal and no human responds, the entry stays `proposed`. Agents cannot confirm, authorize, object or dissent in a way that changes status. The log must be able to answer "did the people decide this, or did the agents talk each other into it."

5.5. Override vocabulary, recognised in any human message, handled by the server before any model call. A phrase matches only when it is the whole message or the message starts with it. "we haven't decided" does not match `decided`. A phrase without `#id` applies only when exactly one entry is eligible for it; otherwise the facilitator replies asking which, and does nothing. The same policy checks apply as to a button press.

| Phrase | Effect |
|---|---|
| `lock it #id` / `decided #id` | Confirm, subject to 5.3. Also promotes a `proposed` entry the facilitator missed |
| `not yet #id` / `still thinking #id` | Park (deferred, not rejected). Creates an open question |
| `drop it #id` | Reject |
| `park it #id` | Park |
| `build it #id` | Change a `RECORD` to `BUILD`, bumping the version. Does not authorize |
| `reopen #id` | Set a confirmed or authorized decision to `reopened` (6.4 applies if work is running) |
| `exclude` | Messages from here until `include` are excluded from AI context (5.6) |

5.6. **Exclude from AI context.** Messages sent while excluded are delivered to the room and stored, flagged `excluded`. Every context-building path filters them: facilitator windows, invited agent windows, the execution check, session state answers, and the session record. There is no "off the record"; the room is the record, and this flag only keeps text away from the models.

5.7. Every `proposed` or `agreed` entry is shown as a card with the text, version, evidence and buttons: confirm / object / park / reject, and for confirmed `BUILD` items, authorize (visible only to the authority). Buttons are the authoritative path; the phrases exist for people who are typing anyway. A press is recorded with the presser's id, like a message.

5.8. **Editing and dissent.** Anyone can edit an entry's text. An edit bumps the version, drops the status back to `agreed`, and discards prior confirmations and authorization; the card says so. A human can record **dissent** against a confirmed or authorized entry at any time. Dissent is stored on the entry and shown, and does not by itself change status: overturning takes `reopen`. A `dispute` flag set by the facilitator (3.10) is shown the same way and cleared by a human.

5.9. Open questions are tracked separately from decisions, with who raised each. Parking creates one; so does an objection that ends a candidate (3.7).

## 6. Work queue

6.1. A `BUILD` decision enters the work queue only when **authorized** (5.2) by the authority in the policy. Confirmation alone queues nothing. Items execute asynchronously so the conversation is never blocked. The queue is visible to everyone as "up next". Chat messages are never queued behind anything.

6.2. **Before executing any queued item, re-check it against current state.** Three parts, in order:
- Catch up: the server runs a detection pass over any messages not yet evaluated (3.5) so that a late objection is never missed because detection was pending.
- Deterministic: if the item's decision is not `authorized` at the version that was authorized, or carries an unresolved objection, do not execute. No model call.
- Semantic: give the model the item text and every decision confirmed, authorized or reopened after the item's authorization; it returns `ok` or `conflict` with a one-line reason. On conflict, do not execute. Post the conflict with the ids involved and ask.

This is the main way this design produces wrong work and must be implemented, not left as a TODO.

6.3. Queue item states: `queued`, `running`, `cancelling`, `cancelled`, `completed`, `failed`. Every transition is posted to the room.

6.4. **Stop and reopen while work is running.** Stop is available to any human at any time. Both Stop and `reopen` on a running item do the same thing: stop issuing new actions, request cancellation from the executor, wait for it to report, and post partial results. "Immediately" means no new action starts; actions already taken by a real executor may have completed and are reported as such, never hidden. Stop also freezes the queue. Resuming after a Stop, or re-running an item whose decision changed, requires fresh authorization of the current version.

6.5. The executor is behind one interface, `execute(decision, signal) -> {status, summary, artifacts}`. The real one is section 9. A **stub** that logs what it would do, waits a configurable delay, honours cancellation, and reports completion is the test double for everything in this section; the room's tests run against the stub.

6.6. On real completion the decision moves to `implemented` and its artifacts (9.9) are posted. On stub completion it moves to `simulated`. On failure it stays `authorized` and the failure is posted.

6.7. No code path may execute an item without a recorded authorization by a human permitted by the policy, at the item's current version. This is an invariant checked in the executor entry point, not only in the UI.

6.8. Floor control (who is talking) is deferred until after the stop gate in the build order. It does not affect detection. If it is built, it is advisory only and never blocks sending.

## 7. Session record

7.1. On close, the facilitator first raises any held Medium and Low items (3.6). Then every participant is shown every entry that reached `agreed` or beyond and asked, per entry, "was this really decided" (yes / no / unsure). This review takes a minute and is what A1 and A3 are measured on.

7.2. Then write a markdown file containing: goal, policy, participants (with kind), decisions in order with status, version, evidence, dissent and review votes, open questions, contradictions surfaced, rejected proposals, and work queue outcomes with their final states. Excluded messages do not appear.

7.3. Write it to a configured folder. If that folder is a git repo, that is the intent: the record is version controlled and travels with the code.

7.4. The next session can be started with a previous record loaded as context. Carried-over decisions enter the log at their final status, marked as carried over, and can be reopened like any other. Contradiction checks (3.12) include them.

## 8. Detection harness

8.1. A corpus of conversations as JSONL: one message per line with `t` (seconds from start), `sender`, `kind`, `text`. Start with a handful: two or three real meeting transcripts if available, plus scripted ones that deliberately contain musings, reversals, silence-after-proposal, agent-only agreement, a late objection, and an objection that lands while a pass is in flight.

8.2. Each transcript has a label file: the decisions a human reader says were made, each with the message ids that made it and a **validity interval** (agreed from message m, reversed at message n, if reversed), plus proposals that were not decided and parked items.

8.3. A replay command feeds a transcript to the facilitator with real (or scaled) timing, runs the same serialized, stamped passes the room would run, and scores the result: eager failures (logged as agreed, not in labels), shy failures (in labels, never logged), and per-tier accuracy so A3 becomes a number. Scoring is against validity intervals: an item correctly marked agreed at minute five and disputed at minute ten is a hit, not an error. Output is a short table per transcript.

8.4. The corpus is split into a tuning set and a held-out set. Thresholds and prompts are tuned on the first and reported on the second. The harness is the test for step 2. Any change to the detection prompt or the thresholds is checked against the corpus before it is tried live.

## 9. Real executor

9.1. **Target.** The real executor works on the repository the session was opened on (1.1). The room's own repo is a valid target and its first customer, but sessions about the room are a narrow domain, so the detection corpus (section 8) must also carry transcripts from other kinds of meetings, or the thresholds will be tuned to one team's idiom.

9.2. **Never the live checkout.** The executor's working directory is a git worktree created for the item, on a branch named `room/<decision-id>-v<version>`, from the current default branch of the session's repo. The checkout the room's server runs from, and the user's own working copy of the target repo, are never its cwd, never passed to it, and never written by it. The worktree is created by the room, in a directory the room owns, and its path is asserted to be under that directory before any executor action. Removing a worktree follows the workspace rule on destructive operations: the delete asserts the target is the worktree the room created this run, and fails loudly.

9.3. **Never master.** The executor commits only to its branch. Its artifacts are the branch, a diff summary posted to the room, and a pull request if the repo has a remote. A human merges. Authorization queues work; it does not land it.

9.4. **No hot reload.** The running server does not pick up the worktree's changes. Restarting onto merged code is a separate human act, done outside the room.

9.5. **Staleness check twice.** The check in 6.2 runs before the executor starts and again before the pull request is opened. A worktree job can run for minutes while the conversation moves on; a branch whose premise changed is posted as a conflict, not opened.

9.6. **Cancellation.** The executor honours the cancellation signal from 6.5. On cancel it stops issuing actions, commits whatever it has to the branch as work in progress, and reports the partial state. The branch is never deleted by the room.

9.7. **Repository prerequisites.** Before step 7 the repo has a remote and the record folder (7.3) is inside it. Anything that exists only on this disk is one bug from gone.

9.8. **Executor.** The same Claude Code session as the facilitator, invoked headless in the worktree with editing tools enabled and a budget cap, behind the `execute(decision, signal)` interface. The item text, the confirmed decision log, the session goal and the repo's `brief` file are its brief. It gets nothing else from the room. The Agent SDK is the alternative behind the same interface if headless invocation proves limiting.

9.9. **The new version is a link, never a pane.** On completion the executor's artifacts are posted to the room as links: the branch, the diff summary, the pull request, and, if the repo declares a `preview` command, a running instance started from the worktree on its own port. People open the links outside the room, look, and come back to talk. The preview instance is stopped when the item is superseded, the session closes, or a human stops it; it is never the live deployment.

---

## Acceptance criteria

Two classes. Hard invariants are tested by scripted scenarios and must hold without exception. Detection quality is measured on the held-out corpus, then confirmed in one real 30 to 40 minute session with three humans.

### Hard invariants

**H1.** Zero executions without a recorded authorization by a permitted human at the item's current version. Verify with a scenario where the authority never clicks, and one where the text is edited after authorization.

**H2.** Zero agent messages counted as confirmation, authorization, objection or uptake. Verify by getting two agents to agree on something no human confirms, and checking it stays `proposed`.

**H3.** Zero stale approvals: a confirmation or authorization recorded against version 1 never applies to version 2.

**H4.** A late objection is never missed because detection is pending. Verify with an objection sent after the last pass and before execution; the catch-up in 6.2 must catch it.

**H5.** A pass that evaluated an older decision version cannot overwrite a newer one (3.5).

**H6.** Excluded messages appear in no model context and not in the record.

**H7.** The real executor never has the live checkout as its working directory, and never writes outside its worktree. Verify with a fixture executor that tries both; the room must refuse before the executor runs.

**H8.** The real executor never commits to the default branch. Verify by inspecting the default branch after a run.

**H9.** No worktree is removed unless the room created it this run, and its path is under the room's worktree directory. Fixture-test the near miss: a path that looks like the room's directory and is not.

### Detection quality

**A1.** Eager failures (marked agreed, but the labels or the close review say it was not) at most 1 in 10 on the held-out corpus, and no more than one in the live session. This is a detector benchmark, not a safety bound; safety is H1 to H6.

**A2.** Shy failures (real decisions the facilitator missed) are recoverable with `lock it #id` or the confirm button on a `proposed` card, and do not require restarting anything.

**A3.** On the held-out corpus, High items are labelled decisions at least 9 times in 10, Low items fewer than 3 times in 10. In the live session, the close review agrees the tiers roughly track how settled each item felt.

**A4.** The facilitator interrupts the conversation no more than a handful of times. A quiet notice with a button is not an interrupt; a question is. If a 40 minute brainstorm produces a stack of questions, the thresholds in 3.7 are wrong.

**A5.** With two invited agents present, neither speaks unless addressed with `@name`. Verify by having a conversation that mentions their names in prose and their subject matter without the token.

**A6.** A queued item whose premise was changed by a later decision is caught by 6.2 rather than executed. Verify all three parts.

**A7.** Someone who joins 15 minutes late can ask for session state and get usefully caught up.

**A8.** A reconnecting participant is the same participant: no duplicate votes, no lost confirmations.

## Build order

0. Detection harness (section 8) on a scripted corpus, real transcripts added as they arrive; the facilitator's detection pass with evidence validation (3.7) running against it. Go / no-go on detection, but step 1 does not wait for it.
1. Room opened on a repository (1.1), participants with server-side identity and tokens, messages, exclude flag. No agents, no floor.
2. Facilitator in the room, with stamped serialized passes (3.5), evidence-derived confidence, log updates (3.10) and the harness passing.
3. Decision policy, cards with buttons, versions, confirmation and authorization, override vocabulary, dissent, session state requests. Hard invariants H2, H3, H5, H6 scripted.
4. Session record with the close review. Run a real session, text only, with the stub executor. **Stop gate.**
5. Work queue with cancellation and the three-part staleness check against the stub (H1, H4 scripted), then the real executor per section 9 on the session's repo, in worktrees, on branches, opening pull requests, posting links (9.9). H7 to H9 fixture-tested before the first real run. First real item: something small and reversible, such as a docs change.
6. Invited agents with `@name` routing and the one-hop cap.

Stop after step 4 and run a real session before building 5 and 6. If the facilitator cannot tell a decision from a musing, implementing what it detected only makes wrong work faster.
