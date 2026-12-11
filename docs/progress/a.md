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

### Phase 2: link check, case summary and web toolbox

- `GET /api/intel/url`, `GET /api/intel/dns` and `POST /api/case/summary` (SPEC_A §4); helpers in `api/_lib/a/`.
- `apps/web/src/features/agents/toolbox.ts`: `createToolbox({ signal, useModel })` (SPEC_A §5). Used by the case pages (Phase 3).
- Engine: `brandsNamed` and `foreignBrands` are exported for the page scanner. The product name in the engine strings and the link-check user agent comes from `BRAND`.
- Tests: link check 57, case summary 29, toolbox 14, engine 5. All 1,128 tests, typecheck, lint, web build and API bundles pass.

Local run on 11 Dec 2026 with `npm run dev:api`. This is the result without API keys. All three answers are valid `LinkIntel`.

| Lookup            | `https://sbi.bank.in/`            | `https://bit.ly/`            | `https://example.com/`            |
| ----------------- | --------------------------------- | ---------------------------- | --------------------------------- |
| Redirects         | none                              | 1, to `https://bitly.com/`   | none                              |
| Domain age        | 487 days                          | 8,430 days                   | 11,442 days                       |
| Safe Browsing     | not checked (no key)              | not checked (no key)         | not checked (no key)              |
| First certificate | null (crt.sh failed)              | null (crt.sh failed)         | null (crt.sh failed)              |
| DNS               | resolves, MX, DMARC `p=reject`    | resolves, MX, DMARC `p=none` | resolves, no MX, DMARC `p=reject` |
| Page              | read; names SBI, BHIM, UIDAI, RBI | read; no brands              | read; no brands                   |
| Findings, risk    | none, 0                           | none, 15 (short link)        | none, 0                           |

- `https://tinyurl.com/example` was followed to `https://www.example.com/`, and the facts are those of `example.com`.
- `https://sbi.co.in/` redirects our checker to `https://sbi.bank.in/missing.html`, which is not a page we can read (`fetched: false`). The other lookups work.
- `/api/intel/dns?domain=sbi.co.in` found SPF, DMARC and MX. `/api/case/summary` answers 503 without a key, as planned.
- Time per link: 0.5 to 0.9 s when crt.sh fails at once, 4 to 5 s when it hangs.

### Phase 3: case pages (`apps/web/src/features/agents/`)

- `/case` (list, empty state, sample case), `/case/new` (`?h=` handoff or its own form with text and up to 10 files) and `/case/:id` (verdict, live timeline, tabs per agent, evidence with copy and verify, similar sample scams, actions). `/case/:id?print=1` is the printable report.
- A run belongs to `case/runs.ts`, not to a page, so it goes on while the person uses other pages. Every update is saved to `db.cases`, originals to `db.evidenceBlobs`, and reports to `db.mediaReports`, `db.voiceReports` and `db.paymentReports`, so `/media/:id` and `/voice/:id` can open them.
- Strings complete in en, hi, te and bn, with a title for every finding id.
- API keys: Groq and Gemini are in `.env` on Laptop A and answer. `/api/case/summary` works live in en and hi. Models: `GROQ_MODEL=openai/gpt-oss-120b`, `GEMINI_MODEL=gemini-3.1-flash-lite`.
- Run in Chromium on 11 Dec 2026 (`npm run dev`): a message with an `example.com` link, a photo and an audio file finished in 4.2 s with real Message, Link and AI summary steps; Media and Voice showed "Not available on this branch". Verify found all three originals unchanged, and changed after their stored copies were replaced. Checked at 360 px and 1280 px, day and night, English and Telugu, and as a PDF.

## In progress

- **`SAFE_BROWSING_API_KEY` is still empty**, so Safe Browsing was tested with fakes only. The request follows Google's v4 docs; the platform value `ANY_PLATFORM` was not confirmed with a live call.

## Deferred

- `checkPayment` returns "unreadable" until Phase 4 and `similar` returns `[]` until Phase 5.
- Playwright on Edge was not run in the bootstrap (the project exists: `--project=desktop-edge`).

## Known issues

- Engine fuzz test: input #400 (50 KB chat) takes about 1.2 s on Laptop A when every core is busy, over its 1 s limit. The untouched kit fails the same way there. The engine tests now run after the other projects (`sequence.groupOrder` in `packages/engine/vitest.config.ts`); the limit is unchanged. If it still fails on a slower laptop, close other programs or run `npx vitest run --project @akshi/engine`.
- `npm audit`: 1 critical (`cross-spawn`, command injection on Windows) and 11 moderate. Not fixed, to keep one install for all laptops. Review after the final merge.
- `nav.*` and `navDesc.*` in hi, te and bn were written by AI and need a native reader.
- Vercel is not connected to the repository yet, so there are no preview URLs.
- Any photo with more than 25 characters of readable text counts as a message screenshot (SPEC_A §3.3), so it gets only the quick metadata check, not the AI-image model. A sample "police ID" with a lot of text would miss the demo's AI-image signal: keep the text on that image to 25 characters or less, or change the rule before the demo.
- The hi, te and bn case summaries were written by AI and need a native reader.

