# RakshaNetra

**रक्षानेत्र · రక్షానేత్ర · রক্ষানেত্র**, "the protecting eye". _Check it before it costs you._

RakshaNetra checks anything suspicious that reaches an Indian phone: a message, a link, a screenshot, a photo, a voice note, a QR code, a payment screenshot, email headers or an Android app. Named investigation agents look at it, show their work step by step, and return a verdict, the evidence and what to do next. It works in English, Hindi, Telugu and Bengali.

Built in 24 hours for SnowCode, problem 3: _"Cybersecurity & Deepfakes. Detect scams, phishing, fake media and UPI/online fraud before users get hurt."_ It builds on our earlier project. [Built on our earlier project](#built-on-our-earlier-project) lists exactly what is new.

- **Live site:** _added after the Vercel deploy_
- **Licence:** MIT

## What it does

You put everything into one box at `/check`: paste, drop, photograph, record or upload. RakshaNetra works out what each item is and sends it to the right check. "Investigate everything" opens a **Case File** instead. A planner chooses the agents, and each one runs in a live timeline:

| Agent       | What it looks at                                                                                                                                                          |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Message     | Scam wording in English, Hindi, Hinglish, Telugu and Bengali (rules also for Marathi, Tamil, Kannada, Malayalam and Gujarati), entities, tactics, an on-device scam model |
| Link        | Redirects, domain age, Google Safe Browsing, first certificate seen, DNS, and the page itself (password forms, borrowed bank logos, copy-and-run tricks)                  |
| Payment     | A payment screenshot read with on-device OCR: reference number format, amount, time, status text                                                                          |
| Media       | Photo metadata, Content Credentials, error-level analysis                                                                                                                 |
| Voice       | A transcript (Whisper), then what the caller asks for: money, secrecy, authority                                                                                          |
| Known scams | Your earlier cases, a blocklist and similar sample scams                                                                                                                  |

A fixed set of rules weighs the agents' scores into one case score. The verdict is **Scam**, **Suspicious** or **No warning signs found**, and "Why this score" shows every step of the sum. The AI summary, when it is on, only describes findings; it never changes the score. Every case has SHA-256 hashes of the original files, a downloadable report and evidence pack, and ready-to-edit drafts for 1930, cybercrime.gov.in, Chakshu, the bank and the family.

## The demo story

One "digital arrest" attempt, across every input type. All demo inputs are made up and labelled **Sample data**.

1. A WhatsApp message: _"CBI notice: a money laundering case is registered on your Aadhaar. You are under digital arrest…"_, with a link and a phone number.
2. A photo of a "police ID card".
3. A voice note demanding a transfer within the hour.
4. A UPI QR code "to clear your name".

Drop all four on `/check` → **Investigate everything**. The Message agent finds the authority claim, the legal threat and the demand for secrecy. The Link agent looks the site up. The Media agent reads the photo's metadata and compression. The Voice agent transcribes the note and flags the authority claim and the secrecy demand. The case ends as **Scam**. From there:

- "Open in the scam network" (`/graph`) shows the case's cluster in 3D.
- "Next steps" gives the 1930 complaint, Chakshu and family drafts, and SOS calls 1930.
- `/rehearsal` lets anyone practise saying no to the same scammer.

To see a finished case without any inputs, use `/case` → **Try the sample case**.

## Features

Status as of the final merge, 12 Dec 2026. Only features that run are listed as working.

### Tier 1

| Feature                                                                                                                                         | Where                               | Status                                                                                                                        |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| One drop zone for every input; detects the kind and routes it; "Investigate everything"                                                         | `/check`                            | Working                                                                                                                       |
| Case File with 9 agent steps, live timeline, per-step tool trace, evidence hashes, report, evidence pack                                        | `/case`, `/case/new`, `/case/:id`   | Working                                                                                                                       |
| Link intel: redirects, RDAP domain age, Safe Browsing, crt.sh, DNS over HTTPS, guarded page fetch                                               | `/api/intel/url`, inside every case | Working. Safe Browsing needs its key; crt.sh is often overloaded, so the certificate date is often missing                    |
| Payment screenshot checker: OCR fields, format and consistency checks, shop QR sticker guard                                                    | `/payment`                          | Working. The edited-area check works only on photos saved as JPEG; on screenshots it says "could not tell" (see Known limits) |
| Media Lab: metadata, Content Credentials (C2PA), error-level heatmap, frequency view                                                            | `/media`                            | Working. Frequency view is marked Experimental                                                                                |
| On-device AI-image model (37 MB, downloaded only after you agree)                                                                               | `/media`                            | Experimental: in our tests it did not reliably separate AI images from camera photos                                          |
| Voice and call shield: upload or record (90 s), Whisper transcript, request flags, spectrogram, safe-word prompt, "type what was said" fallback | `/voice`                            | Working                                                                                                                       |
| Scam rehearsal: an LLM plays the scammer in your language; our rules decide if you gave in; tactics scorecard; scripted offline practice        | `/rehearsal`                        | Working                                                                                                                       |
| 3D scam network: phones, UPI IDs, domains, cases, campaigns; Louvain communities, PageRank sizing; a 2D view                                    | `/graph`                            | Working                                                                                                                       |
| Landing with a 3D shield (loads after first paint, never on low-end devices or with reduced motion)                                             | `/`                                 | Working                                                                                                                       |

### Tier 2 and 3

| Feature                                                                                            | Where                  | Status                      |
| -------------------------------------------------------------------------------------------------- | ---------------------- | --------------------------- |
| Email check: SPF, DKIM, DMARC from pasted headers or a `.eml`, display-name spoofing, DMARC lookup | `/modules/email-auth`  | Working                     |
| Similar sample scams: BM25, plus embeddings when the AI second opinion is on                       | inside every case      | Working                     |
| Family guardian: safe word, guardian contact, "pause and ask" on WhatsApp                          | `/guardian`            | Working                     |
| Preparedness score (how prepared you are, from facts on this device)                               | `/guardian`, dashboard | Working                     |
| APK reader: permissions and services from the binary manifest, read on the device                  | `/modules/apk`         | Working                     |
| Chrome and Edge extension                                                                          | `apps/extension`       | **Not built** (a stub only) |
| Video frame sampling                                                                               |                        | **Not built**               |

### Also built during the hackathon

- **More languages:** Marathi, Tamil, Kannada, Malayalam and Gujarati scam rules, plus Telugu and Bengali typed in Latin letters.
- **New scam patterns:**
  - money mules, a "new number" posing as family, sextortion and loan-recovery threats
  - crypto payment requests, Telegram and WhatsApp task-group invites
  - invoices whose bank details "changed"
  - RBI digital-lending red flags
  - SEBI registration numbers and `@valid` UPI handles
- **Tools listed on `/case`:**
  - caller and SMS sender check
  - SMS inbox triage
  - look-alike website hunter
  - Office and PDF attachment check (macros, launch actions)
  - AI labels in image files
  - social profile check
  - money recovery tracker with deadlines
  - security checkup
  - official RBI and SEBI alerts
  - robustness lab (30 disguises of a message)
  - evidence-pack verifier
- **Inside a case:** WhatsApp chat export import with a timeline, "Ask about this case" (answers cite findings), and same-campaign links between your cases.

### Kept from our earlier project and still in the app

Quick Scan, screenshot check, collect-request guard, QR X-ray, link anatomy, chat check, statement scan, SOS with 1930, evidence report, elder mode, share cards, Dojo drills, Ask, the scam taxonomy network, the Proof page, day and night themes.

## Architecture

```
Browser (PWA, phone-first, offline for text)
  React 19 app
  ├─ features/agents ──── packages/agents      LangGraph.js (web build, lazy): planner → agents → reconciler → summary
  ├─ features/experience  three, R3F, react-force-graph-3d, graphology (lazy)
  ├─ features/media ───── packages/media       exifr, c2pa-web, transformers.js, Web Audio (lazy)
  ├─ kit pages
  └─ packages/engine      rules, scam model, links, UPI, OCR (tesseract.js, self-hosted), PII masking
     Dexie (IndexedDB): cases, reports, evidence, all on the device
                │ optional, masked text only (audio for transcription)
Vercel Functions (Node)
  kit:  analyze, ai/analyze, ai/vision, ask, expand, domain-age, reports, health
  new:  intel/url, intel/dns, intel/lookalikes, case/summary, case/ask, embed, alerts, rehearsal, transcribe
                │
Groq (LLM, Whisper) · Gemini (fallback LLM, embeddings) · Google Safe Browsing · crt.sh · dns.google · rdap.org · RBI and SEBI RSS
```

- **Contracts first.** Every type crossing a package or network boundary is a zod schema in `packages/contracts`.
- **One-way handoff.** Pages pass files to each other through an in-memory handoff (`?h=<id>`), never through the server.
- **Light first load.** The landing page's first load contains none of three, transformers.js, c2pa-web or LangGraph; each is loaded by the page that needs it.

| Path                                    | What                                                                       |
| --------------------------------------- | -------------------------------------------------------------------------- |
| `apps/web`                              | The PWA                                                                    |
| `apps/extension`                        | Browser extension (stub)                                                   |
| `packages/contracts`                    | Shared zod schemas, the brand, fixtures                                    |
| `packages/engine`                       | Rules, entity extraction, links, UPI and QR, fusion, masking, OCR          |
| `packages/model`                        | TF-IDF + logistic regression scam model, run in the browser                |
| `packages/agents`                       | Case agents, payment checks, email, APK, Office/PDF readers, similar scams |
| `packages/media`                        | Image and voice analysis                                                   |
| `packages/content`, `packages/insights` | FAQ, drills, rehearsal scenarios; statement scan                           |
| `api/`                                  | Vercel Functions                                                           |
| `ml/`, `data/`, `eval/`                 | Training data generator, training, evaluation harness                      |

## Tech stack

TypeScript (strict), React 19, Vite, React Router, Tailwind CSS v4, shadcn/ui, Motion, zustand, Dexie, i18next, vite-plugin-pwa, zod, LangGraph.js, MiniSearch, fflate, three with React Three Fiber, react-force-graph-3d, graphology, exifr, c2pa-web, transformers.js, tesseract.js, Vercel AI SDK (Groq, Gemini), Vitest, Testing Library, Playwright, GitHub Actions, Vercel.

## Free services and their limits

| Service                   | Used for                                                                         | Limit or catch                                                       |
| ------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Groq (free tier)          | AI second opinion, case summary, rehearsal, Whisper transcription                | Rate limits per minute; Whisper about 20 requests a minute           |
| Google Gemini (free tier) | Fallback LLM, embeddings for similar scams                                       | Free-tier prompts may be used by Google, so only masked text is sent |
| Google Safe Browsing v4   | Link reputation                                                                  | Needs a key; without one the link shows "not checked", never "clean" |
| crt.sh                    | First certificate seen                                                           | Often overloaded; we wait 4 s and then report nothing                |
| dns.google, rdap.org      | DNS records, domain age                                                          | Public, unauthenticated                                              |
| RBI and SEBI RSS feeds    | Official alerts                                                                  | Cached 30 minutes                                                    |
| Hugging Face              | Downloads the on-device AI-image model once (about 37 MB), after the user agrees |                                                                      |
| Upstash Redis (optional)  | Community reports from the earlier project                                       | Off unless configured                                                |
| Vercel Hobby              | Hosting and functions                                                            | 4.5 MB request bodies, so audio is capped at 4 MB                    |

## How to run

Node 22 or later.

```bash
npm ci
npm run dev        # app on http://localhost:5173, API on http://localhost:3001/api
```

Text checks, cases, payment screenshots, the Media Lab, email headers and APKs work without any keys. For the AI features, copy `.env.example` to `.env` and fill in what you have:

| Variable                                                                                               | For                                                  |
| ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| `GROQ_API_KEY`, `GROQ_MODEL` (we used `openai/gpt-oss-120b`), `GROQ_STT_MODEL`                         | AI second opinion, summary, rehearsal, transcription |
| `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_VISION_MODEL`, `GEMINI_EMBED_MODEL` (`gemini-embedding-001`) | Fallback LLM, embeddings                             |
| `SAFE_BROWSING_API_KEY`                                                                                | Safe Browsing                                        |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN`                                                                 | Community reports (optional)                         |

```bash
npm run typecheck && npm run lint && npm test   # 194 test files, 1,933 tests
npm run build -w @akshi/web                      # production build in apps/web/dist
npm run smoke -- https://<your-deploy>.vercel.app  # checks every API route on a deploy
```

To deploy, import the repository into Vercel and set the variables above. `vercel.json` sets the SPA rewrites and the security headers.

## Privacy

- Text checks, OCR, the scam model, image analysis, the APK and Office readers and email-header parsing all run **on the device**.
- Cases, reports and original files are stored in the browser (IndexedDB) and never uploaded.
- When the AI second opinion is on, only **masked** text leaves the device. Phone numbers, UPI IDs, emails, card and account numbers, Aadhaar-like numbers, PAN, names after a greeting and link paths are replaced before sending.
- A voice note is sent to Groq to be transcribed. Audio cannot be masked, so this is the one input that leaves the device as it is. You can type what was said instead.
- Links are fetched by our server through a guard that refuses private and internal addresses. Server logs keep status codes and timings, never the content.

## Truth rules

These hold in every screen, this README and the demo:

- Never "safe". The lowest verdict is **No warning signs found**.
- Media checks never say "fake" or "real". They report signals: _Strong concerns_, _Some concerns_, _No concerns found_. A signal is not proof.
- Voice checks judge what the voice asks for. We do not claim to detect a cloned voice.
- Payment checks always end with "Confirm the money in your bank app, not in a screenshot."
- Anything made up carries a visible **Sample data** label.
- No statistic about scams in India appears without a source someone on the team opened.
- No invented delays: a step stays on screen for at most 400 ms so it can be read.
- The LLM never decides a verdict. Its share is capped, and every claim must rest on findings passed to it.

## Known limits

- **Edited amounts on screenshots.** Error-level analysis is unreliable on screenshots and lossless PNGs, so the Media agent skips it there. On a payment screenshot, the "signs of editing near the amount" check therefore says "could not tell". It can answer for JPEG photos.
- **AI-image model.** The on-device model is experimental. It is off until the user agrees to the download, and it can only raise "some concerns", never decide alone.
- **Translations.** Hindi, Telugu and Bengali strings were written with AI help and need a native reader. Some long Media Lab and Voice text falls back to English.
- **Not built:** the browser extension and video frame sampling.
- **Audit:** `npm audit` reports 4 moderate advisories, all in build tooling (glob and minimatch under workbox-build). Nothing shipped to the browser or the API includes them.

## AI tools used

The code was written with **Claude Code**, one session per laptop on three laptops, each working from its own spec:

| Laptop | Spec                                                     | Area                                                            |
| ------ | -------------------------------------------------------- | --------------------------------------------------------------- |
| A      | [`docs/SPEC_A_AGENTS.md`](docs/SPEC_A_AGENTS.md)         | Contracts, agents, link intel, payments, email, APK, API, merge |
| B      | [`docs/SPEC_B_EXPERIENCE.md`](docs/SPEC_B_EXPERIENCE.md) | Rebrand, intake, landing, rehearsal, 3D network, guardian       |
| C      | [`docs/SPEC_C_MEDIA.md`](docs/SPEC_C_MEDIA.md)           | Media and voice analysis, transcription                         |

[`docs/SPEC.md`](docs/SPEC.md) is the shared plan. Each laptop worked in its own paths and on its own branch, and everything was merged once at the end. The progress logs in [`docs/progress/`](docs/progress/) record what was built, checked and deferred.

At runtime the app uses LLMs from Groq and Google Gemini (see above) and the on-device model `onnx-community/CommunityForensics-DeepfakeDet-ViT-ONNX` through transformers.js.

## Built on our earlier project

RakshaNetra starts from **Akshi Rakshak**, our Indian UPI scam checker from an earlier hackathon. It was trimmed into a reuse kit (see [`REUSE_MAP.md`](REUSE_MAP.md)) and imported as the first commit. Its old specs and logs are in `reference/` for history.

**From the earlier project (858 tests when imported):**

- **`packages/engine`:** rules in en, hi, romanised Hindi, te and bn with negation and disguise-proof matching; entity extraction; look-alike and punycode link checks; UPI URI, QR and collect-request checks; fusion with safety floors; attack story; PII masking; the OCR worker.
- **Other packages:** `packages/model` (the TF-IDF scam model), `packages/content`, `packages/insights`, and the base of `packages/contracts`.
- **API:** `analyze`, `ai/analyze`, `ai/vision`, `ask`, `expand` with its SSRF guard, `domain-age`, `reports`, `health`, rate limits and security headers.
- **Web app:** the shell and the pages under "Kept from our earlier project" above.
- **Data and evaluation:** `ml/`, `data/` and `eval/`.

**New during SnowCode (130 commits after the import):**

- **Packages:** `packages/agents` (all of it) and `packages/media` (all of it).
- **Engine:** five more rule languages and two romanised ones.
- **API:** all nine new routes (`intel/*`, `case/*`, `embed`, `alerts`, `rehearsal`, `transcribe`).
- **Web pages:**
  - `/check`, `/case/*`, `/payment`, `/modules/email-auth` and `/modules/apk`
  - `/media`, `/voice`, `/rehearsal`, `/graph` and `/guardian`
  - the new landing, the RakshaNetra rebrand and the frost visual layer
- **Contracts:** the new schemas in `packages/contracts/src/snow.ts`.
- **Tests:** about 1,075 new, for 1,933 in total.
