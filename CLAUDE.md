# co-room

A shared room where people and their Claude Code agents decide on changes to a repo and have them
built.

## Rules for any session here

- Never commit unless explicitly asked. Push only on explicit instruction.
- Replies short and plain. UI compact. After UI work, screenshot and review it.
- No secret value in a git-tracked file. Never commit a real `.env`.
- Anything that deletes must prove its target is disposable (under `/tmp` or a directory created
  in the same run). No `2>/dev/null`, `|| true` or `ignore_errors` on a destructive call. New code
  that deletes, moves or overwrites runs against a scratch copy first.
- Open source first: look for an existing tool before building a custom one.

## Run it

```
npm ci
node --test                               # not `node --test test/` (fails on Node 24)
node bin/coroom.js app --port 4411        # control center: start rooms, launch apps, open to guests
```

- Rooms are served under `/s/<id>/…`. The console is owner-only (`~/.coroom/owner-token`).
- One SQLite DB per room in `~/.coroom/sessions`. Builds run in git worktrees under
  `~/.coroom/worktrees/<session>/<id>-v<n>` on branches `room/<key>/<id>-v<n>`.
- Guests come in through a tunnel; with ngrok, its "Visit Site" warning page shows first.
- Default `--roots` is the parent of the folder you start it from. Pass `--roots` to narrow it.
- A repo is offered as an app when its `.coroom.json` has a `preview` command.

## How the code is laid out

- `bin/coroom.js` CLI. `src/app.js` control center. `src/server.js` one room. `src/home.js` and
  `src/page.js` the two pages.
- `src/home.js` and `src/page.js` are server-side template literals. Client code inside them must
  contain no backticks, no `${` and no backslashes. Edit with an exact-string replace and assert
  the old string occurs once.
- `src/decisions.js` decision states: proposed → agreed → confirmed → authorized → implemented.
- `src/executor.js` + `src/queue.js` build a decision in a worktree, run the repo's check, retry
  with the check output (default 2 fix attempts, `COROOM_FIX_ATTEMPTS`).
- `src/agents.js` invited and guest agents, review assignments with a second verification pass.
- `src/installer.js` the guest agent package; it follows the agent command's imports.
- `src/facilitator/` the room's own Claude Code (headless). `src/providers/codex.js` Codex option.
- `src/env.js` what environment agents and launched apps get. `src/preview.js` runs a built
  change from its worktree and proxies it under `/preview/<slug>/`.
- `src/record.js` the session record written into the repo on close.
- `src/harness/`, `bin/coroom-harness.js`, `corpus/` replay labelled conversations through the
  facilitator and score what it detected.
