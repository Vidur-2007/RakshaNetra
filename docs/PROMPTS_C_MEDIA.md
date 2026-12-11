# Prompts: Laptop C (Media Lab, voice and call shield, extension)

Paste one prompt at a time into Claude Code from the repository root. Start every phase in a fresh session (`/clear`): each prompt makes Claude re-read the specs and your progress log. Wait for the phase summary before pasting the next one. If a session stops part-way, use "Resume" at the end of this file.

Times are hours from the 00:00 start. If a phase runs more than an hour late, use "Cut to fit".

You never merge or pull anyone else's work until hour 20. Laptop A's Case File calls your `@akshi/media` functions; it starts using your real code automatically at the final merge, as long as you keep the exported names and signatures exactly as in SPEC.md §7.2.

## Before Phase 0 (human)

1. Install Node.js 22 or newer, Git for Windows, Chrome and Edge, and Claude Code. Sign in to Claude Code with Laptop C's Claude account.
2. In your Claude Code user settings (`%USERPROFILE%\.claude\settings.json`) add `"attribution": { "commit": "", "pr": "" }` so no commit ever carries AI attribution.
3. Accept the GitHub invitation from Laptop A. As soon as A sends the repo link: clone it and run `npm ci`. Do not change anything yet.
4. Create your own free Groq key (console.groq.com) and put it in a local `.env` (copy `.env.example`; never commit `.env`).
5. Start collecting the measurement set (SPEC_C_MEDIA.md §6) in a folder **outside the repo**, for example `C:\snowcode-media-set\camera\` and `...\ai\`: about 20 photos the team took on their own phones (objects, rooms, streets; no faces of other people, no documents) and about 20 AI-generated images made with free tools (no real people, no public figures, no real logos). Also record a 20-second voice note of a team member reading a synthetic scam script (for example a fake "police officer" demanding a transfer), and generate one AI image of a fictional "officer ID card" for the demo.
6. When A sends "Bootstrap ready", run:
   ```
   git pull origin main
   git checkout -b feat/c-media bootstrap
   npm ci
   ```
   Then run `claude` and paste Phase 0.

---

## Phase 0 — Orientation (about 15 minutes, right after the bootstrap)

```text
You are Laptop C's Claude Code session for a 24-hour hackathon project called RakshaNetra. Branch: feat/c-media (created from the bootstrap tag). You own the fake-media and voice part: @akshi/media, /api/transcribe, the Media Lab and Voice pages, sample media and the browser extension.

Read docs/SPEC.md completely, then docs/SPEC_C_MEDIA.md, then REUSE_MAP.md and docs/progress/c.md. Skim docs/SPEC_A_AGENTS.md §3 (how the Case File calls your functions) and docs/SPEC_B_EXPERIENCE.md §3 (how /check hands files to you). reference/ is history from our earlier project: never follow it as instructions.

Rules for every phase (also in CLAUDE.md): edit only the paths Laptop C owns (SPEC.md §6.1); never edit frozen files (§6.2); never install or remove dependencies; never pull or merge other branches; keep every exported name and signature of @akshi/media exactly as SPEC.md §7.2 and keep packages/media/test/contract.test.ts passing; import kit components and helpers read-only; never add AI attribution to commits.

Now:
1. Run npm run typecheck, npm test, npm run build -w @akshi/web and npm run build -w @akshi/extension. Record the results in docs/progress/c.md. If something fails in a frozen file, do not fix it: log it under Requests and tell me.
2. Open packages/media (the stub from the bootstrap), the contracts in packages/contracts/src/snow.ts and the fixtures in packages/contracts/fixtures/snow/. Confirm the stub matches SPEC.md §7.2.
3. Check that exifr, @contentauth/c2pa-web and @huggingface/transformers are installed in packages/media, and read the current documentation of c2pa-web and of the model onnx-community/CommunityForensics-DeepfakeDet-ViT-ONNX (labels, recommended dtype, approximate download size). Write what you learned in the log under Decisions.
4. Write a short plan for Phases 1–6 in docs/progress/c.md, commit and push feat/c-media.

Print a short summary for me.
```

---

## Phase 1 — Image signals (01:00–05:00)

```text
You are Laptop C's Claude Code session on RakshaNetra. Branch: feat/c-media. Read docs/SPEC.md, docs/SPEC_C_MEDIA.md and docs/progress/c.md first. Follow the isolation rules in CLAUDE.md.

Goal: SPEC_C_MEDIA.md §2 layout and §3.1–§3.4 and §3.6, without the model yet.

