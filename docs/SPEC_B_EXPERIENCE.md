# Laptop B spec: experience, unified intake, landing, rehearsal, 3D network

Read `SPEC.md` first. This file adds what Laptop B builds and how.

## 1. Role

Laptop B owns everything the user sees first and most: the rebrand and design of the whole app, the unified intake, the Three.js landing page, the scam rehearsal (UI and API), the 3D scam network, the family guardian and the preparedness score, plus the responsive and cross-browser pass and, after the merge, the demo script and screenshots.

Owned paths: SPEC.md §6.1. Branch: `feat/b-experience`, created from the `bootstrap` tag.

B never edits `features/agents/**`, `features/media/**`, `public/samples/media/**`, `public/samples/payments/**` or the frozen files. Kit components and helpers that A and C import keep their exported names and prop types (SPEC.md §6.4).

## 2. Design direction

### 2.1 Keep

The kit's design system is good and judges have not seen it: near-black night theme, cool-paper day theme, cyan as the brand light, red, amber and green only for risk, Instrument Serif headings with an italic emphasis word, Inter Tight body, Space Mono for numbers and IDs, glass surfaces, WCAG AA contrast (`styles/tokens.css`, `styles/fonts.css`). Keep them. Study `reference/ui-screenshots/` before changing anything.

### 2.2 Add

- Theme for SnowCode ("Code in the cold"): a restrained frost layer, not a winter costume. Ideas that fit: a cold blue-white secondary light (`--frost`, around `#cfe9ff` at low opacity) for glows and scanning lines; fine drifting particles on the landing only; crisp glass with a slightly higher blur on hero cards. No snowmen, no cartoon snowflakes.
- Motion: page transitions (Motion `AnimatePresence` on the route outlet), scroll-triggered reveals (kit `reveal.tsx`), magnetic primary buttons, number tickers for scores, staggered timeline rows. Respect `MotionConfig reducedMotion="user"` and the kit's device tier (`lib/deviceTier.ts`): low tier gets no 3D and no particles.
- Interactions that feel premium: hover tilt on cards (CSS 3D transform, max 6°), cursor-following light on the hero, drag-and-drop with a visible drop target, haptics-like micro-bounces on success.

### 2.3 Rebrand

- Every user-visible "Akshi", "Akshi Rakshak" or "अक्षि रक्षक"-style name in `apps/web/src/locales/*.json`, components and `index.html` becomes `{{app}}` (i18next default variable from `BRAND.name`) or reads `BRAND` from `@akshi/contracts`. Product-specific phrases are renamed generically ("Akshi view" → "X-ray view").
- `components/shell/Logo.tsx`: RakshaNetra means "the protecting eye", and the kit's `LogoMark` is already an eye inside a shield. Refine it rather than start over: a cleaner eye, a frost-edged shield, and the wordmark from `BRAND.name`. Icons in `public/icons/` regenerated from the new mark (script or hand-made SVG to PNG with Playwright, which is installed).
- `index.html` title and meta description from `BRAND` at build time (Vite `transformIndexHtml` in `vite.config.ts`).
- Renaming later must stay a one-file change: after this phase, search the repo for "Akshi" in user-visible strings; only package names, code identifiers and `reference/` may still contain it.

### 2.4 Navigation

Primary destinations, in this order: Check (`/check`), Cases (`/case`), Media Lab (`/media`), Voice (`/voice`), Rehearsal (`/rehearsal`), Network (`/graph`), Learn (menu), plus the SOS button. Modules menu keeps the kit modules plus Payment screenshot, Email check and APK check (from the registry). Mobile bottom bar: Check, Cases, Rehearsal, More. `nav.ts` keeps reading `FEATURE_NAV` from the registry; you decide how `primary` items render.

## 3. Unified intake (`/check`)

One page that replaces "which tool do I use?".

