FROZEN (12 Dec, Phase 6 done; no new work on feat/b-experience until the final merge)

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

### Phase 4: landing as a scroll story (12 Dec)

- **Hero** (`features/experience/landing/LandingHero.tsx`): the mark and the BRAND name, the native-script names from `BRAND.nativeNames` (each with its `lang`), an Instrument Serif headline with an italic word ("Check it *before* it costs you."), subhead, "Check something" (magnetic, → `/check`), "See a case unfold" (→ `/case`, where A's sample case button is) and the 60-second tour link. Larger line height for hi, te and bn.
- **3D shield** (`ShieldScene.tsx`, React Three Fiber, no drei): extruded shield edges, a ring and a turning crystal in thin lines, frost particles drifting up (700 on high tier, 300 on mid). It turns slowly, leans toward the cursor and tilts back and away as you scroll; the camera moves back on narrow screens so the shield sits behind the headline. Colours come from `--brand` and `--frost`, so night and day both work. It stops drawing frames once the hero is off screen.
- **Loading** (`sceneLoader.ts`): a static SVG poster of the same shield first; the scene loads by dynamic `import()` after first paint and `requestIdleCallback`, only when the motion prefs allow 3D (not low tier, reduced motion or Elder mode) and WebGL exists; it fades in over the poster. The canvas is `aria-hidden`, with an sr-only text alternative.
- **Sections** (`landing/sections.tsx`), in the §4 order: one place for anything suspicious (9 input cards → `/check`, tilt on high tier); agents that show their work (the sample case's steps light up as they scroll into view, verdict card with a number ticker, Sample data); practise before it happens (two-line chat → `/rehearsal`); the network (static SVG preview that draws itself, legend, Sample data → `/graph`); the kit's `ScamDeck` with its help links; honest by design (on device, masked text, no false all-clear, AI explains and rules decide); SOS strip → `/sos`. Each reveal has a reduced-motion path (no movement).
- **Kit pieces:** `ScamDeck` and `CosmicIntro` (once per session) stay. `HeroXray`, `ShieldMoment` and `IntroLoader` are no longer on the landing; the files stay for later use. The live check that was in the hero is now `/check`, one click away.
- **Performance:** `three` is its own chunk (188 KB gzip) and R3F lives in the `ShieldScene` chunk (57 KB gzip). Neither is in `index.html`, the entry chunk or the landing chunk except as a dynamic import, and both are in the PWA `globIgnores`. The case steps on the landing are a small copy (a test keeps them in step with the 21 KB fixture), so the fixture stays out of the landing chunk. Landing chunk 12.9 KB gzip; core bundle unchanged and within budget.
- **Strings** `landing.*` in en, hi, te, bn.
- **Tests:** 9 new (1,099 total): renders without WebGL with all sections in order and no scene import; with WebGL the 3D module is imported only after idle, never on first render; not on low tier; every CTA and input card links right; two Sample data labels; agent steps equal the fixture; preview edges join real nodes; every landing key exists in four languages. The kit's landing flow tests were rewritten for the new page (hero → `/check` → real scan; scam deck, help links, tour link, no "safe"); `routes.test` expects the new headline.
- Checked in Chromium (SwiftShader WebGL): night and day at 360, 768 and 1280 px, no horizontal scroll, no console errors, the scene loads after idle; with reduced motion only the poster shows and no 3D file is requested.

### Phase 5: 3D scam network `/graph` (12 Dec)

- **Data** (`features/experience/graph/build.ts`, pure, graphology): node types phone, UPI ID, domain, case, scan, campaign. Sources: the user's scans (`db.scans`, entities from `AnalysisResult`), cases (`db.cases`; the two case fixtures stand in while it is empty, and the page says so), the kit's 150 sample indicators with their campaigns, and the 1,244 campaign sample messages (`loadCampaignSamples` through the lazy engine), whose phone numbers, UPI IDs and websites are found with small patterns (official sites such as gov.in are skipped). Entities in the same message, scan, case or campaign are joined; edge weight counts how often. Louvain communities (seeded, so the same every run) colour the clusters; PageRank sizes the nodes. Above 1,500 nodes it keeps the highest-PageRank ones (always the user's own and the cases) and says how many were left out. Today's sample network: 274 nodes, 265 links, 29 clusters.
- **Page** `/graph` (`pages/GraphPage.tsx`): Sample data label, node, link and cluster counts, type filters, "Only my checks" (with an empty state that links to `/check`), the canvas, a "Most connected" list (also the keyboard and screen-reader way in), a shape legend.
- **3D** (`graph/Graph3D.tsx`, react-force-graph-3d, lazy): glowing nodes in community colours with a shape per type, orbit controls that auto-rotate until the first touch, HTML hover labels (escaped, since a scan's text is untrusted), click to fly to a node and open the side panel. **2D** (`graph/Graph2D.tsx`, react-force-graph-2d, lazy) draws the same shapes and colours on canvas; it is used on low tier, with reduced motion or Elder mode, or without WebGL.
- **Side panel:** type, value, cluster, yours or Sample data, number of connections, sample messages that mention it, campaigns, and links to the scans (`/scan/:id`) and cases (`/case/:id`) behind it.
- **`?case=<id>`** frames the case's cluster (its entities and its Louvain community) with `zoomToFit`, pulses it in 3D and outlines it in 2D; an unknown id says the case is not on this device.
- **Build:** the shared `three` chunk is now only three's core and module build (189 KB gzip, as in Phase 4). The WebGPU build and the jsm add-ons that `3d-force-graph` pulls in stay in the `Graph3D` chunk (217 KB gzip), which is left out of the precache with the other 3D chunks. GraphPage 26 KB, Graph2D 27 KB gzip. Nothing 3D in `index.html`; core bundle unchanged.
- **Strings** `graph.*` in en, hi, te, bn.
- **Tests:** 17 new (1,116 total): normalising and finding entities (and not official sites, email domains or UPI handles); the sample network from the fixtures, indicators and campaign samples (every type present, both cases, communities computed, PageRank sums to about 1, links only between nodes that exist, same result every run); the cap; the empty graph; filters; `?case=` focus; renderer choice; page tests for 2D without WebGL, 3D with WebGL, 2D on low tier, `?case=` focus and the unknown-case note, type filter, "Only my checks" empty state, side panel and its case link.
- Checked in Chromium: 3D at 1280 px (SwiftShader WebGL) and 2D at 360 px with reduced motion in Hindi; `?case=fx-case-digital-arrest` frames the digital-arrest cluster in both; side panel opens; no horizontal scroll, no page errors.

### Phase 6: guardian, preparedness, responsive pass, freeze (12 Dec)

- **`/guardian`** (`pages/GuardianPage.tsx`, lazy; replaces the experience `Placeholder`, which is deleted): family safe word in `db.guardian` under the key `safeWord` (password field; once saved it shows `••••••••` with Reveal/Hide, Change and Remove; stored only on this device, never sent; up to 60 characters). Guardian contact uses the kit's `trustedContact` (the same one Settings and SOS read), checked with `telHref`. A WhatsApp-style preview of the "pause and ask" message, a WhatsApp button and Copy message. The Elder-mode link (`<origin>/?simple=1`) with Copy. The preparedness card sits at the bottom.
- **`PauseAndAsk`** (`features/experience/ui/PauseAndAsk.tsx`, reusable, for A and C too): with a guardian phone it opens `https://wa.me/<number>?text=<message>` (ten-digit numbers get 91); without one it links to `/guardian`. The message names the guardian and never contains the safe word. Used on `/guardian` and in the rehearsal debrief when the outcome is "You gave in".
- **Preparedness card** (`guardian/PreparednessCard.tsx`, on the dashboard's first tab and on `/guardian`): 0–100 from local facts only (guardian contact 25, safe word 25, an escaped rehearsal 20, one real check done 15, a blocked number or UPI ID 15; sample checks do not count). It is called "Preparedness", never risk or safety, and lists the steps not yet done with their points and links. `role="meter"` with a value text.
- **Responsive and cross-browser pass.** New e2e spec `apps/web/e2e/b-experience.spec.ts`: landing hero → `/check`; `/check` scam text → verdict Scam; `/rehearsal` offline practice ends in "You gave in"; `/graph` renders and `?case=fx-case-digital-arrest` focuses; `/guardian` masks the safe word; axe (serious/critical, WCAG 2.2 AA) on /, /check, /rehearsal, /rehearsal/digital_arrest, /graph, /guardian and /dashboard in light and dark; no sideways scroll at 360, 768 and 1280 px and at 200 % text on a phone; tap targets ≥ 24 px. Kit e2e updated for the new landing (`smoke.spec.ts` test 1 now goes landing → /check → verdict; `perf.spec.ts` uses `#landing-deck`; `helpers.ts` `checkInput` replaces the old landing's `inputLabel`).
- **Fixes from the pass:** landing grids, the result line and the wordmark wrapped at 200 % text (were 41 px too wide); the rehearsal reply box shrinks (`min-w-0`); `/graph` stat row, "Most connected" list and legend wrap (were 162 px too wide); the deck's help links (1930, cybercrime.gov.in, Chakshu) and the dashboard's "Open network" link are 44 px tall.
- **Results:** Playwright desktop-chrome and mobile-chrome 76 passed, 0 failed (all spec files, kit and B). Edge: see Known issues; B pages checked in headed Edge 158 at 360, 768 and 1280 px, all render with no sideways scroll.
- **Strings** `guardian.*` and `prep.*` in en, hi, te, bn.
- **Tests:** 9 new unit tests (1,125 total): WhatsApp link numbers, Elder link, preparedness scoring, wording guard (no "risk" or "safe" apart from "safe word"), safe word set/mask/reveal/remove, contact validation and save, pause message has no safe word, no-contact link, page meter and step links.
- **Freeze checklist:** typecheck, 1,125 unit tests, lint, web build and `npm run size` (core 62.9 KB gz, within budget) all pass; no user-visible "Akshi" in locales or the built bundle (only translation keys and code comments); `git diff bootstrap` shows no change to frozen files, any package.json or package-lock.json.

## In progress

Nothing. B is frozen. The plan below is kept for the record.

Plan for Phases 1–6 (times are hours from 00:00):

1. ~~**Phase 1, 01–04: rebrand, navigation, frost, motion.**~~ Done (see above). Replace user-visible "Akshi" in the four base locales, `packages/content` (FAQ in four languages, as A asked), components, `index.html` (`transformIndexHtml` from BRAND) and the PWA manifest; refine `Logo.tsx`; regenerate `public/icons` with Playwright. Shell: primary items Check, Cases, Media Lab, Voice, Rehearsal, Network, Learn menu, SOS; Modules menu with registry items; mobile bar Check, Cases, Rehearsal, More. `--frost` token in both themes. `features/experience/ui/`: route transition, MagneticButton, NumberTicker, TiltCard, all tier- and reduced-motion-aware. Fix the duplicate-key bug in `ReasonList` and `HighlightedText` (index in key).
2. ~~**Phase 2, 04–07: unified intake `/check`.**~~ Done (see above). Drop zone, paste, camera/QR, 90-second recorder, upload; detection per §3; routing through `createHandoff`; `?text=`, `?url=`, `?h=`; ScanPage reads `?h=`; sample chips and privacy line.
3. ~~**Phase 3, 07–11: rehearsal.**~~ Done (see above). `scenarios.ts` (6 × 4 languages), `api/rehearsal.ts` with helpers in `api/_lib/b/`, give-in rule check, chat UI, pressure meter, debrief, `db.rehearsals`, scripted "Offline practice" fallback.
4. ~~**Phase 4, 11–14.5: Three.js landing.**~~ Done (see above). Scroll story with R3F hero behind an idle dynamic import; poster first; nothing from three in the initial chunks; heavy chunks added to the PWA `globIgnores`.
5. ~~**Phase 5, 14.5–17.5: 3D network `/graph`.**~~ Done (see above). graphology build from scans, cases (fixtures as seed) and campaign samples; Louvain and PageRank; react-force-graph-3d lazy, 2D fallback; `?case=` focus.
6. ~~**Phase 6, 17.5–20: guardian, preparedness, responsive pass, freeze.**~~ Done (see above).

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

- **Playwright on Edge (this Mac only).** Edge 158 on macOS: under Playwright's test runner every page stalls on the first WebGL or canvas call (headless, and also headed with the runner), so all desktop-edge tests time out, kit and B alike. Edge driven directly by Playwright (headed) loads every B page at 360, 768 and 1280 px with no sideways scroll; only the first WebGL start in a fresh Edge takes over 10 s. Google Chrome stable works headless. Not caused by the app; check Edge by hand on the merged build, or run the desktop-edge project on another machine (Windows CI).

- In `npm run dev`, the first visit to `/graph` in 2D can log "Invalid hook call" once while Vite re-optimises the new graph dependencies mid-session; a reload fixes it. Production builds are not affected.


## Decisions

- The experience `pages/Placeholder.tsx` is deleted: every B route now has its page and nothing else imported it. The kit's own placeholder (for A and C routes) is untouched.
- The safe word is never put into the "pause and ask" message or sent anywhere; it is the thing a real relative must say back.
- Preparedness counts only real checks (sample checks are filtered with `isSampleCheck`) so tapping a sample does not raise it.
- The tap-target e2e check uses WCAG 2.5.8's 24 px minimum (inline links in running text are exempt); the controls B added are 44 px (`min-h-tap`).

- Campaign sample messages have no entity lists, so `/graph` finds phone numbers, UPI IDs and websites in their text with small patterns of its own instead of loading the engine's full analysis for 1,244 messages.
- The graph canvas uses the night background in both themes (§6 "glowing nodes on the night background"); the page around it follows the theme.

- Vite `manualChunks` groups only `three` itself. Grouping R3F's own dependencies (`react-reconciler`, `its-fine`, `suspend-react`) with it made the entry chunk preload the whole 3D chunk, so they stay with `ShieldScene`.
- "See a case unfold" goes to `/case`: A's sample case opens from a button there (`openSampleCase`), and that code is not on this branch. After the merge it can open the sample case directly.
- The "Replay intro" button went with the old hero; the particle intro still plays once per session, and `?intro=1` replays it.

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

- A and C: `PauseAndAsk` from `@/features/experience/ui/PauseAndAsk` can go on any Scam verdict (props `className`, `variant`); it opens WhatsApp to the guardian, or `/guardian` if none is set.

- A: a route or query that opens the sample case directly (for example `/case?sample=1`) would let the landing's "See a case unfold" skip the extra click.

- A: `providersFromEnv` fixes temperature at 0.2. The rehearsal needs about 0.7 (SPEC_B §5.2), so `api/_lib/b/providers.ts` builds the same two providers with its own settings. A `temperature` option on `providersFromEnv` would let me drop that copy after the merge.

- C: `/check` records voice notes as `audio/webm;codecs=opus` in Chrome and Edge, and `audio/mp4` in Safari. `POST /api/transcribe` lists webm, ogg, wav and mpeg; please accept `audio/mp4` too, or tell me and I will skip recording on Safari.
- A: `/case/new?h=` gets `{ text?, files?, source: 'intake' }`; with several texts they are joined with a blank line. `/modules/email-auth?h=` gets either `text` (pasted headers) or one `.eml` file; `/modules/apk?h=` one file.
