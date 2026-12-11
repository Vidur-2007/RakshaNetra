# Progress log: Laptop A

## Done

### Phase 0: bootstrap (tag `bootstrap`, commit 2685653, 11 Dec 2026)

- Repo hygiene: `CLAUDE.md`, `.claude/settings.json`, `.githooks/commit-msg` with the root `prepare` script, progress logs, `.env.example`, five rate-limit buckets, `features` flags in `/api/health`.
- Contracts: `brand.ts`, `hash.ts`, `snow.ts` (SPEC §7.1–§7.3 and the HTTP bodies), eight fixtures in `packages/contracts/fixtures/snow/`.
- Packages: `@akshi/agents` (`runCase` placeholder and the `Toolbox` type), `@akshi/media` (stub and contract test), `@akshi/extension` (builds, loads an empty popup).
- All §2.4 dependencies installed once. LangGraph web, Louvain, PageRank and MiniSearch were run in a throwaway script.
- Web wiring: feature folders, registry, 16 placeholder routes, navigation, handoff, i18n namespaces and `{{app}}`, Dexie version 4, PWA manifest from `BRAND`, `nav.*` and `navDesc.*` in four languages.
- Verified: typecheck, lint, 913 tests (three full runs in a row), web, extension and API builds; Playwright on desktop and mobile Chrome: 63 passed, 37 skipped by the kit's own per-project rules. A fresh clone installs, typechecks and builds.

## In progress

## Deferred

- Playwright on Edge was not run in the bootstrap (the project exists: `--project=desktop-edge`).

## Known issues

- Engine fuzz test: input #400 (50 KB chat) takes about 1.2 s on Laptop A when every core is busy, over its 1 s limit. The untouched kit fails the same way there. The engine tests now run after the other projects (`sequence.groupOrder` in `packages/engine/vitest.config.ts`); the limit is unchanged. If it still fails on a slower laptop, close other programs or run `npx vitest run --project @akshi/engine`.
- `npm audit`: 1 critical (`cross-spawn`, command injection on Windows) and 11 moderate. Not fixed, to keep one install for all laptops. Review after the final merge.
- `nav.*` and `navDesc.*` in hi, te and bn were written by AI and need a native reader.
- Vercel is not connected to the repository yet, so there are no preview URLs.

## Decisions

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