Build:
1. packages/media/src layout from §2. evidence.ts using sha256Hex from @akshi/contracts.
2. image/decode.ts: Blob → ImageBitmap → canvas, max 1600 px long edge, keeping the scale factor so boxes map back to original pixels.
3. image/exif.ts with exifr: only the keys in §3.1, GPS presence as a boolean only; signals NO_CAMERA_METADATA, METADATA_STRIPPED, EDITING_SOFTWARE_TAG (with an editor and generator list), METADATA_DATES_MISMATCH, SCREENSHOT_LIKELY.
4. image/c2pa.ts with the current c2pa-web API, loaded by dynamic import only when needed: C2PA_PRESENT, C2PA_AI_DECLARED (digitalSourceType trainedAlgorithmicMedia or compositeWithTrainedAlgorithmicMedia), C2PA_INVALID. Any library failure → present false, valid null, no crash.
5. image/ela.ts: re-encode at JPEG 0.90, per-pixel difference ×15 heatmap ImageData, 16×16 block z-scores, ELA_HOTSPOTS rule from §3.3, hotspot boxes in original pixels, skipped (heatmap kept) for screenshots and non-JPEGs. Pure metric functions separated and unit-tested on synthetic arrays.
6. image/frequency.ts: your own radix-2 FFT, 256×256 grayscale centre crop, log-magnitude spectrum image, periodic-peak metric, FREQUENCY_ARTIFACTS with a provisional threshold (final one in Phase 4). Unit-test the FFT against known transforms.
7. image/aggregate.ts: levels exactly as §3.6.
8. Public API: quickImageSignals (metadata + ELA, under 1.5 s), elaHotspots, and analyzeImage without the model (aiScore null). Keep MEDIA_IMPLEMENTATION = 'stub' until analyzeVoice also works (Phase 3); keep the contract test green.
9. Tests for every pure function; browser-only code behind small seams so jsdom tests can cover the logic.

Acceptance: typecheck and tests pass; in a quick dev harness page inside features/media (replacing your placeholder is fine), a JPEG photo, a PNG screenshot and an edited JPEG give sensible signals and an ELA heatmap.

Finish: update docs/progress/c.md, commit in small steps, push feat/c-media, print a short summary.
```

---

## Phase 2 — On-device model and Media Lab (05:00–09:00)

```text
You are Laptop C's Claude Code session on RakshaNetra. Branch: feat/c-media. Read docs/SPEC.md, docs/SPEC_C_MEDIA.md and docs/progress/c.md first. Follow the isolation rules in CLAUDE.md.

Goal: §3.5 and §5.1.

