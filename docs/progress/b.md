# Progress log: Laptop B

## Done

### Phase 0: orientation (12 Dec, about 09:30 local)

- Branch `feat/b-experience` created from tag `bootstrap` (2685653); `npm ci` clean; `core.hooksPath` set to `.githooks`.
- `npm run typecheck`: pass.
- `npm test`: 101 files, 913 tests, all pass (jsdom prints "Window's scrollTo() not implemented"; harmless).
- `npm run build -w @akshi/web`: pass. PWA precache 175 entries, 4,474 KiB. Chunks over 500 kB: `engine` (563 kB, 172 kB gz) and `model` (561 kB, 135 kB gz). These come from the kit; check in Phase 4 that the landing does not pull them in.
- Dev servers: web on http://localhost:5173, API on http://localhost:3001/api (health ok; no AI keys yet, so `ai.groq` and `ai.gemini` are false).
- Route sweep (headless Chromium, every path in SPEC.md §8.1): all render with no page errors. B placeholders: /check, /rehearsal, /rehearsal/:id, /graph, /guardian. A placeholders: /case, /case/new, /case/:id, /payment, /payment/:id, /modules/email-auth, /modules/apk. C placeholders: /media, /media/:id, /voice, /voice/:id. Bare `/learn` and `/modules` show "Page not found", as in the kit (only their sub-routes exist).

## In progress

Plan for Phases 1–6 (times are hours from 00:00):

1. **Phase 1, 01–04: rebrand, navigation, frost, motion.** Replace user-visible "Akshi" in the four base locales, `packages/content` (FAQ in four languages, as A asked), components, `index.html` (`transformIndexHtml` from BRAND) and the PWA manifest; refine `Logo.tsx`; regenerate `public/icons` with Playwright. Shell: primary items Check, Cases, Media Lab, Voice, Rehearsal, Network, Learn menu, SOS; Modules menu with registry items; mobile bar Check, Cases, Rehearsal, More. `--frost` token in both themes. `features/experience/ui/`: route transition, MagneticButton, NumberTicker, TiltCard, all tier- and reduced-motion-aware. Fix the duplicate-key bug in `ReasonList` and `HighlightedText` (index in key).
2. **Phase 2, 04–07: unified intake `/check`.** Drop zone, paste, camera/QR, 90-second recorder, upload; detection per §3; routing through `createHandoff`; `?text=`, `?url=`, `?h=`; ScanPage reads `?h=`; sample chips and privacy line.
3. **Phase 3, 07–11: rehearsal.** `scenarios.ts` (6 × 4 languages), `api/rehearsal.ts` with helpers in `api/_lib/b/`, give-in rule check, chat UI, pressure meter, debrief, `db.rehearsals`, scripted "Offline practice" fallback.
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

## Known issues

## Decisions

- Local setup: the workspace folder was an unversioned copy of the first commit (1d6580b) with no local changes, so it was turned into the clone in place rather than cloning beside it.

## Requests
