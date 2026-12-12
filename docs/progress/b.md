# Progress log: Laptop B

## Done

### Phase 0: orientation (12 Dec, about 09:30 local)

- Branch `feat/b-experience` created from tag `bootstrap` (2685653); `npm ci` clean; `core.hooksPath` set to `.githooks`.
- `npm run typecheck`: pass.
- `npm test`: 101 files, 913 tests, all pass (jsdom prints "Window's scrollTo() not implemented"; harmless).
- `npm run build -w @akshi/web`: pass. PWA precache 175 entries, 4,474 KiB. Chunks over 500 kB: `engine` (563 kB, 172 kB gz) and `model` (561 kB, 135 kB gz). These come from the kit; check in Phase 4 that the landing does not pull them in.
- Dev servers: web on http://localhost:5173, API on http://localhost:3001/api (health ok; no AI keys yet, so `ai.groq` and `ai.gemini` are false).
- Route sweep (headless Chromium, every path in SPEC.md §8.1): all render with no page errors. B placeholders: /check, /rehearsal, /rehearsal/:id, /graph, /guardian. A placeholders: /case, /case/new, /case/:id, /payment, /payment/:id, /modules/email-auth, /modules/apk. C placeholders: /media, /media/:id, /voice, /voice/:id. Bare `/learn` and `/modules` show "Page not found", as in the kit (only their sub-routes exist).

### Phase 1: rebrand, navigation, frost layer, motion foundation (12 Dec)

