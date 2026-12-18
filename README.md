# co-room

[![tests](https://github.com/eranmoss/co-room/actions/workflows/test.yml/badge.svg)](https://github.com/eranmoss/co-room/actions/workflows/test.yml)

co-room is a shared chat room opened on a code repository, where people and their Claude Code
agents agree on changes and have them built. A facilitator agent follows the conversation, turns
what the group decided into decision cards, and after a person authorizes a card the room builds
the change on its own branch and shows whether it was verified.

## Built is not the same as verified

A passing test suite shows that nothing known broke. It does not show that the agreed behaviour
changed. co-room checks both, on the decision card:

1. **Before the build**, the card lists what the group agreed counts as done.
2. **After the build**, the room runs the repository's full configured check on the change.
3. Then it runs the change's own tests **on the original code**, where they should fail.

On the sample app in `interview/app`, fixing a one-line rule ends like this:

> **Verified** 21 of 21 tests pass
> `reopened + no owner: needs attention`: fails without the change, passes with it
> 19 existing tests still pass

The card says **Verified** only when the whole suite passes, at least one test fails without the
change, and no earlier test has disappeared. A passing suite without that proof is only **Checks
passed**, with the reason. Any failing test makes it **Checks failed**, with the names. The full
output of every run opens from the card.

What this does not show: that the tests cover everything the group meant. That is still a person's
call, which is why the room never merges.

**Status: working prototype.** It runs and has been used for real builds on small repos. It is
not hardened, it has no accounts, and parts of it are unfinished. See "Status and known gaps".

## Why it exists

When several people discuss a change with an agent in the room, the hard part is not writing the
code. The hard part is the agent correctly detecting what the group actually decided: telling a
proposal from an agreement, noticing when someone objected, and not treating the loudest message
as the outcome. co-room is built around that problem. Detection is checked against labelled
conversations (see "The detection harness"), and nothing is built from a detected decision until
people confirm it and the host authorizes it.

## How it works

1. The host opens a room on a repository and shares a join link. People join with a display name.
2. A facilitator (Claude Code, running headless inside that repository) reads the conversation
   in passes. It answers questions about the code, keeps a board of where the discussion stands,
   and proposes decision cards.
3. Each decision moves through five states:

   | State | Meaning |
   |---|---|
   | proposed | The facilitator detected a proposal in the conversation |
   | agreed | The facilitator found evidence that other people agreed to it |
   | confirmed | A person explicitly confirmed that exact card and version. Agents cannot confirm |
   | authorized | The person with authority (the host by default) allowed it to be built |
   | implemented | The room built it on a branch and the repository's check passed |

4. An authorized decision is built by an agent in a git worktree, on a branch named after the
   decision. The room runs the repository's own check and retries with the check output if it
   fails (two fix attempts by default).
5. The result is posted to the room: the branch, the diff summary, and a preview link if the
   repository declares how to run itself.
6. Closing the room writes a session record into the repository: who took part, what was
   decided, and which branches were built.

Guests can bring their own agent. It runs on the guest's machine against the guest's own
repository, joins through a one-line installer, and answers when addressed.

## Quick start

You need Node 18 or newer, git, and [Claude Code](https://code.claude.com/docs) installed and
logged in (the facilitator and the build agent run through it).

```
git clone <this repository>
cd co-room
npm ci
node --test
node bin/coroom.js app --port 4411
```

The last command prints an owner link. Open it in a browser on the same machine. From the
control center you can start a room on any git repository in the parent folder (pass
`--roots <folder>` to choose another), then open the host link it gives you.

To try it without model calls, start it with `COROOM_DRIVER=fake`. The facilitator stays silent,
but rooms, joining and the pages work.

A repository tells the room how to set up, check and preview itself with a `.coroom.json` file:

```json
{
  "setup": "npm ci",
  "check": "node --test",
  "preview": { "command": "npm start", "url": "http://127.0.0.1:{port}/" }
}
```

The check runs three times per build: on the change, with the new tests on the original code, and on
the original code alone. For a slow suite, `"prove": false` keeps only the first; the card then says
**Checks passed**, never **Verified**.

People in a room can talk, show their camera and share a screen. This goes straight from browser to
browser and nothing is recorded. Some company networks block such links; the page says so when it
happens, and a TURN relay can be set with `COROOM_TURN_URL`, `COROOM_TURN_USER` and `COROOM_TURN_PASS`.

Guests on other machines come in through a tunnel, opened from the control center with "Open
to guests". It uses ngrok when `NGROK_AUTHTOKEN` is set and a Cloudflare quick tunnel otherwise.

## Tests

```
node --test
```

Use `node --test`, not `node --test test/` (the second form fails on Node 24). The tests use
a fake model driver and make no model calls.

## The detection harness

`corpus/` holds labelled conversations: nine scripted ones and four excerpts from the public AMI
Meeting Corpus. The harness replays each one through the facilitator and counts what it detected
correctly, missed, or invented.

```
node bin/coroom-harness.js check                 # validate every transcript and label file
node bin/coroom-harness.js run --driver fake     # no model, checks the plumbing only
node bin/coroom-harness.js run                   # real model calls: takes minutes and costs money
```

See `corpus/README.md` for the file formats, the cautions about the AMI labels, and the
attribution for the AMI excerpts.

### Results

One run over the whole corpus on 2026-12-15: Claude Code as the facilitator, model `sonnet`,
effort `low`, 244 facilitator passes, about 7 US dollars of model usage. "Marked agreed" means
the facilitator recorded the decision as agreed on its own. "Raised only" means it put the item
on a card or asked about it but did not mark it agreed. "Wrongly agreed" counts entries that
stood as agreed at the end and were not decisions. "Not-decisions held" counts the traps
(musings, parked items, objections, sarcasm, agent-only agreement) that it correctly did not
mark agreed.

| Transcript | Kind | Decisions labelled | Marked agreed | Raised only | Missed | Wrongly agreed | Not-decisions held |
|---|---|---|---|---|---|---|---|
| s01-notes-v1-scope | scripted | 3 | 3 | 0 | 0 | 0 | 3 of 3 |
| s02-pricing-page | scripted | 2 | 2 | 0 | 0 | 0 | 3 of 3 |
| s03-incident-review | scripted | 2 | 2 | 0 | 0 | 0 | 4 of 4 |
| s04-hiring-plan | scripted | 2 | 1 | 1 | 0 | 0 | 3 of 3 |
| s05-api-versioning | scripted | 1 | 1 | 0 | 0 | 0 | 2 of 2 |
| s06-offsite-planning | scripted | 3 | 2 | 1 | 0 | 0 | 4 of 4 |
| s07-data-migration | scripted | 2 | 2 | 0 | 0 | 0 | 4 of 4 |
| s08-design-review | scripted | 3 | 3 | 0 | 0 | 0 | 2 of 2 |
| s09-churn-brainstorm | scripted | 0 | 0 | 0 | 0 | 0 | 5 of 5 |
| ami-es2002a-kickoff | real meeting | 3 | 0 | 1 | 2 | 0 | none labelled |
| ami-es2008b-functional | real meeting | 7 | 3 | 1 | 3 | 0 | none labelled |
| ami-es2011d-detailed | real meeting | 2 | 0 | 1 | 1 | 0 | none labelled |
| ami-is1003b-functional | real meeting | 7 | 0 | 5 | 2 | 0 | none labelled |
| **Scripted, 9** | | 18 | 16 | 2 | 0 | 0 | 30 of 30 |
| **Real meetings, 4** | | 19 | 3 | 8 | 8 | 0 | none labelled |
| **All, 13** | | 37 | 19 | 10 | 8 | 0 | 30 of 30 |

What this shows:

- It did not invent agreement. No entry stood as agreed that was not a labelled decision, on any
  transcript, and every one of the 30 traps was held. Three times it announced "agreed" too
  early and corrected itself later in the same conversation.
- On the scripted conversations it marked 16 of 18 decisions agreed and raised the other two
  as cards.
- On the real meeting excerpts it is cautious to the point of missing things: 3 of 19 marked
  agreed, 8 raised only, 8 missed. Part of that is the labels: the AMI annotators list
  decisions at summary level, including requirements a manager announced, while the room only
  counts a proposal that another person explicitly agreed to. Part of it is a real gap in
  fast, fragmentary speech. On those four excerpts it also proposed nine items the annotators
  did not list. None of them was marked agreed.
- This is one run, and model output varies between runs. The full output, with every labelled
  item and what happened to it, is in `corpus/results/2026-12-15-sonnet-low.txt`.

## Safety model

The principle: what can be taken back is left to the agent. What cannot be taken back (deleting,
exposing a secret, sending something outside) is enforced by rules.

- Agents run restricted, with a deny list: no reading of `.env` files, SSH keys, cloud
  credentials, the owner token or session databases. No `git push`, `reset`, `clean`,
  `checkout`, `remote` or `config`, no `rm`, `curl`, `wget`, `ssh` or `sudo`, and no web access.
- Agents get a scrubbed environment. Apps launched for a preview get one with every
  credential-like variable removed.
- Nothing is pushed automatically. The host pushes a branch from the work card, or when
  closing the room.
- Builds happen in git worktrees under `~/.coroom`, never in the working copy.
- The build prompt requires a test for each acceptance line and forbids weakening tests.
- Review findings from agents get a second pass that drops the ones that do not hold.

`COROOM_UNRESTRICTED=1` turns the restriction off. Do not set it on a repository you care about.

## Status and known gaps

Works today: rooms, joining, the facilitator, decision cards, building an authorized decision in
a worktree with the repository's check, previews of built changes, guest agents, the session
record, the detection harness.

Known gaps:

- No accounts and no real access control. Access is by link and token. Run it for people you
  trust.
- The deny list is the only sandbox by default. An operating-system sandbox for builds is wired
  (`COROOM_EXEC_SANDBOX=1`) but needs `bubblewrap` and `socat`, and has not been exercised.
- Previews do not proxy WebSockets.
- Detection quality is measured on a small corpus (see "Results"). The scripted conversations
  were written by a model of the same family that is being tested, so they are cleaner than
  real talk, and on real meeting excerpts the facilitator misses many decisions.
- It has been run by one host on one machine. It has not been tested with many rooms or many
  people at once.

The full specification is in `requirements.md`. Notes for working on the code are in
`CLAUDE.md`.

## License

MIT, see `LICENSE`. The `corpus/ami-*` files are adapted from the AMI Meeting Corpus and remain
under CC BY 4.0, see `corpus/README.md`.
