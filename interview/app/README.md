# On-Call Triage

A demo on-call dashboard over six made-up incidents.

- Top row: open incidents, incidents that need attention, affected services, and the error rate now.
- Timeline: the error rate over the last six hours, with one marker per incident. Click a marker to open its incident.
- Incident panel: the selected incident, its history, and a Resolve or Reopen button.
- Queue: all incidents, sortable by severity, incident, service, status, owner and last update. A second view shows only "Needs attention".

It has no npm dependencies. A fresh checkout or git worktree runs with no install step.
Data is in memory. Restarting the server or pressing "Reset demo data" restores the seed.
The page loads its fonts from Google Fonts and falls back to system fonts when offline.

## Run

Needs Node 20 or newer.

    npm start

This runs `node src/server.js` and serves http://127.0.0.1:4300/.

## Check

    npm test

This runs `node --test`. It takes well under a second.

## Port and host

- `PORT` sets the port. Default is 4300.
- `HOST` sets the bind address. Default is 127.0.0.1.

Two copies can run side by side:

    PORT=4300 npm start
    PORT=4301 npm start

The page footer shows the short git commit and the port the server is running from.
It adds "+ local changes" when the checkout has uncommitted changes.
Use it to tell the baseline from a candidate.

The page uses only relative URLs, so it also works behind a reverse proxy that adds a path prefix (a test checks this).

`.coroom.json` tells Co-Room how to preview and check the repo.

## Where the attention rule lives

`src/triage.js`, function `needsAttention(incident)`.
It is the only place that decides what shows up in "Needs attention".
The server calls it once per incident. The count in the top row and the queue are both built from that result.

An incident needs attention when it is open and nobody owns it. Open means new or reopened.

The tests for the rule are in `test/triage.test.js`.
`test/app.test.js` has two tests that show the count and the queue use the same rule:
"the Needs attention count and the queue agree after every action" and "with a different rule, the count and the queue both change".

## Seed data

| Id | Severity | Service | Title | Status | Owner | Needs attention |
|---|---|---|---|---|---|---|
| INC-101 | sev1 | checkout-api | Checkout requests failing with 502 | new | none | yes |
| INC-102 | sev2 | search | Search p95 latency above 2 seconds | new | none | yes |
| INC-103 | sev3 | notifications | Email queue backlog is growing | new | Maya | no |
| INC-104 | sev1 | payments | Card payments failing for EUR accounts | resolved | Daniel | no |
| INC-105 | sev2 | auth | Single sign-on redirects in a loop | resolved | none | no |
| INC-106 | sev2 | dashboards | Chart service returns stale data | reopened | Priya | no |

The error-rate timeline is built from the seed (`src/timeline.js`), so it is the same on every start.

## Files

- `src/triage.js`: the attention rule.
- `src/seed.js`: the six seed incidents.
- `src/timeline.js`: the error-rate series, built from the seed.
- `src/store.js`: in-memory store with resolve, reopen and reset.
- `src/app.js`: HTTP routes, the summary numbers and static files.
- `src/server.js`: entry point. Reads PORT, HOST and the git commit.
- `public/`: the page (HTML, CSS, JS).
- `test/`: tests for the rule, the store and the API.
