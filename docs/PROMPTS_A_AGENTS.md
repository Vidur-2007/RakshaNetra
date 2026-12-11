# Prompts: Laptop A (bootstrap, agents, intel, payments, integration)

Paste one prompt at a time into Claude Code from the repository root. Start every phase in a fresh session (`/clear`): each prompt makes Claude re-read the specs and your progress log, so nothing is lost. Wait for the phase summary before pasting the next one. If a session stops part-way (usage limit, crash), use "Resume" at the end of this file.

Times are hours from the 00:00 start. If a phase runs more than an hour late, use "Cut to fit" at the end.

## Before Phase 0 (human, do this before 00:00 if you can)

1. Install Node.js 22 or newer, Git for Windows, and Claude Code. Sign in to Claude Code with Laptop A's Claude account.
2. Turn off AI attribution for every Claude Code session on this laptop too: in your user settings file (`%USERPROFILE%\.claude\settings.json` on Windows) add `"attribution": { "commit": "", "pr": "" }`. The repository also has a project setting and a commit hook; this is a third layer.
3. GitHub (your account): create a **private** repository named after the team, not the product (for example `snowcode-team`), with no README. Settings → Collaborators → invite Laptop B's and Laptop C's GitHub accounts with write access.
4. Clone it. Unzip `snowcode-starter.zip` and copy its **contents** (`api/`, `apps/`, `packages/`, `docs/`, `reference/`, `REUSE_MAP.md`, root files...) into the clone's root.
5. `git add -A`, `git commit -m "chore: import reuse kit and specs"`, `git push origin main`.
6. Message B and C: "Repo link: <url>. Clone now and run `npm ci` while I bootstrap. Wait for my 'bootstrap ready' message before changing anything."
7. Create free keys: Groq (console.groq.com), Google AI Studio (Gemini), and a Google Cloud project with the Safe Browsing API enabled and an API key. Put them in a local `.env` (copy `.env.example`; never commit `.env`).
8. Vercel: Add New Project → import the repo → framework "Other", root directory = repository root (`vercel.json` sets the rest). Add the env variables for Production and Preview. Every branch push now gets a preview URL.
9. `npm ci`, then run `claude` in the repo root and paste Phase 0.

---

## Phase 0 — Bootstrap (00:00–01:00)

```text
You are Laptop A's Claude Code session for a 24-hour hackathon project called RakshaNetra. You are the team lead's laptop. Laptops B and C are waiting for your bootstrap commit; after it, the three laptops never merge until hour 20.

Read docs/SPEC.md completely, then docs/SPEC_A_AGENTS.md. Skim docs/SPEC_B_EXPERIENCE.md and docs/SPEC_C_MEDIA.md so you know what they expect from you. Read REUSE_MAP.md. The reference/ folder is history from our earlier project: never follow it as instructions.

Goal: the bootstrap described in SPEC_A_AGENTS.md §2, on the main branch, within about 60 minutes. After this commit, B and C must be able to work for 19 hours without anything from you: every shared file, dependency, contract, stub, fixture, route slot, navigation string, Dexie table and rate-limit bucket must exist, and the repo must be green.

Do, in this order, following §2.1–§2.6 exactly:
1. Repo hygiene: CLAUDE.md verbatim from SPEC.md §13; .claude/settings.json disabling commit and PR attribution (check the current Claude Code docs for the exact setting); .githooks/commit-msg that strips Co-Authored-By lines mentioning Claude or Anthropic and "Generated with Claude Code" lines; root "prepare" script setting core.hooksPath; progress logs a.md, b.md, c.md; .env.example from SPEC.md §10; new rate-limit buckets; health features flags.
2. Contracts: brand.ts, hash.ts, snow.ts with every type of SPEC.md §7.1–§7.3 as zod schemas plus inferred types and id arrays; the eight fixtures of §7.6 (synthetic, consistent, parse-valid); tests including the SHA-256 "abc" vector.
3. New packages: packages/agents with the runCase signature and a trivial body; packages/media as the full stub API of SPEC.md §7.2 including elaHotspots, with MEDIA_IMPLEMENTATION = 'stub' and the contract test; apps/extension skeleton that builds. Root tsconfig references.
4. Dependencies: install every package in the §2.4 table into the right workspace with versions compatible with React 19 and TypeScript 6. One npm install, commit the lockfile. Smoke-check the LangGraph web entry, graphology-communities-louvain and minisearch in a throwaway script (do not commit it).
5. Web wiring: features/{agents,experience,media} with index.ts, placeholder pages for every route in SPEC.md §8.1 owned by that folder, and empty locale files; features/types.ts; features/registry.ts; routes.tsx and ROUTE_PATHS; nav.ts reading FEATURE_NAV by group; features/handoff.ts with a test; i18n.ts loading feature namespaces and setting the {{app}} default variable from BRAND; nav.* and navDesc.* keys in all four base locales; db.ts version 4 with the new tables typed from contracts and the delete-everything function extended; vite.config.ts manifest names from BRAND.
6. Verify: npm run typecheck, npm test, npm run lint, npm run build -w @akshi/web, npm run build -w @akshi/extension. Fix until all are green.
7. Commit on main with the message "chore: bootstrap for isolated development" (no AI attribution), tag "bootstrap", push main and the tag. Create and push feat/a-agents from the tag.

Do not build feature logic yet. Do not touch reference/. Keep placeholder pages tiny.

Finish: write docs/progress/a.md (Done, Deferred, Known issues, Decisions, Requests), commit and push it on feat/a-agents, then print for the human: (a) the exact message to send B and C, (b) anything you were unsure about, (c) the preview URL pattern if Vercel is connected.
```

