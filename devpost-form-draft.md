# Devpost draft — Dungeon Ledger (Kiroween 2026, Frankenstein)
# DRAFT for review only — DO NOT SUBMIT.

## Project name
Dungeon Ledger

## Tagline
A real double-entry ledger that happens to be a roguelike.

## Inspiration
Budgeting apps fail the same way: they show you numbers, you feel guilty, you
stop opening the app. But a household ledger already *is* a survival game —
every expense is a hit on your remaining gold, and overspending should feel
like what it is: death. We stitched two things that were never meant to share
a body — a dead-serious double-entry accounting engine, the kind auditors
trust, and a dungeon crawler with permadeath — and made each one honest about
the other. The monster is not a metaphor layered on top of the ledger; the
monster *is* a posting in the ledger.

## What it does
Every transaction you log becomes a room in this month's dungeon. An expense
spawns a monster whose size scales with the amount — a coffee is a Bat, rent
is a Golem. Income is a treasure room; transfers are shrines. Your HP is your
remaining budget, computed from the actual books: overspend in Normal Mode and
the run dies — permadeath, no reload, the dungeon claims you. End the month
inside budget and you get a victory report card. Peaceful Mode disables
permadeath without touching the numbers.

Underneath, it is a real ledger: balanced postings on every transaction,
account types (Assets, Expenses, Income, Liabilities), a trial balance that
sums to zero by construction, one-click CSV export, and an in-browser
integrity badge that re-verifies every double-entry invariant on each change —
with an explainer dialog that says exactly what was checked, and a link to the
full automated test suite. Two fictional demo runs (a November victory and a
doomed overspend) let a first-time judge see the whole loop in one click.
Everything runs client-side; your data never leaves localStorage.

## How we built it
Plain HTML/CSS/JS ES modules — no framework, no build step, no backend —
deployed as a static site on Cloudflare Pages. Kiro CLI did the
building, spec-first: three steering docs (accounting rules, game rules, tech
rules) and three feature specs (requirements, design, tasks) drove the
implementation, agent hooks re-ran the test suite, and a local MCP server
(`validate_ledger`) exposes the same integrity checks the browser badge runs.
Correctness is enforced by property-based testing with fast-check: 151 tests,
~2,500 property checks per run, including "trial balance is zero and the
ledger verifies after *every* posted transaction", "CSV export signed amounts
sum to exactly 0", and a named regression test for the bug our review caught
(see Challenges).

The review loop is part of the build story. An independent round-1 review of
the live app found real defects; every claim was reproduced against the code
before being fixed; a round-2 review verified each fix live. The visual
identity — "Torchlit Ledger", an illuminated-manuscript-in-the-dark with
hand-drawn SVG monsters, IM Fell English display type, engraved double-rule
cards and candle-glow motion that respects prefers-reduced-motion — was
applied as one design pass and verified with full-page desktop and 390px
mobile screenshots.

*Disclosure (estimate): Kiro CLI wrote roughly 95% of the code across eight
sessions (specs, steering, hooks, ledger engine, dungeon engine, storage/CSV/
demo, UI, two review-fix rounds, design pass). Hand-written by the
developer(s), each item small and listed: (1) a CSV property test's naive
comma splitting, replaced by the app's own CSV validator; (2) a signed-decimal
exemption added to that validator so negative CSV amounts pass; (3) the
title-mark CSS size (one rule) after a Kiro edit step failed; (4) the round-2
polish fixes — combat-log derivation, the "whole rupiah" validation message
and stale-error clearing, the badge explainer dialog, the HP bar's
aria-valuenow sync, the Peaceful Mode note, the empty-state demo button; (5)
the MCP server, its wiring, tests and README docs; (6) the demo-video tour
script (public/js/tour.js, runs only with ?tour=1) and its evidence card
(public/tour-evidence.txt). (7) round-3 review fixes: user-facing error messages in rupiah instead of cents, decimal amounts now rejected instead of silently truncated, Category kept in sync with Type, an empty run banner hidden after Reset, the Category re-sync after a successful post, "an expense/an income" grammar, the "1 check" badge grammar and strict budget-editor parsing, plus 3 tests. Items 4–7 were hand-built
because Kiro's monthly credit limit was reached mid-project; Kiro's remaining
planned work was completed by hand and is disclosed here.*

