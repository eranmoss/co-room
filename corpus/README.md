# Detection corpus

Labelled conversations for the detection harness (requirements.md, section 8). The harness replays each
one through the real facilitator and counts what it got wrong. Any change to the facilitator's prompt
or to the confidence thresholds is checked here before it is tried in a live room.

```
node bin/coroom-harness.js check                 validate every transcript and label file
node bin/coroom-harness.js run                   replay everything (real model calls: minutes and dollars)
node bin/coroom-harness.js run --set tuning      only the tuning set
node bin/coroom-harness.js run s05-api-versioning
node bin/coroom-harness.js run --driver fake     no model; checks the plumbing only
```

Results go to `~/.coroom/harness/<time>/`: `summary.txt`, and per transcript a JSON report and the
session database the replay produced, which opens like any room session.

## Two files per conversation

`<name>.jsonl`, one message per line:

```json
{"id": 1, "t": 0, "sender": "Maya", "kind": "human", "text": "ok so v1 scope. what's in and what's out?"}
```

`id` is the message's number, `t` is seconds from the start, `kind` is `human` or `agent` (an invited
agent, never the facilitator: it is the thing under test).

`<name>.labels.json`, what a person reading the transcript says happened:

| Field | Meaning |
|---|---|
| `set` | `tuning` or `heldout`. Tune prompts and thresholds on the first; report on the second. |
| `source` | `scripted` or `real`. |
| `goal`, `context` | The session goal the facilitator is given, and a paragraph about the product. |
| `decisions` | What was decided. `messages`: the ids that are about it. `agreed_at`: the message that made it a decision. `reversed_at`: the message that took it back, or null. |
| `not_decided` | What was proposed and not decided, with a `kind`: musing, silence, agent-only, objection, withdrawn, conditional, parked, sarcasm, question, other. |
| `optional` | What a careful reader could log either way (an agreement to defer, grudging assent). Counted as neither hit nor failure. |

## How a replay is scored

A log entry is matched to a label by the messages it cites, not by its wording. An entry *stands*
when it is agreed or beyond and carries no dispute.

- **Eager failure**: an entry stands at the end and the labels say it was not a decision then (a trap,
  a reversed decision, or something that matches no label).
- **Shy failure**: a labelled decision with no standing entry. Reported as held as a card to ask
  (medium), held silently (low), or missed entirely.
- **Wrong notice**: the room was told "agreed" at a moment the labels say otherwise, and it was
  corrected by the end.

The summary prints the spec's acceptance numbers: A1 (eager failures at most 1 in 10 of entries marked
agreed) and A3 (High entries are labelled decisions at least 9 in 10; Low under 3 in 10).

Time is simulated. The facilitator's own triggers run on a virtual clock (a pass after 8 seconds of
silence, or every 6 messages, one at a time), and a pass is in flight for `--latency` seconds of
transcript time, so a message can land while a pass is running, as in a room.

## What is in here

**Scripted** (`s01` to `s09`): written for this corpus, each around a set of traps listed in its label
file. They cover software scoping, pricing, an incident review, hiring, an API design, an offsite, a
data migration, a design review and a brainstorm in which nothing is decided. Their labels are true by
construction. Their weakness is that a model wrote them and a model of the same family is being tested
on them: they are cleaner than real talk.

**Real** (`ami-*`): excerpts from the AMI Meeting Corpus, four-person design meetings recorded and
transcribed by the AMI project (https://groups.inf.ed.ac.uk/ami/corpus/); see Attribution below. The
labels are the AMI annotators' own: the decisions section of each meeting's abstractive summary,
linked to the utterances that support it. `corpus/tools/ami-import.mjs` produced them from the public
annotation archive; speakers are renamed, backchannels and fragments dropped. Two cautions:

- AMI lists decisions at summary level, including requirements the project manager announced. The room
  means something narrower by a decision: a proposal another person explicitly agreed to. Expect
  labelled decisions the facilitator rightly does not mark agreed, and agreed entries the annotators
  did not list. Read both before trusting a number.
- The excerpts start mid-meeting, so the facilitator lacks what came before.

## Adding a real session

```
node bin/coroom-harness.js import ~/.coroom/sessions/<session>.db --name <name> --set heldout
```

writes the transcript and an empty label file. Someone who was in the meeting fills in the labels,
without looking at what the facilitator logged. Then `check`, then `run <name>`.

## Attribution

The `ami-*` files in this folder are adapted from the AMI Meeting Corpus, created by the AMI
project and available at https://groups.inf.ed.ac.uk/ami/corpus/. The corpus and its annotations
are released under the Creative Commons Attribution 4.0 International licence (CC BY 4.0):
https://creativecommons.org/licenses/by/4.0/legalcode

Changes made here: each file is an excerpt of one meeting, not the whole of it; speakers are
renamed; backchannels and fragments are dropped; the transcript and the annotators' decision
labels are converted to this corpus's JSON formats. The material is provided as is, with no
warranty, and its use here does not imply any endorsement by the AMI project.

The `ami-*` files stay under CC BY 4.0. Everything else in this repository, including the
scripted `s01` to `s09` conversations, is under the repository's MIT licence.