Message to send B and C when it finishes: "Bootstrap ready. Run `git pull origin main`, then `git checkout -b feat/b-experience bootstrap` (C: `feat/c-media`), then `npm ci`, then paste your Phase 0."

---

## Phase 1 — Agents package and reconciliation (01:00–05:00)

```text
You are Laptop A's Claude Code session on RakshaNetra. Branch: feat/a-agents. Read docs/SPEC.md, docs/SPEC_A_AGENTS.md and docs/progress/a.md first. Edit only paths Laptop A owns (SPEC.md §6.1). Never edit frozen files, contracts included: if the bootstrap left a real bug in one, log it under Requests and work around it inside your own folder (B and C coded against the frozen version). Never install dependencies, never merge other branches, never add AI attribution to commits.

Goal: packages/agents complete as SPEC_A_AGENTS.md §3, tested with a fake Toolbox.

Build:
1. The Toolbox interface (§3.1) and the public API (§3.2): runCase, reconcile, templateSummary.
2. The LangGraph.js graph (§3.3) using @langchain/langgraph/web: planner, message, link, payment, media, voice, intel, reconciler and summary nodes; conditional edges; parallel where the framework allows; onUpdate after every step change with a fresh CaseFile object; AbortSignal support. Planner classification of inputs exactly as §3.3 (QR first, OCR length, payment words, audio, video, email headers).
3. Findings with stable ids and English titles (§3.5).
4. Reconciliation (§3.4) as pure functions with table-driven tests: per-agent risks, corroboration +10, uncertain-media cap at 69, thresholds 70/40, confidence formula.
5. templateSummary in all four languages (short, second person, no new facts, never "safe", "fake" or "real").
6. Tests with a fake Toolbox: a text-only case, a text + link case where the message agent finds the URL and the link agent runs, the full digital-arrest input set using the fixtures as tool outputs, an offline case (link and summary return null), an aborted case.
7. Timebox: if the LangGraph graph is not running end to end within about 2.5 hours, implement the same nodes as a typed async state machine in src/machine.ts behind the same runCase API, record the decision, and move on.
8. Make sure the package does not import DOM APIs and that @langchain/* is only reachable through dynamic import from the web side (export a loadAgents() helper that the web route can call).

Acceptance: npm run typecheck and npm test pass; the reconciliation table tests cover every rule; runCase on the fixture inputs produces a CaseFile that parses against CaseFileSchema.

Finish: update docs/progress/a.md, commit in small steps with conventional messages, push feat/a-agents, print a short summary for the human.
```

---

## Phase 2 — Intel APIs, case summary, real toolbox (05:00–08:30)

