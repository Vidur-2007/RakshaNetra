# Progress log: Laptop A

## Done

### Phase 0: bootstrap (tag `bootstrap`, commit 2685653, 11 Dec 2026)

- Repo hygiene: `CLAUDE.md`, `.claude/settings.json`, `.githooks/commit-msg` with the root `prepare` script, progress logs, `.env.example`, five rate-limit buckets, `features` flags in `/api/health`.
- Contracts: `brand.ts`, `hash.ts`, `snow.ts` (SPEC §7.1–§7.3 and the HTTP bodies), eight fixtures in `packages/contracts/fixtures/snow/`.
- Packages: `@akshi/agents` (`runCase` placeholder and the `Toolbox` type), `@akshi/media` (stub and contract test), `@akshi/extension` (builds, loads an empty popup).
- All §2.4 dependencies installed once. LangGraph web, Louvain, PageRank and MiniSearch were run in a throwaway script.
- Web wiring: feature folders, registry, 16 placeholder routes, navigation, handoff, i18n namespaces and `{{app}}`, Dexie version 4, PWA manifest from `BRAND`, `nav.*` and `navDesc.*` in four languages.
- Verified: typecheck, lint, 913 tests (three full runs in a row), web, extension and API builds; Playwright on desktop and mobile Chrome: 63 passed, 37 skipped by the kit's own per-project rules. A fresh clone installs, typechecks and builds.

### Phase 1: investigation agents (`packages/agents`)

- `runCase`, `reconcile`, `templateSummary` and `loadAgents` (SPEC_A §3). The graph runs on `@langchain/langgraph/web`; the state-machine fallback was not needed.
- Planner classification, all nine agents, findings with stable ids, the §3.4 rules, summaries in four languages, abort, and a step that fails without stopping the case.
- 111 tests: every reconciliation rule, each input type, the digital-arrest inputs with the fixtures as tool outputs (same verdict, risk and confidence as the fixture), offline, every tool failing, aborted.
- Checked once by hand in Chromium with a Vite bundle: a case runs and aborts; LangGraph is a separate chunk (252 KB gzipped) loaded by the first case or `loadAgents()`.

## In progress

## Deferred

- Playwright on Edge was not run in the bootstrap (the project exists: `--project=desktop-edge`).

## Known issues

- Engine fuzz test: input #400 (50 KB chat) takes about 1.2 s on Laptop A when every core is busy, over its 1 s limit. The untouched kit fails the same way there. The engine tests now run after the other projects (`sequence.groupOrder` in `packages/engine/vitest.config.ts`); the limit is unchanged. If it still fails on a slower laptop, close other programs or run `npx vitest run --project @akshi/engine`.
- `npm audit`: 1 critical (`cross-spawn`, command injection on Windows) and 11 moderate. Not fixed, to keep one install for all laptops. Review after the final merge.
- `nav.*` and `navDesc.*` in hi, te and bn were written by AI and need a native reader.
- Vercel is not connected to the repository yet, so there are no preview URLs.
- Any photo with more than 25 characters of readable text counts as a message screenshot (SPEC_A §3.3), so it gets only the quick metadata check, not the AI-image model. A sample "police ID" with a lot of text would miss the demo's AI-image signal: keep the text on that image to 25 characters or less, or change the rule before the demo.
- The hi, te and bn case summaries were written by AI and need a native reader.

## Decisions

Phase 1:

- `message → link` is a subgraph, because LangGraph finishes all parallel nodes before the next ones start; as plain nodes, the link check would wait for a slow voice note.
- The graph state holds only routing. The CaseFile lives in a small store, so parallel steps can show "running" without overwriting each other.
- `Toolbox` has one extra, optional tool, `analyzeVideo`: §3.1 has no tool for video although the planner routes it. `CaseInput` has an optional `earlierCases` for the Intel agent; sample cases and cases that were not scams are ignored.
- The model choice is the toolbox's: it adds `useModel` from the person's Media Lab setting. The agents never ask for it.
- Offline or not-available checks end as `skipped` with the reason; `failed` means a tool threw. If nothing could be checked, the summary says so instead of "No warning signs found".
- Findings on message screenshots from `quickImageSignals` are shown but not scored: §3.4 gives no risk for them.
- `entities.domains` leaves out official sites and link shorteners, so unrelated cases are not joined through them. Official links are still looked up, after the doubtful ones (at most 5 in all).
- An aborted run rejects with the signal's reason, after one last update that ends the open steps.
- New finding id: `plan.unreadable_input` (info).

Phase 0:

- `.claude/settings.json` also sets `attribution.sessionUrl: false` (the docs list three parts now, not two).
- Fixtures come from `npm run snow-fixtures` (`scripts/build-snow-fixtures.ts`). Scores come from the real engine, case numbers follow SPEC_A §3.4. Edit the script, not the JSON.
- `scanIds` is `[]` in both case fixtures, because no matching scan exists in `db.scans`. File hashes in fixtures are of a stand-in text; text and QR evidence hashes are real.
- The link finding for a new certificate is `link.new_certificate` (SPEC_A §3.5 gives no id for it).
- `@akshi/contracts/brand` is an extra entry point that does not load zod.
- `/guardian` is in the Learn menu. `PRIMARY` in `nav.ts` holds the six main pages; they show in the command palette until B places them in the shell.
- `clearHistory()` (used by `?demo=1`) keeps `db.guardian`, as it keeps the trusted contact. "Delete everything" clears every table and then deletes the database.
- `storageCounts()` also counts the new tables, so B can list them in the privacy panel without touching `db.ts`.

## Requests

Notes for the other laptops:

- B: the service worker precaches every built JS chunk under 6 MB. When three, transformers.js, c2pa-web and LangGraph arrive, add them to `globIgnores` in `vite.config.ts`, or every visitor downloads them.
- B: `/rehearsal/:id`, `/case/:id` and the others all read `?h=` once. React StrictMode runs effects twice in development, so call `takeHandoff` behind a ref.
- C: a content script cannot use `import`. Build `content.ts` separately as an IIFE once it shares code with another entry (comment in `apps/extension/vite.config.ts`).
