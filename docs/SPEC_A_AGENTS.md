# Laptop A spec: bootstrap, investigation agents, intel, payments, integration

Read `SPEC.md` first. This file adds what Laptop A builds and how.

## 1. Role

Laptop A is the team lead's laptop. It:

1. creates the bootstrap commit that lets B and C work for 19 hours without touching A's work (§2);
2. builds the investigation agents and the Case File (§3, §6);
3. builds link intel, DNS and the case summary API (§4, §5);
4. builds the payment screenshot checker (§7);
5. builds Tier 2 and Tier 3 items: email authenticity, similar-scam retrieval, APK reader (§8);
6. performs the single final merge, integration, deploy and README (§9).

Owned paths: SPEC.md §6.1. Branch: `main` during the bootstrap, then `feat/a-agents`.

## 2. Phase 0: the bootstrap (about 60 minutes; B and C are waiting)

Goal: after this commit, B and C never need anything from A until hour 20. Every shared file, dependency, contract, stub, fixture, route slot, string key, table and rate-limit bucket in SPEC.md exists and the repo is green.

Keep stubs simple. Correct signatures matter more than content.

### 2.1 Repo hygiene

- Write `CLAUDE.md` verbatim from SPEC.md §13. Delete nothing from `reference/`.
- `.claude/settings.json` (project scope) with `{"attribution": {"commit": "", "pr": ""}}`. Check the current Claude Code settings documentation; if `attribution` has a different shape now, use the documented way to disable commit and PR attribution.
- `.githooks/commit-msg` (POSIX sh, works in Git for Windows) that removes any line matching `Co-Authored-By:.*(Claude|anthropic)` (case-insensitive) and any line containing `Generated with [Claude Code]` or `Generated with Claude Code`, then trims trailing blank lines. Add root script `"prepare": "git config core.hooksPath .githooks || true"` so `npm ci` installs it on every laptop. Make the hook executable (`git update-index --chmod=+x`).
- `docs/progress/a.md`, `b.md`, `c.md`, each with headings: Done, In progress, Deferred, Known issues, Decisions, Requests.
- `.env.example` exactly as SPEC.md §10.
- `api/_lib/ratelimit.ts`: add buckets `intel: 30`, `case: 20`, `embed: 30`, `rehearsal: 30`, `transcribe: 10`.
- `HealthResponseSchema`: add optional `features: { safeBrowsing: boolean; stt: boolean; embed: boolean }`; `api/health.ts` fills it from env presence only (never values).

### 2.2 Contracts

- `packages/contracts/src/brand.ts` and `hash.ts` exactly as SPEC.md §7.1 (`sha256Hex` uses `crypto.subtle.digest`; strings are UTF-8 encoded).
- `packages/contracts/src/snow.ts`: every type in SPEC.md §7.1–§7.3 as zod schemas plus inferred types and the `*_IDS` / `*_KINDS` arrays. Export from `src/index.ts`.
- Fixtures in `packages/contracts/fixtures/snow/` (SPEC.md §7.6). Make them realistic and internally consistent: the digital-arrest case references the media, voice and link fixtures by content; entities use the same style of synthetic phones, UPI IDs and domains as the kit's `data/fillers/*.yaml` (so the engine recognises them), plus a domain such as `cbi-clearance-portal.example`. Every value must be obviously synthetic and must not belong to a real person or business.
- `packages/contracts/test/snow.test.ts`: every fixture parses; `sha256Hex('abc')` equals the known vector `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`.

### 2.3 New packages