- crt.sh was overloaded on 11 Dec 2026: 404, 502 or no answer. One request worked after 6.8 s (493 certificates, read correctly), but our limit is 4 s. Expect `certFirstSeen: null` in most cases, so do not build the demo on it.
- The page scanner reads the HTML as delivered. A login form that a script draws later is not seen.
- Some sites refuse automated visitors or send them to an error page; then `page.fetched` is false.
- The domain of a site builder (`something.vercel.app`) is the builder's, so its age says nothing about the page.
- The words the summary guard rejects in hi, te and bn need a native reader. So do the case page strings (`features/agents/locales`, marked `_review: pending`).
- Each agent's one-line summary in the timeline is English in every language, because the contract has one English string. Finding titles are translated.
- The first case after a fresh `npm run dev` can end as "Check stopped": Vite finds LangGraph, prepares it and reloads the page. Start the case again. The built site does not do this. Before a demo on the dev server, run one case first.
- The sample case's photo and voice note have no original file, so Verify says they cannot be compared. Its text and QR code can be verified.
- Without IndexedDB (some private windows) cases last until the tab closes.

## Decisions

Phase 3:

- The AI summary only describes. The verdict sentence before it and the advice after it are ours (`withOurAdvice`). In a live test, a model turned the finding "tells you not to talk to anyone" into advice to do that.
- No verdict is shown until the results were weighed up, and "could not be checked" has its own header. `verdict` starts as `no_signs`, which would read as a result.
- A case whose page was closed while checking is shown as stopped; it does not resume.
- Originals are matched to evidence by SHA-256, because the planner gives the evidence ids.
- The WhatsApp message holds the result and our summary, never the case title, which quotes the sender.
- "Download report" opens `?print=1` and the print dialog; the browser saves the PDF.
- The case title ends at a whole word. `Evidence.label` stays the first 60 characters, as in the contract.

Phase 2:

- The link check finishes within 5 s, not 8: the link agent waits 6 s (§3.3) and would lose a later answer. Domain age and certificate start before the redirects are known.
- Safe Browsing uses v4 (JSON documented, no shutdown announced). Every address on the way is checked. Google allows a warning only while its answer is valid, so the cache time drops to that (about 5 minutes) when there is a match. A saved case shows the result as it was when checked.
- The base risk is the higher of the link and its destination. When the destination is worse, there is a finding: `link.risky_destination` (new id).
- `link.password_form` and `link.brand_mismatch` together add 20 once. A brand in the title alone is a `notice`, because news sites name banks too; with a password form it is a `warning`. Bank and government sites never count as a mismatch.
- Findings never quote the page, so page text cannot reach the AI through them.
- `finalUrl` is null when the link leads to anything but a public http(s) address.
- The summary guard also rejects "1930" unless a finding contains it (§4.3 allows no new numbers). The app's own summary names 1930.
- The AI summary needs the AI second opinion switched on, because the app promises that nothing leaves the device otherwise. For the demo, turn it on in Settings. The link check runs whenever the person is online, like the kit's link expansion.
- Before a link is sent, the toolbox removes the user name, the fragment and query values that look like personal details. The path stays, or short links would break.
- `analyzeText` runs without link expansion and domain age: the link agent does both, and one fact must not count as two agents agreeing.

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
- B: where a page shows a Safe Browsing result, show "Advisory provided by Google" with a link to https://developers.google.com/safe-browsing/v4/advisory and a note that protection is not perfect (Google's terms).
- B: `packages/content/src/faq.ts` still says "Akshi Rakshak" in text people can see, in four languages.
- C: please tell A the `localStorage` key for the on-device model switch. `createToolbox({ useModel })` is off until the case page can read it.
- B: the case pages import these from the kit, beyond SPEC §6.4; please keep their names: `lib/risk`, `lib/motion`, `lib/scan` (`loadResult`, `runAnalysis`, `MAX_INPUT`, `buildRequest`, `storeResult`), `lib/session`, `lib/db`, `lib/engineLoader`, `hooks/usePageTitle`, `styles/print.css`.
- B: `ReasonList` and `HighlightedText` use `signal.id` as the React key, but the AI second opinion can add several `AI_FLAG` signals. React logs "two children with the same key" and may drop one. Add the index to the key.
- B: the strings in `apps/web/src/locales/*.json` (header, share texts, evidence) still say "Akshi Rakshak". The case report already says {{app}}.
- B: `/check` should send text and files with `createHandoff` to `/case/new?h=<id>`; the case starts at once.
- B: `/graph?case=<id>` is linked from every case.
- C: `/media/:id` and `/voice/:id` are linked from every case. The reports are in `db.mediaReports` and `db.voiceReports`.
- Final merge: add `optimizeDeps.include: ['@langchain/langgraph/web']` to `apps/web/vite.config.ts` (not tried yet), which should stop the dev reload above.