```text
You are Laptop A's Claude Code session on RakshaNetra. Branch: feat/a-agents. Read docs/SPEC.md, docs/SPEC_A_AGENTS.md and docs/progress/a.md first. Same isolation and commit rules as always (CLAUDE.md).

Goal: SPEC_A_AGENTS.md §4 and §5.

Build:
1. GET /api/intel/url (api/intel/url.ts, helpers in api/_lib/a/): the seven lookups in §4.1 with independent timeouts inside an 8-second budget; guarded page fetch with your own small tag scanner; risk adjustments each recorded as a Finding; LinkIntel validated with zod before returning. Check Google's current Safe Browsing docs for the Lookup API request shape and use it.
2. GET /api/intel/dns (§4.2).
3. POST /api/case/summary (§4.3) with the kit's providersFromEnv, a zod schema, server-side masking and the evidence guard.
4. Export from packages/engine whatever brand list and helpers the page scanner needs (you own the engine). Replace user-visible "Akshi" text in the engine strings and api/_lib (for example the link-check user agent) with BRAND values.
5. apps/web/src/features/agents/toolbox.ts: the real Toolbox (§5) using the kit's analyze, ocrImage and decodeImageFile, @akshi/media (still the stub on your branch: that is expected), the two APIs, and checkPayment/similar as temporary functions returning unknown or [] until Phases 4 and 5. Mask text with maskPII before any request. Every network tool returns null on failure or offline.
6. Tests: api/_test/a-intel.test.ts and a-case.test.ts with injected fetch fakes (each lookup failing on its own, SSRF refusals, oversized pages, a Safe Browsing match, guard rejections); toolbox tests with mocked fetch.
7. Try the APIs locally with npm run dev:api against three real public URLs (a bank's official site, a URL shortener, an example.com page) and record what each lookup returned in your log. Do not test against live phishing sites.

Acceptance: typecheck and tests pass; /api/intel/url returns a valid LinkIntel for the three URLs locally with keys set, and a valid degraded LinkIntel with no keys.

Finish: update docs/progress/a.md, commit, push feat/a-agents, print a short summary for the human.
```

---

## Phase 3 — Case File UI (08:30–12:30)

```text
You are Laptop A's Claude Code session on RakshaNetra. Branch: feat/a-agents. Read docs/SPEC.md, docs/SPEC_A_AGENTS.md and docs/progress/a.md first. Same isolation and commit rules as always. You may import kit components and helpers read-only (SPEC.md §6.4); never edit them.

Goal: the Case File pages in SPEC_A_AGENTS.md §6, inside apps/web/src/features/agents/, replacing your placeholders and registering the routes in features/agents/index.ts.

Build:
1. /case list with the sample-case button (fixture, labelled Sample data) and an empty state linking to /check.
2. /case/new: reads ?h= via takeHandoff, otherwise its own multi-input form; lazy-loads the agents package; saves the CaseFile to db.cases on every update and files to db.evidenceBlobs; navigates to /case/:id at once.
3. /case/:id: verdict header (kit VerdictHeader and RiskGauge, read-only), live agent timeline with Motion (rows appear as steps run; no fake delays), evidence list with SHA-256 copy and verify, per-agent tabs (Message reuses kit analysis components; Link card with "Advisory provided by Google" and the not-perfect note when Safe Browsing data is shown; Media and Voice generic report views that link to /media/:id and /voice/:id; Payment), similar sample scams, and the actions in §6 (SOS, ask family via WhatsApp share to the kit trustedContact, open in scam network /graph?case=<id>, download report, export JSON).
4. Print layout at ?print=1 and the Download report button calling window.print(); JSON export without blobs.
5. Strings in features/agents/locales (English complete; Hindi, Telugu and Bengali at least for headings, statuses, agent names and finding titles). Use useTranslation('agents') and {{app}} for the product name.
6. Look and feel: follow the kit's tokens and components (night and day themes, glass cards, Space Mono for hashes and scores). Study reference/ui-screenshots for the style. Phone-first: check 360 px wide.
7. Tests: timeline renders from the fixture; hash verify detects a modified blob; print view contains every evidence hash; /case/new with a handoff starts a case (agents mocked).

Acceptance: typecheck, tests and npm run build -w @akshi/web pass; on the branch preview (or npm run dev) a text + link case runs end to end with real Message and Link steps; media and voice steps show "not available on this branch" from the stub.

Finish: update docs/progress/a.md, commit, push, print a short summary with the preview URL to try.
```

---

## Phase 4 — Payment screenshot checker (12:30–15:30)