- `packages/agents` (`@akshi/agents`, A): `src/index.ts` exporting `runCase` with the signature in §3.2 and a trivial body that returns a CaseFile with every step `skipped`. tsconfig, vitest picks it up via `packages/*`.
- `packages/media` (`@akshi/media`, owned by C after bootstrap): the exact API of SPEC.md §7.2 as a stub. `MEDIA_IMPLEMENTATION = 'stub'`. Every function returns a schema-valid report with `available: false`, `level: 'not_checked'`, empty signals, and an Evidence built with `sha256Hex` of the input; `elaHotspots` returns []. Put `// STUB — owned by Laptop C, replaced on feat/c-media` at the top of each file. Add `packages/media/test/contract.test.ts`: each exported function's result parses against its schema (C keeps this test passing with the real code).
- `apps/extension` (`@akshi/extension`, owned by C): `package.json` with `build` script (`vite build`), `tsconfig.json`, `vite.config.ts` (multi-entry: `background`, `content`, `popup`), a manifest generated at build time from `BRAND` by a small Vite plugin in `apps/extension` (MV3, name "RakshaNetra", no permissions yet beyond `contextMenus`, `storage`), `src/background.ts`, `src/content.ts`, `src/popup.html`, `src/popup.ts` with placeholder bodies. It must build.
- Root `tsconfig.json`: add references for the new packages that have a tsconfig.

### 2.4 Dependencies (install all of them now; nobody installs later)

Use the latest versions that work with React 19 and TypeScript 6 (React Three Fiber v9 or newer, drei v10 or newer). Verify each resolves.

| Workspace | dependencies | devDependencies |
| --- | --- | --- |
| `packages/agents` | `@akshi/contracts`, `@akshi/engine`, `@akshi/media`, `@langchain/langgraph`, `@langchain/core`, `minisearch`, `fflate`, `zod` | |
| `packages/media` | `@akshi/contracts`, `@akshi/engine`, `exifr`, `@contentauth/c2pa-web`, `@huggingface/transformers`, `zod` | |
| `apps/web` | add `@akshi/agents`, `@akshi/media`, `three`, `@react-three/fiber`, `@react-three/drei`, `react-force-graph-3d`, `graphology`, `graphology-communities-louvain`, `graphology-metrics` | add `@types/three`, `graphology-types` |
| `apps/extension` | `@akshi/engine`, `@akshi/contracts` | `vite`, `typescript`, `@types/chrome` |

Then `npm install` once from the root, commit `package-lock.json`.

Smoke-check imports in a throwaway script (not committed): `@langchain/langgraph/web` exports `StateGraph`, `Annotation`, `START`, `END`; `graphology-communities-louvain` default export runs on a 3-node graph; `minisearch` indexes two documents.

### 2.5 Web wiring (these files are frozen after this commit)

- `apps/web/src/features/{agents,experience,media}/index.ts`: each exports `routes: RouteObject[]` and `nav: FeatureNavItem[]` for its paths in SPEC.md §8.1, all pointing to a placeholder page in its own folder (`pages/Placeholder.tsx`, lazy) that shows the route name and "Built on Laptop <X>; arrives at the final merge." Each folder also gets `locales/{en,hi,te,bn}.json` containing `{}`.
- `FeatureNavItem` type in `apps/web/src/features/types.ts` as SPEC.md §8.3.
- `apps/web/src/features/registry.ts`: `FEATURE_ROUTES` and `FEATURE_NAV` concatenating the three folders.
- `apps/web/src/routes.tsx`: insert `...FEATURE_ROUTES` before the `*` route; add the new paths to `ROUTE_PATHS`. Update `routes.test.tsx` if it checks the list.
- `apps/web/src/components/shell/nav.ts`: append `FEATURE_NAV` items by group (SPEC.md §8.3). After this commit B owns this file but must keep reading the registry.
- `apps/web/src/features/handoff.ts`: SPEC.md §7.4, in-memory `Map` with a 10-minute expiry, plus a test.
- `apps/web/src/lib/i18n.ts`: load feature namespaces with `import.meta.glob('../features/*/locales/*.json')` (English eagerly, other languages with the language bundle); namespace = folder name; `interpolation.defaultVariables = { app: BRAND.name }`. Add a test that `t('nav.case')` and `i18n.t('x', { ns: 'agents' })` resolve without throwing.
- Base locales (`apps/web/src/locales/{en,hi,te,bn}.json`): add `nav.*` and `navDesc.*` keys from SPEC.md §8.3 in all four languages. Keep the kit's locale test green.
- `apps/web/src/lib/db.ts`: version 4 tables from SPEC.md §7.5, typed with the contract types; extend the existing "delete everything" function to clear them. Update `db.test.ts`.
- `apps/web/vite.config.ts`: PWA manifest `name`, `short_name` and `description` from `BRAND` (relative import of `packages/contracts/src/brand.ts`). After this commit B owns the file.