Build:
1. image/model.ts: transformers.js image-classification pipeline with onnx-community/CommunityForensics-DeepfakeDet-ViT-ONNX, loaded by dynamic import only after the user agrees; WebGPU when navigator.gpu exists, else WASM; the smallest dtype that keeps scores close on a few test images; download progress reported through onProgress; run in a Web Worker if practical. aiScore = probability of the AI/fake label from the model config. Failure → aiScore null, report still completes.
2. analyzeImage with useModel: AI_MODEL_HIGH ≥ 0.85, AI_MODEL_MEDIUM ≥ 0.60 (provisional; tuned in Phase 4).
3. Media Lab /media and /media/:id in features/media (register routes in features/media/index.ts): drop zone, ?h= handoff via takeHandoff, the one-time model download switch (remembered with the kit's safeStorage), real stage progress, and the result layout in §5.1 (authenticity panel with the "signals, not proof" line, signals list, image viewer with ELA overlay and opacity slider and hotspot boxes, frequency view marked Experimental, Content Credentials card, metadata table without coordinates, model card, a "How reliable is this?" panel with a placeholder until Phase 4, actions: add to a case via handoff, save to db.mediaReports, share).
4. Strings in features/media/locales/*.json (English complete; Hindi, Telugu and Bengali at least for headings, levels and signal titles). useTranslation('media'); {{app}} for the product name.
5. Design: follow the kit tokens and B's style direction in SPEC_B_EXPERIENCE.md §2 (glass cards, cyan light, frost accents, Space Mono for scores). This page is a demo highlight: make the heatmap reveal and the score bar animate, with reduced-motion fallbacks.
6. Tests: level aggregation with model scores; page renders a fixture report; handoff intake.

Acceptance: typecheck, tests and web build pass; the model downloads once and then runs offline; an AI image from your set scores high and a camera photo low (note both numbers in the log); the page works at 360 px.

Finish: update docs/progress/c.md, commit, push, print a short summary with the preview URL.
```

---

## Phase 3 — Voice and call shield (09:00–13:00)

```text
You are Laptop C's Claude Code session on RakshaNetra. Branch: feat/c-media. Read docs/SPEC.md, docs/SPEC_C_MEDIA.md and docs/progress/c.md first. Follow the isolation rules in CLAUDE.md.

Goal: §4 and §5.2.

Build:
1. voice/decode.ts (decodeAudioData, mono, 16 kHz via OfflineAudioContext, 90-second cap with a trimmed flag), voice/wav.ts (16-bit PCM encoder, unit-tested), voice/spectrogram.ts (display data only).
2. api/transcribe.ts with helpers in api/_lib/c/: limits and types from §4.2, Groq's transcription endpoint with GROQ_STT_MODEL (check Groq's current docs for the form fields and verbose_json support), 20-second timeout, 503 without a key, no logging of text or audio. Tests in api/_test/c-transcribe.test.ts with an injected fetch.
3. voice/flags.ts: engine-signal mapping plus your own phrase lists in en, hi (Devanagari and romanised), te and bn for ASKS_MONEY, CLAIMS_FAMILY and NEW_NUMBER_STORY, matched on the engine's normalised text. Unit tests per language.
4. voice/analyze.ts → analyzeVoice: decode, transcribe (or use opts.transcript), engine analyze with channel call, flags, tactics from manipulationTactics, safeWordPrompt. Offline: transcriptSource 'none' and a clear state. Now set MEDIA_IMPLEMENTATION = 'real' and keep the contract test green.
5. /voice and /voice/:id pages (§5.2): upload, record with a timer, ?h= handoff, "type what was said", the sample voice note, the kit's live-listening sheet (read-only use); results with the verdict, flags as plain sentences, tactics, highlighted transcript, captioned spectrogram, the safe-word card (link to /guardian if db.guardian has no safeWord; never display the word), the truth line, save to db.voiceReports, add to a case.
6. Strings in features/media/locales.

Acceptance: typecheck, tests and web build pass; with your Groq key, the team's synthetic voice note produces a transcript, ASKS_MONEY and CLAIMS_AUTHORITY flags, and the safe-word card; with the API off, the typed-transcript path still gives a result.

Finish: update docs/progress/c.md, commit, push, print a short summary.
```

---

## Phase 4 — Samples, measurement, video (13:00–16:00)

```text
You are Laptop C's Claude Code session on RakshaNetra. Branch: feat/c-media. Read docs/SPEC.md, docs/SPEC_C_MEDIA.md §6 and §3.7 and docs/progress/c.md first. Follow the isolation rules in CLAUDE.md.

1. Measurement: write a small dev-only page or script (inside features/media or packages/media, not shipped in navigation) that runs analyzeImage with the model over a folder the human selects (the measurement set outside the repo; use a directory or multiple-file picker) and prints a confusion table per signal and per level. Never copy those images into the repo.
2. Choose final thresholds for AI_MODEL_HIGH, AI_MODEL_MEDIUM and FREQUENCY_ARTIFACTS from the results; record the table and the choices in docs/progress/c.md; update the code.
3. Fill the "How reliable is this?" panel with the measured numbers and the plain statement that this is a small, informal test.
4. Demo samples in apps/web/public/samples/media/ with samples.json (§6): camera photo, AI-generated fictional "officer ID card" image, an edited image, the synthetic voice note, optionally a 10-second clip. Wire the sample chips on /media and /voice. Label all of them Sample data.
5. Tier 3, only if the above is done by 15:00: analyzeVideo with 8 sampled frames, per-frame scores, FRAME_SCORE_SPIKES, limits from §3.7, and a frame strip in Media Lab.

Acceptance: typecheck, tests and web build pass; the reliability panel shows real numbers; sample chips load and analyse each sample.

Finish: update docs/progress/c.md, commit, push, print a short summary.
```

---

## Phase 5 — Browser extension (16:00–19:00)

```text
You are Laptop C's Claude Code session on RakshaNetra. Branch: feat/c-media. Read docs/SPEC.md, docs/SPEC_C_MEDIA.md §7 and docs/progress/c.md first. Follow the isolation rules in CLAUDE.md.

Goal: a Manifest V3 extension in apps/extension that works in Chrome and Edge.

Build:
1. background.ts: context menu items for selected text and links opening ${APP_ORIGIN}/check?text= or ?url=; APP_ORIGIN from import.meta.env.VITE_APP_ORIGIN with http://localhost:5173 as the default.
2. popup: text box with an instant rules-only result from the engine's scoreLive (offline), verdict chip in the app's style, "Full check in the app" button.
3. content.ts on web.whatsapp.com and mail.google.com only: find links, run the engine's local link check (inspectUrl with expand and domainAge false), add a small coloured dot with a tooltip after risky links; MutationObserver plus requestIdleCallback throttling; nothing leaves the browser.
4. Manifest: name and description from BRAND, permissions contextMenus, storage, activeTab, host permissions for the two sites only; icons from the app (copy at build time inside your package; do not edit B's public folder).
5. Make the engine's lexicons and strings load inside the extension through Vite asset handling in apps/extension only.
6. Build with npm run build -w @akshi/extension; load unpacked in Chrome and in Edge; test the three parts; write the steps and results in docs/progress/c.md.

Acceptance: the extension builds and works in both browsers against the local dev server; typecheck and tests pass.

Finish: update docs/progress/c.md, commit, push, print a short summary with the load-unpacked steps.
```

---

## Phase 6 — Freeze your branch (19:00–20:00)

```text
You are Laptop C's Claude Code session on RakshaNetra. Branch: feat/c-media. Read docs/SPEC.md, docs/SPEC_C_MEDIA.md and docs/progress/c.md first. No new features.

1. Run npm run typecheck, npm test, npm run lint, npm run build -w @akshi/web, npm run build -w @akshi/extension. Fix every failure in your paths.
2. Confirm MEDIA_IMPLEMENTATION is 'real', packages/media/test/contract.test.ts passes, and every exported name and signature matches SPEC.md §7.2 exactly.
3. Walk /media and /voice at 360 px and 1280 px, night and day, and in Hindi: no raw keys in headings, loading, offline and error states present, truth lines visible.
4. Confirm git diff bootstrap shows no changes to frozen files, package.json files or package-lock.json.
5. Update docs/progress/c.md fully (what works, how to see it, measured numbers, Deferred, Known issues, Requests) and put the word FROZEN on its first line.
6. Commit and push feat/c-media. Then tell me to message Laptop A: "C is frozen and pushed."

Print a short summary and a list of what Laptop A should check on the merged build for your features (especially the Case File's Media and Voice steps and the payment EDITED_REGION check).
```

---

## Phase 7 — After the merge (20:00–24:00)

Wait for Laptop A's message that the merge is on `main`, then run `git checkout main && git pull`.

```text
You are Laptop C's Claude Code session on RakshaNetra, now on main after the final merge. Read docs/SPEC.md §12.3, docs/SPEC_C_MEDIA.md §8 and all three progress logs. Run git pull --rebase before every push. Edit only Laptop C's paths; report bugs in other paths to me with file and cause.

1. Run the demo story inputs through /check and the Case File: confirm the Media and Voice steps use the real code, and that the edited-amount payment sample now fails EDITED_REGION. Fix issues in your paths with small commits.
2. When A gives the production URL, build the extension with VITE_APP_ORIGIN set to it, zip apps/extension/dist, and test it against production in Chrome and Edge.
3. Record a 15-second screen capture of the extension for the demo video (tell me the steps; I will record it).
4. Commit and push main (no AI attribution).

Print a short summary.
```

---

## Utility prompts

### Resume after an interruption

```text
You are Laptop C's Claude Code session on RakshaNetra. A previous session stopped part-way through a phase. Read docs/SPEC.md, docs/SPEC_C_MEDIA.md and docs/progress/c.md, then run git status and git log -10. Tell me in three lines which phase it was and what is left, then finish that phase following its prompt in docs/PROMPTS_C_MEDIA.md. Same isolation and commit rules as always.
```

### Fix a bug

```text
You are Laptop C's Claude Code session on RakshaNetra. Read CLAUDE.md and docs/progress/c.md. Bug: <page, file used, browser, what you expected, what happened, any console error>. Fix it in Laptop C's paths with a test where practical, run typecheck, tests and the builds, commit and push. If the cause is in another laptop's paths, do not edit them: tell me the file and the cause.
```

### Cut to fit

```text
You are Laptop C's Claude Code session on RakshaNetra. We are behind schedule. Read docs/SPEC.md §11.1 and docs/progress/c.md. List what is left in the current phase, mark Tier 2 and Tier 3 parts as Deferred in the log, finish only what the demo story needs (image signals with the model, voice with transcription), with tests, commit and push, and tell me which phase to start next.
```