- Input surface: a large drop zone that also accepts paste (text, images from the clipboard), a text area, and buttons for Camera (photo or QR via the kit's `QRScannerSheet`), Record voice (MediaRecorder, max 90 seconds), and Upload.
- Query parameters: `?text=` and `?url=` prefill the text area and start a check (used by C's browser extension); `?h=` takes a handoff.
- Detection, shown as a chip per item that the user can change:
  - text: kit `detectInputKind` (message, chat, email, URL, UPI ID, phone); raw email headers (lines starting `Received:` or `Authentication-Results:`) → Email check;
  - image: decode QR first (kit `decodeImageFile`); if none, ask with four chips: "Screenshot of a message", "Payment screenshot", "Photo or ID card", "Something else" (default "Screenshot of a message");
  - audio → Voice; video → Media Lab.
- Routing (via `createHandoff`):
  - one text item → kit `/scan` flow (B owns `ScanPage`; make it accept `?h=`), or `/modules/email-auth?h=` for headers;
  - message screenshot → kit screenshot flow on `/scan`;
  - payment screenshot → `/payment?h=`;
  - photo or ID card, or video → `/media?h=`;
  - audio → `/voice?h=`;
  - QR → kit `/modules/qr-link` with the payload;
  - two or more items → a primary button "Investigate everything" → `/case/new?h=`.
- On your branch, A's and C's routes show their placeholders. That is expected. Test routing by checking the URL and that the handoff id is created.
- Below the input: three sample chips that load synthetic demo inputs (use the fixtures and the kit's sample texts; label Sample data), and a short "What happens to my data" line (checks run on the device; only masked text goes online when you allow it).
- Tests: detection table, query-parameter prefill, routing targets, handoff creation.

## 4. Landing page (`/`)

Rebuild the landing as a scroll story, reusing kit pieces where they fit (`HeroXray`, `ScamDeck`, `ShieldMoment`, `RiseText`, `LiveRiskMeter`, `CosmicIntro`).

1. Hero: the RakshaNetra wordmark with the native-script names from `BRAND.nativeNames` as a small subtitle, then a headline in Instrument Serif with an italic word (for example "Check it *before* it costs you." — final copy may use `BRAND.tagline`), a one-line subhead, primary "Check something" (→ `/check`), secondary "See a case unfold" (→ sample case). Behind it, a Three.js scene with React Three Fiber: a slowly rotating crystal-shield form made of thin cyan lines and frost particles, reacting gently to the cursor and to scroll. Render a static poster image first, mount the canvas after first paint and idle (`requestIdleCallback`), and skip it entirely on low tier or reduced motion.
2. "One place for anything suspicious": the input types as cards (message, link, screenshot, photo, voice, video, QR, payment screenshot, email), each linking to `/check`.
3. "Agents that show their work": an animated timeline built from `case-digital-arrest.json` (Sample data), steps lighting up as the section scrolls into view.
4. "Practise before it happens": rehearsal teaser with a two-line animated chat, → `/rehearsal`.
5. "See the network behind a scam": a small, static-render preview of the 3D graph (or a 2D canvas) → `/graph`.
6. Privacy and truth: on-device checks, masked text, never "safe".
7. SOS strip: "Already lost money? Call 1930" → `/sos`.

Performance: none of three, R3F or drei in the initial chunks (dynamic `import()` behind the idle mount). Lighthouse-style target on mobile: page usable in under 3 seconds on a mid-range phone over 4G. Check the build output names.

## 5. Scam rehearsal (`/rehearsal`, `/rehearsal/:id`, `POST /api/rehearsal`)

### 5.1 Scenarios

`digital_arrest`, `fake_kyc`, `task_job`, `otp_delivery`, `wrong_transfer`, `family_emergency`. For each, write in `features/experience/rehearsal/scenarios.ts`: a title, a one-line setup the user sees ("A caller says he is from the CBI..."), the scammer persona brief for the model (goal, pressure tactics to use, typical lines), the "tells" to teach in the debrief, and a 4-turn scripted fallback used when the API is unavailable.

### 5.2 API (`api/rehearsal.ts`, helpers in `api/_lib/b/`)

- `RehearsalRequest` → `RehearsalResponse` (SPEC.md §7.3). Rate bucket `rehearsal`. Mask user turns server-side with the engine's `maskPII` (the client masks too).
- Uses the kit's `providersFromEnv` (Groq first, Gemini fallback) with a zod schema `{ reply, tactics, done, userGaveIn }`, temperature around 0.7, 8-second timeout.
- System prompt rules (write them carefully; they are part of the safety story):
  - You are role-playing a scammer in a training simulator for the user's protection. Stay in character, in the user's language, 1–3 short sentences per turn.
  - Never ask for or accept real personal data. If the user types something that looks like a real OTP, PIN, card number, Aadhaar or account number, break character in one sentence ("Training pause: never share this, even here."), then continue.
  - If the user seems genuinely distressed, stop the role-play and point to 1930 and a trusted person.
  - Use only these tactic ids in `tactics`: the engine's `TACTICS` ids.
  - `done` is true when the user clearly escapes (refuses, says they will verify through an official number, hangs up) or clearly gives in (agrees to pay, shares a code, installs an app), or after 12 user turns. `userGaveIn` says which.
- A rule check on the user's turns also flags giving in (6-digit code shared, "I paid", "sent", "installed", a UPI ID typed) so the outcome does not rely on the model alone.

### 5.3 UI

- `/rehearsal`: scenario cards with difficulty and the tactic icons; language follows the app language; a note that this is a simulation and nothing typed leaves the device unmasked.
- Session: chat in the style of a messaging app (incoming bubbles with a typing indicator while the request runs, no fake delay beyond the real request), a pressure meter that rises with the tactics the scammer uses, "Hang up" and "Call the official number" buttons that end the session as escaped.
- Debrief: outcome, a scorecard per tactic (resisted or not), the tells for this scenario, and "Try another" and "Practise again". Save `RehearsalSession` to `db.rehearsals`.
- Offline or API failure: run the scripted fallback, labelled "Offline practice".
- Tests: scripted fallback runs to completion; give-in rule check; scorecard computation; API prompt guard with fake providers (`api/_test/b-rehearsal.test.ts`).

## 6. 3D scam network (`/graph`)

- Data: entities and links from `db.scans` (kit `AnalysisResult.entities`), `db.cases` (`CaseFile.entities`, `scanIds`), and the kit's campaign samples (`loadCampaignSamples` in `lib/engine.ts`), labelled Sample data. Until A's cases exist on your branch, seed from the two case fixtures.
- Graph with `graphology`: node types phone, UPI ID, domain, case, scan, campaign; an edge when two entities appear in the same message, case or campaign. Louvain communities (`graphology-communities-louvain`) colour the clusters; PageRank (`graphology-metrics`) sizes the nodes.
- Render with `react-force-graph-3d` (lazy chunk): glowing nodes on the night background, slow auto-rotate until the user interacts, labels on hover, click to focus with a side panel listing the scans and cases behind the node (links to `/scan/:id` and `/case/:id`). Filters by node type and "only my checks".
- `?case=<id>` focuses the camera on that case's cluster and pulses its nodes.
- Low tier, reduced motion or WebGL unavailable: the kit's `react-force-graph-2d` with the same data.
- Tests: graph building from fixtures (node and edge counts, communities computed, PageRank sums to about 1).

## 7. Family guardian and preparedness score (Tier 2)

- `/guardian`: set or change the family safe word (stored in `db.guardian` as `safeWord`; shown masked with a reveal button), choose the guardian contact (the kit's `trustedContact`), preview the "pause and ask" WhatsApp message, and copy an elder-mode link (`?simple=1`, kit).
- A small "Pause and ask" button component in `features/experience/` that pages can use (kit pages you own; A and C may copy the idea).
- Dashboard: a "Preparedness" card (0–100, never called risk or safety) from local facts: guardian contact set, safe word set, at least one rehearsal escaped, at least one check done, blocklist used. Show which steps raise it.

## 8. Responsive and cross-browser pass

- Every page you own at 360, 768 and 1280 px wide; no horizontal scroll; tap targets at least 44 px.
- Chrome and Edge desktop, Chrome on Android (Playwright projects in the kit). Add e2e smoke tests for `/check`, `/rehearsal`, `/graph` and the landing.
- Axe checks stay clean on pages you own.

## 9. After the merge (hours 20–24)

- Walk the demo story (SPEC.md §12.3) on the merged preview; report bugs in other laptops' paths to their owners; fix your own on `main`.
- `docs/demo-script.md`: a 3-minute script with exact clicks and lines, matching the story.
- Fresh screenshots for the README into `docs/screenshots/` (night and day, phone and desktop, one in Hindi or Telugu).
- Help record the demo video.

## 10. Phase plan (details in PROMPTS_B_EXPERIENCE.md)

| Phase | Hours | Content |
| --- | --- | --- |
| 0 | 0–1 | Accounts, keys, clone, `npm ci`; after the bootstrap tag, branch and verify |
| 1 | 1–4 | Rebrand, logo, navigation, frost theme layer, motion foundation (§2) |
| 2 | 4–7 | Unified intake (§3) |
| 3 | 7–11 | Scam rehearsal, API and UI (§5) |
| 4 | 11–14.5 | Three.js landing (§4) |
| 5 | 14.5–17.5 | 3D scam network (§6) |
| 6 | 17.5–20 | Guardian, preparedness, responsive and cross-browser pass, freeze (§7, §8) |
| 7 | 20–24 | Demo script, screenshots, video (§9) |