### 2.6 Verify and publish

1. `npm run typecheck`, `npm test`, `npm run lint`, `npm run build -w @akshi/web`, `npm run build -w @akshi/extension`. All green.
2. Commit on `main`: `chore: bootstrap for isolated development`. Tag `bootstrap`. Push `main` and the tag.
3. Create and push `feat/a-agents` from the tag.
4. Print the message for the human to send B and C: "Bootstrap is on main (tag `bootstrap`). Run: `git pull origin main && git checkout -b feat/b-experience bootstrap` (C: `feat/c-media`), then `npm ci`."

## 3. Investigation agents (`packages/agents`)

### 3.1 Design

`packages/agents` is pure orchestration and reconciliation, with no DOM code and no direct network calls. The web layer passes in a `Toolbox` of functions, so the package is testable with fakes and the same graph runs with real tools in the browser.

```ts
export interface Toolbox {
  analyzeText(input: { text: string; kind: 'message' | 'chat' | 'email' | 'url' | 'upi_id' | 'phone' | 'qr'; lang: Lang; qrPayload?: string }): Promise<AnalysisResult>;
  ocrImage(file: Blob, lang: Lang): Promise<OcrResult>;
  decodeQr(file: Blob): Promise<string | null>;
  analyzeImage(file: Blob, opts?: MediaOptions): Promise<MediaReport>;      // @akshi/media
  analyzeVoice(file: Blob, opts?: MediaOptions & { lang?: Lang }): Promise<VoiceReport>;
  quickImageSignals(file: Blob): Promise<MediaSignal[]>;
  elaHotspots(file: Blob): Promise<Box[]>;                                  // @akshi/media
  linkIntel(url: string): Promise<LinkIntel | null>;                        // null offline
  checkPayment(file: Blob, lang: Lang): Promise<PaymentScreenshotReport>;
  similar(text: string): Promise<CaseFile['similar']>;                       // [] if unavailable
  summarize(req: CaseSummaryRequest): Promise<CaseSummaryResponse | null>;   // null offline
  now(): Date;
}
```

### 3.2 API

```ts
export interface CaseInput { text?: string; files: File[]; lang: Lang; title?: string }
export function runCase(input: CaseInput, tools: Toolbox,
  onUpdate: (c: CaseFile) => void, signal?: AbortSignal): Promise<CaseFile>;
export function reconcile(c: CaseFile): Pick<CaseFile, 'verdict' | 'riskScore' | 'confidence'>;
export function templateSummary(c: CaseFile, lang: Lang): string;
```

`onUpdate` fires after every step change with a new object (the UI animates the timeline from it).

### 3.3 Graph

Build with `StateGraph` from `@langchain/langgraph/web`, lazy-loaded by the web route. State: `{ case: CaseFile; files: Map<string, File>; queue: AgentId[]; urls: string[] }`.

Nodes and edges:

1. `planner`: hash every input into Evidence (`sha256Hex`), classify each: text (detect URLs, UPI IDs, phones with the engine's extractors via `analyzeText` later), image (decide screenshot vs photo vs QR: try `decodeQr` first; then OCR; more than 25 characters of text → message screenshot; payment words such as UTR, "paid", "₹" plus a 12-digit number → payment screenshot; otherwise photo), audio → voice, video → media, email headers (lines starting `Received:` or `Authentication-Results:`) → message as `email`. Writes a one-line plan: "4 agents: Message, Link, Media, Voice."
2. `message`: `analyzeText` for each text, OCR text and QR payload; collects URLs and entities from `AnalysisResult.entities`.
3. `link`: `linkIntel` for each unique URL (at most 5, in parallel, 6-second budget each).
4. `payment`: `checkPayment` for payment screenshots.
5. `media`: `analyzeImage` for photos (model allowed only if the user enabled it in Media Lab; read the flag from the toolbox call options), `quickImageSignals` for message screenshots.
6. `voice`: `analyzeVoice` for audio.
7. `intel`: `similar` on the combined text; also marks entities that appear in the user's blocklist or earlier cases (passed in through `analyzeText` results and the case list the UI provides).
8. `reconciler`: `reconcile()`.
9. `summary`: `summarize()` with masked findings; on null or failure, `templateSummary`.

Conditional edges: from `planner` to each agent that has work (others are marked `skipped` with a reason); from `message` to `link` when URLs were found even if the planner saw none; all agents converge on `reconciler`, then `summary`, then `END`. Agents with work run in parallel where LangGraph allows; otherwise in the order above.

Fallback: if LangGraph does not run end to end by hour 5 of your schedule, implement the same nodes with a small typed async state machine in `src/machine.ts` and keep the same `runCase` API. Note the decision in your log. Do not spend more than one hour fighting the framework.

### 3.4 Reconciliation rules (deterministic; the LLM never changes them)

Per-agent risk:

- message: highest `riskScore` among its AnalysisResults.
- link: highest `LinkIntel.riskScore`.
- payment: `issues_found` → 75, `no_issues_found` → 10, `unreadable` → null.
- media: `strong_concerns` → 60, `some_concerns` → 45, otherwise 0; `not_checked` → null.
- voice: `analysis.riskScore`, plus 10 if `ASKS_MONEY` and (`CLAIMS_AUTHORITY` or `CLAIMS_FAMILY`), capped at 100.
- intel: 0, plus 20 if an entity is in the blocklist or appeared in an earlier case with verdict scam.

Case:

1. `base = max(agent risks)` (nulls ignored; no agents → 0).
2. Corroboration: if two or more different agents have risk ≥ 40, add 10.
3. Uncertain-media cap: if every agent with risk ≥ 40 is `media`, cap at 69 (a media signal alone never gives "Scam").
4. Cap at 100. Verdict: ≥ 70 scam, 40–69 suspicious, else no_signs (kit thresholds).
5. `confidence = 0.5 + 0.1 × min(3, number of agents with a warning or critical finding) + (corroborated ? 0.1 : 0)`, clamped to 0.5–0.95.

Test these rules with table-driven tests over the fixtures and hand-built cases.

### 3.5 Findings

Each agent converts its report into `Finding`s with stable ids (`msg.<SIGNAL_ID>`, `link.young_domain`, `link.safe_browsing`, `link.password_form`, `link.brand_mismatch`, `pay.<CHECK_ID>`, `media.<SIGNAL_ID>`, `voice.<FLAG_ID>`, `intel.blocklisted`, `intel.seen_before`) and English titles; the UI looks up `agents:findings.<id>` first.

## 4. Link intel API

### 4.1 `GET /api/intel/url?url=`

Order, with an overall 8-second budget; each lookup has its own timeout and failure only blanks its own field:

1. Validate with the kit's `checkTarget`; local engine `inspectUrl(url, { expand: false, domainAge: false })` for the base risk and flags.
2. Redirect chain with the kit's `expandUrl` (SSRF-guarded).
3. Domain age with the kit's `lookupDomainAge`.
4. Google Safe Browsing Lookup API (v4 `threatMatches:find`, or v5 if the current docs recommend it) with `SAFE_BROWSING_API_KEY`; threat types MALWARE, SOCIAL_ENGINEERING, UNWANTED_SOFTWARE, POTENTIALLY_HARMFUL_APPLICATION. Absent key → `checked: false`.
5. crt.sh: `https://crt.sh/?q=<domain>&output=json`, 4-second timeout, earliest `not_before`. Treat failures as null (crt.sh is often slow).
6. DNS over HTTPS (`https://dns.google/resolve`): A or AAAA (resolves), MX, `_dmarc` TXT.
7. Page features: GET the final URL through a guarded fetch you write in `api/_lib/a/page.ts` reusing `checkTarget` and `assertPublicHost` from the kit; 4-second timeout; only `text/html`; stop reading at 512 KB; no cookies; never execute scripts. A small tag scanner (no new dependency) extracts `<title>`, forms, `<input type="password">`, form `action` hosts, and brand names from the engine's brand list (`packages/engine/src/claims/brands.ts`; export what you need, A owns the engine). Raw HTML never leaves this function and never goes to an LLM.

Risk: start from the engine's local `risk`; Safe Browsing match → at least 95; age < 30 days → +20; first certificate < 30 days ago → +10; password form on a domain younger than 90 days, or brand mentioned in the title while the domain is not that brand's official domain → +20; cap 100. Every adjustment becomes a Finding.

Response cached `private, max-age=900`. Log route, status and timings only.

UI rule from Google's terms: wherever a Safe Browsing result is shown, show "Advisory provided by Google" linking to the Safe Browsing advisory page, and the note that protection is not perfect.

### 4.2 `GET /api/intel/dns?domain=`

`IntelDnsResponse` from DNS over HTTPS: SPF (TXT starting `v=spf1`), DMARC (`_dmarc` TXT), MX presence. Registrable domain only (kit `registrableDomain`).

### 4.3 `POST /api/case/summary`

`CaseSummaryRequest` → `CaseSummaryResponse`. Uses the kit's `providersFromEnv` (Groq, then Gemini) with a zod schema `{ summary: string }`, at most 70 words, in the requested language, second person, no new facts. Evidence guard: reject the output if it contains a number, URL, UPI ID or phone that is not in the findings, or the words "safe", "fake" or "real"; then return 503 so the client uses `templateSummary`. Mask input again server-side with the engine's `maskPII`.

### 4.4 Tests

`api/_test/a-intel.test.ts` and `a-case.test.ts` with injected fetch fakes: each lookup failing independently, SSRF refusal (private IPs, `file:`), oversized pages, Safe Browsing match, guard rejections.

## 5. Web toolbox

`apps/web/src/features/agents/toolbox.ts` implements `Toolbox` with the kit's `analyze` (`lib/engine.ts`), `ocrImage`, `decodeImageFile` (`lib/qr.ts`), `@akshi/media`, `fetch('/api/intel/url')`, `checkPayment` (§7), `similar` (§8.2, returns [] until built), and `fetch('/api/case/summary')`. Mask text with `maskPII` before any network call. Every network tool returns null on failure or offline; the case still completes.

## 6. Case File UI (`features/agents`)

- `/case`: list of cases from `db.cases`, newest first, with verdict chip, risk and input icons; empty state links to `/check`; a "Try the sample case" button loads `case-digital-arrest.json` (labelled Sample data).
- `/case/new`: reads `?h=` (handoff); otherwise its own multi-input form (paste text, add files). Starts `runCase`, saves on every update, navigates to `/case/:id` immediately.
- `/case/:id`, top to bottom:
  1. Verdict header with risk gauge (reuse kit `VerdictHeader` and `RiskGauge` components read-only), confidence, summary, "AI summary" tag when used.
  2. Agent timeline: one row per AgentStep with icon, name, status animation (Motion), one-line summary, duration, expandable findings. Steps appear as they run; no fake delays.
  3. Evidence list: label, kind, size, SHA-256 (shortened, copy button), "verify" button that re-hashes the stored blob and shows match or mismatch.
  4. Per-agent detail tabs: Message (kit analysis components: highlighted text, reasons, claims vs reality), Link (LinkIntel card with Google attribution), Media and Voice (render the report fields generically: level, signals; C's richer views live on `/media/:id` and `/voice/:id`, link there), Payment.
  5. Similar sample scams (if any), labelled Sample data.
  6. Actions: SOS (kit), "Ask family before acting" (WhatsApp share of the summary to the kit `trustedContact`), "Open in scam network" (`/graph?case=<id>`), "Download report", "Export evidence (JSON)".
- Report: `/case/:id?print=1` renders a print layout (kit `print.css` pattern) with verdict, timeline, findings, evidence hashes and a generated-at time; the button calls `window.print()` so Chrome and Edge save it as PDF. JSON export includes the CaseFile and evidence hashes, never the blobs.
- Store files in `db.evidenceBlobs` so the hash check works later.
- Strings in `features/agents/locales/*.json` (en complete; hi, te, bn for headings, statuses and finding titles at least).
- Tests: timeline renders steps from a fixture; hash verify detects a changed blob; print view contains every hash.

## 7. Payment screenshot checker (`/payment`, `/payment/:id`)

Logic in `packages/agents/src/payment/` (pure, tested), page in `features/agents/payment/`.

1. OCR with the kit's `ocrImage` (English plus the user's language).
2. Fields: amount (`₹` or `Rs`/`INR`, Indian digit grouping, optional paise; take the largest prominent amount and keep its OCR box), UTR or UPI reference (digits near `UTR`, `UPI Ref`, `Ref No`, `RRN`, `Transaction ID`), date and time (common formats such as `10 Dec 2026, 09:41 pm`, `10/12/2026 21:41`), payee and payer (lines after `To`, `Paid to`, `From`), status words, app guess from app names in the text.
3. Checks (`PAYMENT_CHECK_IDS`):
   - `UTR_FORMAT`: the reference near a UTR label is exactly 12 digits → pass; other length → fail; none → unknown.
   - `AMOUNT_CONSISTENT`: every amount shown in the receipt area agrees (amount in words if present) → pass; disagreement → fail.
   - `TIME_PLAUSIBLE`: not in the future (5-minute tolerance), not before 2016; if the file's `lastModified` is earlier than the receipt time → fail.
   - `STATUS_TEXT`: success words present and no pending or failed words → pass; pending or failed text → fail with "This screenshot does not show a completed payment".
   - `APP_LAYOUT_TEXT`: text from two different payment apps in one receipt → fail; else unknown or pass.
   - `PAYEE_PRESENT`: payee name or UPI ID found → pass, else unknown.
   - `EDITED_REGION`: a box from `elaHotspots` overlaps the amount's OCR box → fail; boxes only elsewhere → pass; no boxes (no hotspots, ELA not applicable, or the stub) → unknown.
   - `METADATA`: `EDITING_SOFTWARE_TAG` → fail.
4. Outcome: OCR under 20 characters → `unreadable`; any fail → `issues_found`; else `no_issues_found`. The page always ends with "Confirm the money in your bank app, not in a screenshot."
5. Samples: `scripts/build-payment-samples.ts` renders `data/payments/receipt.html` (a generic receipt for a made-up app called "SamplePay", a "SAMPLE" watermark, synthetic names and a 12-digit reference) to PNG with Playwright (already installed for the kit's e2e). Variants: `genuine.png`; `edited-amount.png` (amount re-rendered in a slightly different weight and offset, region recompressed); `pending-shown-as-paid.png`; `bad-utr.png` (11 digits). Output to `apps/web/public/samples/payments/` with a `samples.json` describing each. Never imitate a real payment app's branding or layout.
6. Save reports in `db.paymentReports`. "Add to a case" uses the handoff.
7. Tests on OCR text fixtures for every check, including Hindi digits and Indian grouping.

## 8. Tier 2 and Tier 3

### 8.1 Email authenticity (`/modules/email-auth`, Tier 2)

Paste raw headers (or arrive via `?h=`). Parse `Authentication-Results` (spf, dkim, dmarc results), `Received-SPF`, `DKIM-Signature d=`, `From`, `Reply-To`, `Return-Path`. Findings: SPF, DKIM or DMARC fail; display name mentions a bank or brand from the engine list while the From domain is not that brand's official domain; Reply-To or Return-Path on a different registrable domain; From domain has no DMARC record or `p=none` (via `/api/intel/dns`). Then run the kit `analyze` on the body if pasted. Explain each result in one plain sentence.

### 8.2 Similar-scam retrieval (Tier 2)

- Corpus: the kit's campaign samples (`@akshi/content` campaign data) and scam patterns, about 200–400 short documents, each with id and title.
- BM25 with MiniSearch, built lazily in the browser.
- Embeddings: `scripts/build-embeddings.ts` calls the Gemini embedding model (`GEMINI_EMBED_MODEL`) once per document and writes `packages/agents/data/embeddings.json` (vectors quantised to int8, base64). Commit the output. If no key is available on your laptop, skip and log it.
- `POST /api/embed`: masked text → vector (AI SDK `embed` with the Google provider). Rate bucket `embed`.
- Score = 0.5 × normalised BM25 + 0.5 × cosine; offline or no embeddings → BM25 only. Top 3 above a threshold set by looking at 10 sample queries; log the threshold.

### 8.3 APK permission reader (`/modules/apk`, Tier 3)

On the device only. Unzip with `fflate`, parse the binary `AndroidManifest.xml` (write a small AXML reader: string pool and start-tag chunks), list `uses-permission` entries and services with `BIND_ACCESSIBILITY_SERVICE` or `BIND_NOTIFICATION_LISTENER_SERVICE`. Flag READ_SMS, RECEIVE_SMS, SEND_SMS, REQUEST_INSTALL_PACKAGES, SYSTEM_ALERT_WINDOW, READ_CONTACTS, READ_CALL_LOG, CALL_PHONE, QUERY_ALL_PACKAGES with one-line explanations. Never execute anything. 100 MB cap. Tests with a tiny synthetic manifest buffer.

## 9. Final merge and integration (hour 20)

1. Confirm `docs/progress/b.md` and `c.md` say FROZEN on their branches (`git fetch` then `git show origin/feat/b-experience:docs/progress/b.md`).
2. On `main`: `git merge --no-ff feat/a-agents`, then `feat/b-experience`, then `feat/c-media`. If a conflict appears, the path owner's version wins; record it.
3. `npm ci`, typecheck, tests, lint, web build, extension build.
4. Wiring checks:
   - `MEDIA_IMPLEMENTATION === 'real'`; the digital-arrest demo inputs produce a case with Message, Link, Media and Voice steps done.
   - `/check` → each route → back works; `?h=` handoffs arrive.
   - Landing initial chunks contain none of three, transformers, c2pa or langgraph (inspect `dist/assets` names and the Vite manifest).
   - All new routes render in all four languages without raw keys in headings.
5. Read every "Requests" section; add requested dependencies or contract fixes now.
6. Build the extension with `VITE_APP_ORIGIN=<production URL>` and attach the zip to the release.
7. Vercel: production env vars set; deploy `main`; extend `scripts/smoke.ts` with the new API routes; run it against production.
8. README: what it does, the demo story, features by tier (only what works), architecture, tech stack, free services used and their limits, how to run, privacy and truth rules, AI tools used (Claude Code on three laptops with these specs), and a clear "Built on our earlier project" section listing what came from the kit and what was built during SnowCode.
9. Tag `submission`.

## 10. Phase plan (details in PROMPTS_A_AGENTS.md)

| Phase | Hours | Content |
| --- | --- | --- |
| 0 | 0–1 | Bootstrap (§2) |
| 1 | 1–5 | Agents package, reconciliation, toolbox fakes, tests (§3) |
| 2 | 5–8.5 | Intel URL and DNS APIs, case summary API, real toolbox (§4, §5) |
| 3 | 8.5–12.5 | Case File UI, evidence hashing, report, sample case (§6) |
| 4 | 12.5–15.5 | Payment screenshot checker and samples (§7) |
| 5 | 15.5–19 | Email authenticity, retrieval, APK reader (§8) |
| 6 | 19–20 | Freeze: clean up, tests, log, push |
| 7 | 20–22 | Final merge and integration (§9 steps 1–7) |
| 8 | 22–24 | README, submission (§9 steps 8–9) |