## How Kiro was used
- **Surface:** Kiro CLI (not the IDE, Web or Crew). Eight prompted sessions in
  the terminal, one per milestone: project layer, ledger core, dungeon engine,
  persistence/export/demo, UI, UI polish, review fixes, design pass.
- **Spec-driven, not vibe coding:** `.kiro/specs/` holds three specs
  (ledger-core, dungeon-run, persistence-export), each with EARS-style
  requirements.md, design.md and tasks.md, written before the code.
- **Steering:** `.kiro/steering/` has accounting-rules.md (every transaction
  balances, integer cents, ledger is the source of truth), game-rules.md (HP =
  remaining budget, permadeath, deterministic rooms) and tech-rules.md (static
  only, pure modules with no DOM at import time). Every session started from
  these.
- **Hooks:** two JSON hooks in `.kiro/hooks/` run the test suite when ledger.js
  or dungeon.js is saved and after a completed task.
- **MCP:** `mcp/ledger-tools.js` is a stdio MCP server with a `validate_ledger`
  tool, registered in `.kiro/settings/mcp.json`. It runs the same checks as the
  in-browser badge, plus the CSV invariants.
- **Property-based testing:** fast-check properties for balance conservation,
  determinism, no mutation of the ledger by the game layer, HP bounds, and the
  CSV round trip. 151 tests, 2,550 property checks.
- **Custom agents and powers:** not used.
- **Honest split:** roughly 95% of the code was written by Kiro CLI (our
  estimate). The hand-written parts are listed individually in the disclosure
  above.

## Challenges
The hardest part was keeping the game honest with the books. HP must equal
remaining budget; monster HP must derive from real posting amounts; permadeath
must trigger exactly when the ledger says you overspent — no fudged game
state. Property-based testing caught edge cases example tests never would.
The round-1 review then caught a real one the suite had missed in the *file
format*, not the math: the CSV export omitted its trailing newline, so any
reader that counts newlines (wc -l, naive splitters) silently dropped the last
posting — a dinner with friends worth Rp 280.000 — and the exported books
looked unbalanced by exactly that leg. The ledger was never wrong; the file
was. Fixed, and guarded by a named regression test ("toCsv ends with a single
trailing newline") plus a demo-export property that sums every signed amount
to exactly 0. Round 2 verified the export live, byte for byte.

## Accomplishments we're proud of
A judge can verify everything we claim, live: the green "Ledger verified"
badge re-checks the books on every change and explains itself; the MCP server
validates the demo ledger end-to-end (78 integrity checks, trial balance 0,
CSV sum exactly 0); the repo's test suite runs 151 tests in seconds. The game
loop is complete — log, spawn, fight, die or win, export — and the permadeath
doomed demo dies exactly when the books say it should. And the project already
survived the workflow it advertises: AI-built, independently reviewed, bugs
found, fixed, and re-verified, with every step visible in the git history.

## What we learned
Property-based tests catch what examples miss — but only for the properties
you think to write. Our ledger math was provably sound while the export
*format* quietly dropped a row; the review loop caught what the suite didn't.
Spec-first development with Kiro kept eight sessions of AI-written code
coherent enough that an external reviewer could audit it cold.

## What's next
Subscription Boss: recurring expenses (rent, streaming) as a boss that
respawns monthly until you slay the subscription. Shared party mode (a
household dungeon), calendar import, and category bosses with their own
mechanics.

## Built with
kiro, fast-check, javascript, html5, css3, svg, model-context-protocol,
cloudflare-pages, localstorage

## Links
- Live: https://dungeon-ledger.pages.dev
- Repo: https://github.com/dannytungadi5/dungeon-ledger (MIT, with /.kiro)
- Video: (to be added after upload)

## Category
Frankenstein — stitching a double-entry accounting engine onto a roguelike,
and keeping both honest.


## Video
YouTube link: [PASTE YouTube link after upload]