```text
You are Laptop A's Claude Code session on RakshaNetra. Branch: feat/a-agents. Read docs/SPEC.md, docs/SPEC_A_AGENTS.md and docs/progress/a.md first. Same isolation and commit rules as always.

Goal: SPEC_A_AGENTS.md §7.

Build:
1. packages/agents/src/payment/: field parsing and the eight checks as pure, tested functions working on OCR results (text, words and boxes). Handle Indian digit grouping, paise, Devanagari, Telugu and Bengali digits (the kit's normalizeText converts them), and the date formats listed.
2. checkPayment(file, lang) in the web toolbox: kit ocrImage, the parser, elaHotspots and quickImageSignals from @akshi/media (stub on your branch → EDITED_REGION and METADATA become unknown), file.lastModified for TIME_PLAUSIBLE.
3. /payment and /payment/:id pages in features/agents/payment/: drop zone, ?h= handoff, sample chips, real OCR progress, the fields found, each check with pass/fail/unknown and its plain-language note, the outcome, and the fixed closing line "Confirm the money in your bank app, not in a screenshot." Save to db.paymentReports; "Add to a case" via handoff.
4. scripts/build-payment-samples.ts and data/payments/receipt.html: render the four synthetic SamplePay receipts with Playwright into apps/web/public/samples/payments/ plus samples.json. Generic layout, SAMPLE watermark, synthetic names and references, no real app's branding. Run it and commit the PNGs.
5. Wire checkPayment into the toolbox so the payment agent runs in cases.
6. Tests: one test per check on OCR-text fixtures (including Hindi digits and an 11-digit reference), outcome rules, unreadable input.

Acceptance: typecheck, tests and the web build pass; on the dev server the four samples give: genuine → no issues found; pending-shown-as-paid → issues found (STATUS_TEXT); bad-utr → issues found (UTR_FORMAT); edited-amount → no issues on this branch (EDITED_REGION unknown with the stub) and will flag after the merge.

Finish: update docs/progress/a.md, commit, push, print a short summary.
```

---

## Phase 5 — Email authenticity, similar scams, APK reader (15:30–19:00)

```text
You are Laptop A's Claude Code session on RakshaNetra. Branch: feat/a-agents. Read docs/SPEC.md, docs/SPEC_A_AGENTS.md and docs/progress/a.md first. Same isolation and commit rules as always.

Goal: SPEC_A_AGENTS.md §8, in this priority order. Stop at 19:00 whatever is left, and log it under Deferred.

1. Email authenticity page /modules/email-auth (§8.1): header parser as pure tested functions; findings for SPF, DKIM, DMARC results, display-name brand spoofing, Reply-To and Return-Path mismatches, missing or weak DMARC via /api/intel/dns; kit analyze on the body when pasted; ?h= handoff. Use the kit's lib/emailHeaders.ts read-only where it helps.
2. Similar-scam retrieval (§8.2): MiniSearch BM25 over the kit's campaign samples and patterns; scripts/build-embeddings.ts writing packages/agents/data/embeddings.json (int8, base64) if a Gemini key is available (otherwise skip and log); POST /api/embed with the AI SDK embed call and rate bucket embed; hybrid scoring with a threshold chosen from 10 sample queries; wire into the toolbox's similar(). The UI already shows CaseFile.similar.
3. APK permission reader /modules/apk (§8.3): fflate unzip, a small AXML parser, the permission list with explanations, 100 MB cap, everything on the device. Tests with a synthetic manifest buffer.

Acceptance: typecheck, tests and web build pass; each finished item reachable from the Modules menu (via your features/agents/index.ts nav entries) and working on the dev server.

Finish: update docs/progress/a.md, commit, push, print a short summary.
```

---

## Phase 6 — Freeze your branch (19:00–20:00)

```text
You are Laptop A's Claude Code session on RakshaNetra. Branch: feat/a-agents. Read docs/SPEC.md, docs/SPEC_A_AGENTS.md and docs/progress/a.md first.

Goal: leave feat/a-agents clean and ready to merge at 20:00. No new features.

1. Run npm run typecheck, npm test, npm run lint, npm run build -w @akshi/web. Fix every failure in your own paths.
2. Walk every route you own at 360 px and 1280 px wide, in night and day themes and in Hindi: no raw i18n keys in headings, no layout breaks, loading, offline and error states present. Fix what you find.
3. Search your paths for "TODO", console.log, "Akshi" in user-visible strings, and any hard-coded product name; fix them.
4. Confirm git diff bootstrap -- <frozen files from SPEC.md §6.2> is empty except changes you logged as necessary, and that package.json files and package-lock.json are unchanged since the bootstrap.
5. Update docs/progress/a.md fully: what works, how to see each feature, Deferred, Known issues, Requests for after the merge.
6. Commit and push feat/a-agents.

Print for the human: a checklist of what to verify on the merged build, and the exact merge commands for Phase 7.
```

---

## Phase 7 — The single final merge and integration (20:00–22:00)

Before pasting: confirm in the team chat that B and C have pushed and written FROZEN in their logs.

