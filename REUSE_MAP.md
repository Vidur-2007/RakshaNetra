# SnowCode reuse kit

The SnowCode build specs and phase prompts are in `docs/` (start with `docs/SPEC.md`). Everything below describes the code this repository starts from.

This is the AkshiRakshak monorepo (github.com/Vidur-2007/AkshiRakshak, commit 5817eef, 22 Nov 2026) trimmed for SnowCode problem 3. It was checked on 11 Dec 2026: `npm ci`, `npm run typecheck`, 858 tests in 96 files, and `npm run build -w @akshi/web` all pass. Node 22 or later.

```bash
npm ci
npm run dev        # app on http://localhost:5173, API on http://localhost:3001/api
```

Text checks need no keys. Copy `.env.example` to `.env` only when you want the AI second opinion (Groq, then Gemini).

## What was removed

- `.git` history. Start a fresh repo for SnowCode, then create the four branches from it.
- The Telegram bot (`api/telegram.ts`, its lib, test, setup script, smoke check and env variable). Two unused `telegram` rate-limit entries remain in `api/_lib/ratelimit.ts`.
- The Arthaton promo video (`apps/web/public/video/`, `docs/videos/`) and the feature-list PDF.
- `docs/` and the root `README.md` and `CLAUDE.md`. They moved to `reference/` because they describe Arthaton, the old team and the old schedule. Some code comments still point at `docs/progress/...`; read those files in `reference/progress/`.

## Module map

Keep means use as it is. Adapt means use it, but change copy, data or scope for SnowCode.

| Area | Path | Decision | Why |
| --- | --- | --- | --- |
| Shared types and zod schemas | `packages/contracts` | Keep | Every package and the API validate against these. Add new types (image signals, rehearsal) here first. |
| Detection engine | `packages/engine` | Keep | Rules in en/hi/hi-Latn/te/bn with negation, disguise-proof matching view, entity extraction, link lookalikes and punycode, UPI URI/QR/collect checks, fusion, attack story, actions, PII masking, OCR worker. This is the core of problem 3. |
| OCR assets | `packages/engine/assets` | Keep | Self-hosted tesseract.js worker, core and tessdata for 4 languages, so screenshot checks work offline. |
| Scam model | `packages/model` | Keep | TF-IDF + logistic regression exported to JSON (133 KB gz), runs in the browser. |
| Training pipeline | `ml/`, `data/` | Keep | Template generator, 19 scam types, 3,579 synthetic messages, family-level splits. Retrain in seconds if you add scam types. |
| Evaluation | `eval/` | Keep | `npm run eval` regenerates the Proof page numbers. Rerun it after any rule or model change so the numbers you show are current. |
| Content | `packages/content` | Adapt | FAQ, Dojo drills, emergency steps, samples, indicators (sample data), campaign samples. Review copy; add SnowCode samples. |
| Statement scan | `packages/insights` | Adapt or hide | CSV parser + Isolation Forest. Fraud-adjacent but closer to problem 4. Keep the route if time allows; hide it from nav otherwise. |
| API | `api/` | Keep | analyze, ai/analyze, ai/vision, ask, expand (with SSRF guard), domain-age (RDAP), reports (Upstash, optional), health. Rate limits and security headers included. |
| Scripts | `scripts/` | Keep | dev API server, OCR asset copy, bundle-size budget, smoke test, API build. |
| CI and deploy | `.github/workflows/ci.yml`, `vercel.json` | Keep | Vercel Hobby deploy with SPA rewrites and security headers. |
| Web app shell | `apps/web/src/components/shell` | Adapt | Top bar, bottom tab bar, command palette, language switcher, theme toggle, elder toggle, SOS button. Rebrand `Logo.tsx`. |
| Landing | `components/home`, `styles/home.css` | Adapt | CosmicIntro (particle intro), HeroXray (phone with labelled red flags), ScamDeck (19-card deck with shield on/off), ShieldMoment, RiseText. Strongest UI asset; change copy and brand. |
| Analysis screens | `components/analysis` | Keep | Verdict header, risk gauge, highlighted phrases, claims vs reality, Scam Replay, campaign match, layer breakdown, action dock, read-aloud, feedback. |
| Scan and modules | `components/scan`, `components/modules`, pages | Keep | Quick Scan with live meter, screenshot flow with boxes over risky words, live listen, collect-request mock + PIN explainer, QR X-ray, URL anatomy, chat views. |
| Learn and network | `components/learn`, `components/network`, Dojo pages | Adapt | Taxonomy canvas (Radar/Nebula/Blueprint), Dojo drills, Ask panel. Dojo is the base for the AI rehearsal feature below. |
| SOS, elder mode, share | pages and components | Keep | 1930-first recovery flow, evidence report, full-screen elder verdict, share cards. |
| Locales | `apps/web/src/locales` | Adapt | en, hi, te, bn. The brand name appears 46 times in `en.json`. |

## Rebranding

The internal package scope `@akshi/*` and the `akshi_ml` Python package can stay as they are. Judges see only the UI, and renaming the scope touches every import. User-visible places to change: `components/shell/Logo.tsx`, the four locale files, `apps/web/index.html`, the PWA manifest in `apps/web/vite.config.ts`, icons in `apps/web/public/icons`, sample screenshots in `apps/web/public/samples`, and `LICENSE` (MIT; keep the original notice and add your own line).

## What SnowCode needs that the kit does not have

- AI scam rehearsal: an LLM plays the scammer, the user practises getting out, then gets a tactics scorecard. Build it on `api/_lib/ai.ts` (provider fallback, JSON-schema output) and the Dojo pages.
- Image authenticity signals for the deepfake part of the problem statement: EXIF and metadata checks and error-level analysis on a canvas, shown as signals, never as a verdict. Nothing for this exists yet.
- Family safe word and a guardian view on top of the existing share cards.
- Optional Chrome/Edge extension. `@akshi/engine` is a plain library, so an MV3 extension can import it directly.
- Three.js. The UI brief names it, but the current visuals use Canvas 2D and WebGL with no 3D library. `three` is well over the 100 KB-gzip limit the old CLAUDE.md set for web dependencies, so lazy-load it on the landing page only.

## Reference folder

- `reference/specs/`: the old master spec, three part specs and three prompt files. Same 4 + 3 structure you want for SnowCode, so use them as the template.
- `reference/progress/`: phase logs with known issues and measured numbers.
- `reference/ui-screenshots/`: 26 screenshots of every screen, day and night, four languages, phone sizes.
- `reference/akshi-README.md`, `akshi-CLAUDE.md`, `dataset-card.md`, `eval-notes.md`, `demo-script.md`, `i18n-review.md`.

## Design system (from `styles/tokens.css` and `styles/fonts.css`)

Night theme is near-black (`#05070b`) with warm off-white text (`#f1ebe0`); day theme is cool paper (`#eef0f2`). Cyan `#3de0ff` is the brand and the scanning light; violet `#8f75ff` marks anything from the AI. Red, amber and green are used only to mean a risk level. Glass surfaces use a 16 px blur with text on a backing of at least 72% opacity, and every text colour meets WCAG AA in both themes. Headings are Instrument Serif (with italic for the emphasised word), body is Inter Tight, pattern cards use Space Grotesk, scores and IDs use Space Mono, and Indic scripts use Noto Sans. Motion comes from the `motion` package; `AppShell.tsx` sets the reduced-motion behaviour and the intro, deck and network canvas each respect it.