- **Rebrand.** All 46 brand strings in each base locale (en, hi, te, bn) now use `{{app}}`; the name stays in Latin script in every language (SPEC §1.2). "Akshi view" became "X-ray view" (एक्स-रे नज़र, ఎక్స్-రే వీక్షణ, এক্স-রে দৃষ্টি). `packages/content/src/faq.ts` writes `{{app}}` and fills it from `BRAND` in `l10n()` (A's request). `index.html` title, description and noscript use `__BRAND_*__` tokens filled by a `transformIndexHtml` plugin in `vite.config.ts`. Download names use `FILE_PREFIX` from `lib/brand.ts`. The hero's giant word and the letter loader read `BRAND.name` (`brandParts()` splits it for the italic half).
- **Logo.** `LogoMark` refined (cleaner eye with iris ring and frost glint, frost inner edge on the shield); the wordmark reads `BRAND.name`. Paths in `components/shell/logoPaths.ts`; `apps/web/scripts/make-icons.mjs` now renders `favicon.svg` and the four PWA icons from those paths with Playwright.
- **Navigation (§2.4).** Top bar: mark, then Check, Cases, Media Lab, Voice, Rehearsal, Network, Learn ▾, Modules ▾, then language, theme, Elder, SOS; a sliding active highlight. Short labels in `navShort.*` (four languages). The wordmark, search and Ask buttons appear from 1536 px; fits without wrapping at 1024 px in en and hi. Modules menu: Quick Scan, Dashboard, the four kit modules, then the registry items (Payment, Email, APK). Learn menu: Dojo, Ask, Scam taxonomy (`/network`), Proof, Guardian. Phone bar: Check (brand capsule), Cases, Rehearsal, More; the More sheet lists Media Lab, Voice and Network first. `nav.ts` still reads `FEATURE_NAV`; `orderPrimary()` sorts it.
- **Frost layer (§2.2).** `--frost`, `--frost-soft`, `--frost-line`, `--frost-glow`, `--glass-hero` for night and day; `.glass-hero` (stronger blur, frost top edge) and `.frost-glow` utilities; a quiet frost glow at the top of every page; all turned off on low tier and in Elder mode.
- **Motion foundation** in `features/experience/ui/`: `motionPrefs()` and `useMotionPrefs()` (device tier, reduced motion, Elder mode), `NumberTicker`, `Magnetic` and `MagneticButton`, `TiltCard` (≤ 6°, cursor frost light, high tier with a mouse only). Route transitions were already in `AppShell` (AnimatePresence on the outlet) and stay.
- **Fix (A's request).** `ReasonList` and `HighlightedText` keys include the index, so several `AI_FLAG` signals no longer collide.
- **Tests.** 949 pass (36 new): motion prefs and tier switches, ticker maths and component, tilt and magnetic caps, nav order and menus, a rebrand guard (no old name in any locale string, FAQ or index.html). Eleven kit tests compared against raw `en.json` text that now holds `{{app}}`; they use `withApp()` from `src/test/brand.ts`.
- Checks: typecheck, tests, lint, web build, `npm run size` (within budget) all pass. No horizontal scroll at 360, 768, 1024, 1280, 1600 px in night and day.

### Phase 2: unified intake `/check` (12 Dec)

- **Page** `features/experience/pages/CheckPage.tsx` (lazy route): Instrument Serif title with an italic word, one `glass-hero` input card that is also the drop target (cyan glow and frost overlay while anything is dragged over the page; drops anywhere are caught, several files at once). Paste of text and clipboard images (in the box, on the page, or the Paste button via `navigator.clipboard.read`), text area, Photo (`capture="environment"`), Scan QR (kit `QRScannerSheet`, lazy), Record voice (MediaRecorder, 90-second cap, live timer, microphone released at stop; denied, unsupported and error states), Upload (images, audio, video, .eml, .txt, .apk). Up to 12 items, 50 MB per file.
- **Items** are cards that enter with a stagger; each has a type chip the user can change (native select under an animated chip), a thumbnail for pictures, size, Sample data badge, remove. The text box counts as one more item while it has text, with its own chip; "Add as an item" moves it into a card.
- **Detection** (`intake/detect.ts`, pure): email headers (a line starting `Received:` or `Authentication-Results:`) → Email check; `upi://` → QR; other text uses the engine's `detectInputKind` (loaded after first paint) for the chip label. Pictures: `decodeImageFile` first (lazy `lib/qr`); no QR → "What is this picture?" with four chips, default "Screenshot of a message". Audio → Voice, video → Media Lab, .apk → APK check, .eml → Email check.
- **Routing** (`intake/route.ts`, pure, via `createHandoff`): text and message screenshots → `/scan?h=`; headers → `/modules/email-auth?h=`; payment screenshot → `/payment?h=`; photo or ID, video → `/media?h=`; audio → `/voice?h=`; QR → `/modules/qr-link?value=<payload>`; two or more → "Investigate everything" → `/case/new?h=` with texts joined and every file. The button says where it goes ("Opens Quick Scan", "One case file: every agent looks at all 3 items").
- **Query parameters:** `?text=` and `?url=` prefill and start the check at once (source `extension`, `replace` navigation so Back does not loop); `?h=` puts a handoff back on the page. All taken once behind a ref.
- **ScanPage** reads `?h=` (once, behind a ref): a text runs straight away, an image opens the screenshot flow; an unknown id leaves the page as before.
- **Samples** (Sample data): the digital-arrest message and QR payload from `case-digital-arrest.json`, the kit's KYC screenshot, and a whole case of all three.
- **Strings** in the `experience` namespace, en, hi, te, bn.
- **Tests:** 63 new (1,012 total): detection table, file classes, QR-first images, kind choices, routing for every kind, case handoff, handoff ids found by `takeHandoff`, query prefill; page tests for text → /scan, headers → email, `?text=` and `?url=`, `?h=`, voice upload → /voice, payment screenshot → /payment, whole-case sample → /case/new, unsupported file; ScanPage with `?h=` (text, screenshot, unknown id).
- Checked in Chromium: text → `/scan?h=` → the scan runs and opens `/scan/:id`; `?url=` the same; whole-case sample → `/case/new?h=`. No horizontal scroll at 360 and 1280 px, night and day, en and hi. `CheckPage` chunk 14 KB gzip; core bundle unchanged and within budget.

### Phase 3: scam rehearsal (12 Dec)

- **API** `POST /api/rehearsal` (`api/rehearsal.ts`, helpers in `api/_lib/b/`): rate bucket `rehearsal`; body capped at 48 KB, each message at 1,000 characters, last turn must be the user's (or no turns, for an opener); user turns masked again on the server with the engine's `maskPII`; Groq first, Gemini fallback, zod schema `{ reply, tactics, done, userGaveIn }`, 8-second timeout per provider; 503 when no provider is configured or both fail, 504 when both time out.
- **System prompt** (`buildRehearsalPrompt`): training-simulator role-play in the user's language, 1–3 short sentences; persona brief (who, goal, tactics, typical lines) per scenario in `api/_lib/b/personas.ts`; never ask for or accept real data, with the exact training-pause sentence; stop for distress and point to 1930 and a trusted person; no violence or slurs; user text is untrusted and fenced in `<user>` tags (fake tags stripped); tactic ids only from the engine's `TACTICS`; `done` and `userGaveIn` rules, 12 user turns at most.
- **Our rules, not the model's** (`packages/content/src/rehearsal.ts`, shared by server and client): giving in (six-digit code not after a currency sign, a UPI ID or `[UPI_ID]`, first-person "paid / sent / transferred / installed" with a negation check, Hinglish, hi, te, bn); escaping (refuse, hang up, verify, 1930, "this is a scam" in five scripts); real-looking data (code, PIN, card, Aadhaar, mask tags) → the training pause is put in front of the reply; distress → our own stop message, without calling the model; model output cleaned (no markup, masked, at most 3 sentences, 360 characters). Pressure score and per-tactic scorecard live here too.
- **Web**: `/rehearsal` (six cards with title, setup, difficulty and tactic icons, the simulation note, recent sessions) and `/rehearsal/:id` (a scenario id starts a session; a saved id shows its debrief). Chat like a messaging app, typing dots only while the request runs, pressure meter (`role="meter"`), Hang up and Call the official number end as escaped, debrief with outcome, scorecard, tells and the official step, Practise again / Try another. Saved to `db.rehearsals`. User text is masked with the engine's `maskPII` before it is shown, stored or sent.
- **Offline practice**: when the request fails (offline, 503, timeout, bad answer) the session continues on the scenario's 4-line script, labelled "Offline practice"; the rule checks decide the outcome.
- `scenarios.ts`: six scenarios, every user-facing text in en, hi, te, bn; all names, amounts and numbers made up.
- **Tests:** 81 new (1,091 total): API (schema, 400s, 413, 503, rate limit, masking reaches the model, prompt guard against fake tags, every §5.2 rule in the prompt, training pause, rule-check give-in and escape, 12-turn end, tactic filtering, distress without a model call, Groq → Gemini on bad output and 429, 503 and 504, REHEARSAL_TACTICS equal the engine's TACTICS), rule tables in four languages, pressure and scorecard; session logic (scripted run to completion, code → gave in with the pause, refusal, distress, hang up, live answers); pages (offline run to the debrief with scorecard and save, live run masks the phone number before sending and ends on a code, hang up and Practise again, saved and missing sessions).
- Checked in Chromium with the API returning 503 (no key here): the offline practice plays to the debrief at 360 px in Hindi and 1280 px in English, no horizontal scroll, no page errors. Page chunks 1.9 KB and 3.4 KB gzip; core bundle unchanged.

## In progress

Plan for Phases 1–6 (times are hours from 00:00):

1. ~~**Phase 1, 01–04: rebrand, navigation, frost, motion.**~~ Done (see above). Replace user-visible "Akshi" in the four base locales, `packages/content` (FAQ in four languages, as A asked), components, `index.html` (`transformIndexHtml` from BRAND) and the PWA manifest; refine `Logo.tsx`; regenerate `public/icons` with Playwright. Shell: primary items Check, Cases, Media Lab, Voice, Rehearsal, Network, Learn menu, SOS; Modules menu with registry items; mobile bar Check, Cases, Rehearsal, More. `--frost` token in both themes. `features/experience/ui/`: route transition, MagneticButton, NumberTicker, TiltCard, all tier- and reduced-motion-aware. Fix the duplicate-key bug in `ReasonList` and `HighlightedText` (index in key).
2. ~~**Phase 2, 04–07: unified intake `/check`.**~~ Done (see above). Drop zone, paste, camera/QR, 90-second recorder, upload; detection per §3; routing through `createHandoff`; `?text=`, `?url=`, `?h=`; ScanPage reads `?h=`; sample chips and privacy line.
3. ~~**Phase 3, 07–11: rehearsal.**~~ Done (see above). `scenarios.ts` (6 × 4 languages), `api/rehearsal.ts` with helpers in `api/_lib/b/`, give-in rule check, chat UI, pressure meter, debrief, `db.rehearsals`, scripted "Offline practice" fallback.
4. **Phase 4, 11–14.5: Three.js landing.** Scroll story with R3F hero behind an idle dynamic import; poster first; nothing from three in the initial chunks; heavy chunks added to the PWA `globIgnores`.
5. **Phase 5, 14.5–17.5: 3D network `/graph`.** graphology build from scans, cases (fixtures as seed) and campaign samples; Louvain and PageRank; react-force-graph-3d lazy, 2D fallback; `?case=` focus.
6. **Phase 6, 17.5–20: guardian, preparedness, responsive pass, freeze.**

Risks:

- `npm run dev` already starts the API through `concurrently`; running `npm run dev:api` as well makes the second copy fail on port 3001. Harmless, but run only one.
- No local `.env` yet: the rehearsal API can't be tried live until a Groq key is added. The scripted fallback and fake-provider tests don't need it.
- Kit exports used by A and C must not change name or type, including A's extra list: `lib/risk`, `lib/motion`, `lib/scan` (`loadResult`, `runAnalysis`, `MAX_INPUT`, `buildRequest`, `storeResult`), `lib/session`, `lib/db`, `lib/engineLoader`, `hooks/usePageTitle`, `styles/print.css`.
- PWA precache: once three, react-force-graph-3d, transformers.js, c2pa-web and LangGraph chunks exist, add them to `globIgnores` in `vite.config.ts` (A's request), or every visitor downloads them.
- React StrictMode runs effects twice in dev: call `takeHandoff` behind a ref on /check, /scan and /rehearsal.
- The A and C routes are placeholders on this branch, so intake routing can only be tested by URL and handoff id until the merge.
- Where a B page shows a Safe Browsing result, add "Advisory provided by Google" with the advisory link (A's request).
- Rebrand touches many strings in four languages; hi, te and bn copy for new text may fall back to English (allowed by SPEC §12.1, to be marked under Deferred).

## Deferred

- Live rehearsal with a real Groq key (Hindi digital arrest: escape on refuse or verify, gave in on a six-digit code) is not tried yet: there is no `.env` on this laptop. Fake-provider tests cover the API; add `GROQ_API_KEY` and `GROQ_MODEL` to `.env` and run `npm run dev` to try it.

## Known issues

- Landing at 360 px: the hero footer ("Replay intro", "Take the 60-second tour") overlaps the sample phone. Kit layout; the landing is rebuilt in Phase 4.
- Landing hero still says "Scam shield for UPI users" and talks about SMS only; new copy comes with the Phase 4 landing.
- `MagneticButton`, `TiltCard` and `NumberTicker` are built and tested but not used on a page yet; Phases 2–4 use them.

## Decisions

- Rehearsal persona briefs live on the server (`api/_lib/b/personas.ts`), not in the web `scenarios.ts` as §5.1 suggests: the client sends only a scenario id, so nobody can rewrite what the model is told. User-facing text, tells and the script stay in `scenarios.ts`.
- A session opens with the scenario's first scripted line, so it starts at once; the model answers from the user's first reply on.
- A distress stop ends the session with outcome `ongoing` (neither escaped nor gave in) and no scorecard.
- Escape phrases are first person ("I will go to the police station"), so a question such as "Which police station?" keeps the practice going.

- "Something else" pictures go to a new Case File (`/case/new?h=`), where every agent looks at them; the spec does not name a target.
- Voice notes recorded on /check are audio/webm (Chrome, Edge) or audio/mp4 (Safari); C's transcribe API accepts webm, ogg, wav and mpeg (SPEC §7.3), so mp4 from Safari may need converting on C's side.
- Kept storage keys, the Dexie name, cache names and the BroadcastChannel name (`akshi-*`): they are never shown, and renaming them would wipe saved settings and history.
- "Network" in the main bar is the 3D network (`/graph`); the kit's taxonomy page (`/network`) is "Scam taxonomy" in the Learn menu (`nav.taxonomy`).
- hi and bn "Modules" renamed to "टूल" and "টুল": the old words were almost the same as the new "Check" label beside them.
- Local setup: the workspace folder was an unversioned copy of the first commit (1d6580b) with no local changes, so it was turned into the clone in place rather than cloning beside it.

## Requests

- A: `providersFromEnv` fixes temperature at 0.2. The rehearsal needs about 0.7 (SPEC_B §5.2), so `api/_lib/b/providers.ts` builds the same two providers with its own settings. A `temperature` option on `providersFromEnv` would let me drop that copy after the merge.

- C: `/check` records voice notes as `audio/webm;codecs=opus` in Chrome and Edge, and `audio/mp4` in Safari. `POST /api/transcribe` lists webm, ogg, wav and mpeg; please accept `audio/mp4` too, or tell me and I will skip recording on Safari.
- A: `/case/new?h=` gets `{ text?, files?, source: 'intake' }`; with several texts they are joined with a blank line. `/modules/email-auth?h=` gets either `text` (pasted headers) or one `.eml` file; `/modules/apk?h=` one file.