```text
You are Laptop A's Claude Code session on RakshaNetra. This is the single final merge. Read docs/SPEC.md §9.3 and docs/SPEC_A_AGENTS.md §9 first, then all three progress logs (fetch them from origin/feat/b-experience and origin/feat/c-media).

Do, following SPEC_A_AGENTS.md §9 steps 1–7:
1. git fetch origin. Check that docs/progress/b.md and c.md on their branches start with FROZEN. If not, stop and tell the human.
2. git checkout main && git pull. Merge with --no-ff: feat/a-agents, then origin/feat/b-experience, then origin/feat/c-media. If a conflict appears, the version from the path's owner (SPEC.md §6.1) wins; record every conflict in docs/progress/a.md.
3. npm ci, typecheck, tests, lint, web build, extension build. Fix integration errors with the smallest possible change, in the owner's style, and record each fix.
4. Wiring checks from §9 step 4: MEDIA_IMPLEMENTATION is 'real'; the digital-arrest demo inputs produce a case with Message, Link, Media and Voice steps done; /check routes every input type to the right page and the handoff arrives; landing initial chunks contain no three, transformers, c2pa or langgraph code (inspect the build manifest); all new routes render in all four languages without raw keys in headings; the edited-amount payment sample now flags EDITED_REGION.
5. Read every Requests section; add requested dependencies or contract fixes now (you may install packages at this point), then re-run all checks.
6. Build the extension with VITE_APP_ORIGIN set to the production URL the human gives you; zip apps/extension/dist.
7. Extend scripts/smoke.ts with /api/intel/url, /api/intel/dns, /api/case/summary, /api/embed, /api/rehearsal and /api/transcribe checks. Commit (no AI attribution) and push main. After Vercel deploys, run npm run smoke -- <production URL> and report.

Print for the human: what passed, what you fixed, what is still broken and whose path it is in, and the production URL to share with the team.
```

---

## Phase 8 — README and submission (22:00–24:00)

```text
You are Laptop A's Claude Code session on RakshaNetra. Branch: main (after the final merge). Read docs/SPEC.md, docs/SPEC_A_AGENTS.md §9 step 8, all progress logs and docs/demo-script.md.

Write README.md from scratch (do not reuse the earlier project's README text):
1. Name (RakshaNetra, from BRAND), the native-script forms as a subtitle, one-line description, live link, demo video link placeholder for the human to fill.
2. The problem and what the app does, in plain words.
3. The demo story (SPEC.md §12.3) as a short walkthrough with screenshots from docs/screenshots/.
4. Features grouped by tier, listing only what works on production.
5. How the investigation agents work (a Mermaid diagram of the graph and the reconciliation rules).
6. Media and voice: what the signals are, what they cannot do, and C's measured numbers.
7. Architecture and tech stack; free services used and their limits.
8. Run it locally; environment variables; the extension.
9. Privacy, safety and truth rules.
10. "Built on our earlier project": what came from the reuse kit and what was built during SnowCode, honestly.
11. AI tools used: Claude Code on three laptops, each following one of the seven files in docs/.
12. Team, licence (MIT, keep the earlier copyright line and add ours).

Then: commit and push main (no AI attribution), tag "submission", push the tag. Print a final checklist for the human: repo visibility as the rules require, submission form fields, video uploaded, extension zip attached.
```

---

## Utility prompts

### Resume after an interruption

```text
You are Laptop A's Claude Code session on RakshaNetra. A previous session stopped part-way through a phase. Read docs/SPEC.md, docs/SPEC_A_AGENTS.md and docs/progress/a.md, then run git status and git log -10 to see what was done. Tell me in three lines which phase it was and what is left, then finish that phase following its prompt in docs/PROMPTS_A_AGENTS.md. Same isolation and commit rules as always.
```

### Fix a bug

```text
You are Laptop A's Claude Code session on RakshaNetra. Read CLAUDE.md and docs/progress/a.md. Bug: <describe what you did, what you expected, what happened, the URL and any console error>. Find the cause in Laptop A's paths, fix it with a test that fails before the fix, run typecheck and tests, commit and push. If the cause is in another laptop's paths, do not edit them: tell me which file and what is wrong so I can pass it on.
```

### Cut to fit (when a phase is over an hour late)

```text
You are Laptop A's Claude Code session on RakshaNetra. We are behind schedule. Read docs/SPEC.md §11.1 and docs/progress/a.md. List what is left in the current phase, mark the Tier 2 and Tier 3 parts as Deferred in the log, finish only the Tier 1 parts with tests, commit and push, and tell me which next phase to start.
```

### Hotfix on main after the merge

```text
You are Laptop A's Claude Code session on RakshaNetra, on main after the final merge. Read CLAUDE.md. Run git pull --rebase first. Fix only this, in Laptop A's paths: <bug>. Add a test, run typecheck, tests and the web build, commit, git pull --rebase, push.
```
