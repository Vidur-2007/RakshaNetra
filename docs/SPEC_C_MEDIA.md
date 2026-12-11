# Laptop C spec: Media Lab, voice and call shield, browser extension

Read `SPEC.md` first. This file adds what Laptop C builds and how.

## 1. Role

Laptop C owns the fake-media and voice part of the problem statement:

1. `@akshi/media`: image signals (metadata, Content Credentials, error-level analysis, frequency view, on-device AI-image model), video frame sampling, and the voice pipeline (decode, resample, transcribe, flags);
2. `/api/transcribe` (Groq Whisper);
3. the Media Lab (`/media`, `/media/:id`) and Voice (`/voice`, `/voice/:id`) pages;
4. sample media and an honest reliability measurement;
5. the Chrome and Edge extension (Tier 2).

Owned paths: SPEC.md §6.1. Branch: `feat/c-media`, created from the `bootstrap` tag.

The bootstrap gives you a stub `@akshi/media` with the frozen API (SPEC.md §7.2) and a contract test. Replace the bodies; never change an exported name or signature; keep `packages/media/test/contract.test.ts` passing; set `MEDIA_IMPLEMENTATION = 'real'` once `analyzeImage` and `analyzeVoice` work. Laptop A's Case File calls these functions; at the final merge it starts using your real code without any change on its side.

## 2. Package layout (`packages/media/src/`)

```
index.ts                 public API only (frozen signatures)
evidence.ts              Evidence from a Blob (sha256Hex from @akshi/contracts, kind, label, size, mime)
image/decode.ts          Blob → ImageBitmap → canvas, max 1600 px long edge
image/exif.ts            exifr wrapper, selected keys, signals
image/c2pa.ts            @contentauth/c2pa-web wrapper (dynamic import), signals
image/ela.ts             error-level analysis: heatmap + hotspot metric
image/frequency.ts       radix-2 FFT, log-magnitude spectrum, artifact metric
image/model.ts           transformers.js classifier (dynamic import), progress, cache
image/aggregate.ts       signals → AuthenticityLevel
video/frames.ts          frame sampling with HTMLVideoElement + canvas (Tier 3)
voice/decode.ts          decodeAudioData, mono downmix, 16 kHz resample (OfflineAudioContext)
voice/wav.ts             16-bit PCM WAV encoder
voice/spectrogram.ts     display-only spectrogram data
voice/flags.ts           voice-request flags (own phrase lists + engine signal mapping)
voice/analyze.ts         transcribe → engine analyze → flags → VoiceReport
```

Browser APIs live only in the files that need them. Pure maths (ELA metric on arrays, FFT, WAV encoding, flags, aggregation) is separated so it can be unit-tested in Vitest.

## 3. Image signals

Every signal carries a plain English `note` (UI strings come from `features/media/locales`, keyed `signals.<ID>`). Never call anything fake or real.

### 3.1 Metadata (`exifr`)

Read only these keys: Make, Model, LensModel, Software, DateTimeOriginal, CreateDate, ModifyDate, ImageWidth, ImageHeight, Orientation, ColorSpace, and whether GPS data exists (a boolean only: never read, store or show coordinates).

- `NO_CAMERA_METADATA` (info): no Make or Model on a JPEG. Common for images shared through messaging apps, so it is never stronger than info on its own.
- `METADATA_STRIPPED` (info): no EXIF at all.
- `EDITING_SOFTWARE_TAG` (notice): Software names an editor or generator (Photoshop, GIMP, Canva, Snapseed, PicsArt, Stable Diffusion, Midjourney, DALL·E, Firefly and similar; keep a list).
- `METADATA_DATES_MISMATCH` (notice): ModifyDate more than 60 seconds after DateTimeOriginal.
- `SCREENSHOT_LIKELY` (info): PNG, or dimensions matching common phone screens with no camera tags. Lowers trust in ELA (§3.3).

### 3.2 Content Credentials (`@contentauth/c2pa-web`)

Check the library's current documentation (the API changed in 2025; use the new `c2pa-web` package, not the deprecated legacy one). Load it with dynamic `import()` only when an image is analysed; prefer the variant that fetches the Wasm file over the inline base64 one if it is smaller to ship.

- `C2PA_PRESENT` (info): a manifest exists; record the claim generator.
- `C2PA_AI_DECLARED` (warning): an assertion declares AI generation (`digitalSourceType` of `trainedAlgorithmicMedia` or `compositeWithTrainedAlgorithmicMedia`).
- `C2PA_INVALID` (warning): a manifest exists but fails validation.

### 3.3 Error-level analysis

1. Draw the image (max 1600 px long edge) to a canvas; re-encode as JPEG at quality 0.90 with `canvas.toBlob`; decode again.
2. Per pixel: absolute difference of RGB, scaled ×15, clamped to 255 → heatmap `ImageData` (for the UI overlay).
3. Metric: mean difference per 16×16 block; z-score each block against the image's block distribution; hotspot = block with z > 3. `ELA_HOTSPOTS` (notice) when hotspots cover at least 0.5% of the area and at least four are adjacent; return the hotspot bounding boxes in original-image coordinates so A's payment check can test overlap with the amount.
4. Skip the signal (keep the heatmap) when `SCREENSHOT_LIKELY` is set or the image was not a JPEG, and say why: ELA is unreliable on screenshots and heavily recompressed files.

`quickImageSignals` = metadata + ELA only, under 1.5 seconds for a 1600 px image on a mid-range laptop. `elaHotspots(file)` returns the hotspot boxes in original-image pixels ([] when ELA does not apply); A's payment check uses it to test overlap with the amount.

### 3.4 Frequency view

Grayscale, centre crop to 256×256, 2D FFT (write a small radix-2 FFT; no dependency), log-magnitude spectrum image for the UI. Metric: energy in narrow periodic peaks away from the centre (typical of upsampling grids). `FREQUENCY_ARTIFACTS` (notice) only above a threshold you set from the sample set (§6). Label this view "Experimental" in the UI.

### 3.5 On-device AI-image model (`@huggingface/transformers`)

- Model: `onnx-community/CommunityForensics-DeepfakeDet-ViT-ONNX` via `pipeline('image-classification', ...)`. Read its `config.json` for the label names and use the probability of the AI/fake label as `aiScore`. Choose the smallest dtype that keeps scores close to full precision on your samples (try `q8` or `fp16`), and `device: 'webgpu'` when `navigator.gpu` exists, else WASM.
- Download only after the user agrees: a one-time "Download the on-device model (about N MB, stays on this device)" switch in Media Lab; remember the choice in `localStorage` (wrapped in try/catch, kit `safeStorage`). Show download progress. The browser caches the files for next time.
- Run in a Web Worker if practical so the page stays responsive.
- Thresholds: `AI_MODEL_HIGH` (warning) at `aiScore ≥ 0.85`, `AI_MODEL_MEDIUM` (notice) at `≥ 0.60`, tuned on your sample set and logged. If loading fails, `aiScore = null` and the report still completes.

### 3.6 Aggregation (`image/aggregate.ts`)

- `strong_concerns`: `C2PA_AI_DECLARED`, or `AI_MODEL_HIGH` together with at least one other notice-or-higher signal.
- `some_concerns`: any notice or warning.
- `no_concerns_found`: only info signals or none.
- `not_checked`: the file could not be decoded.

UI wording per level: "Strong concerns", "Some concerns", "No concerns found". Always add: "These are signals, not proof. A clean result does not mean an image is genuine."

### 3.7 Video (Tier 3)

`analyzeVideo`: load into a hidden `<video>`, sample 8 evenly spaced frames (seek, draw to canvas), run metadata-free image signals and the model per frame when enabled, fill `frames`, and add `FRAME_SCORE_SPIKES` (notice) when the score jumps by more than 0.4 between neighbouring frames. Max 60 seconds and 50 MB; otherwise `available: false` with a reason.

## 4. Voice and call shield

### 4.1 Pipeline (`analyzeVoice`)

1. Decode with `AudioContext.decodeAudioData` (Chrome and Edge decode WhatsApp-style Ogg Opus, MP3, M4A, WAV, WebM).
2. Mono downmix and resample to 16 kHz with `OfflineAudioContext`. Keep the first 90 seconds; tell the user if the clip was trimmed.
3. Encode as 16-bit WAV (about 2.9 MB for 90 seconds, under the 4.5 MB request limit).
4. If `opts.transcript` is given, skip transcription (`transcriptSource: 'manual'`). Otherwise `POST /api/transcribe?lang=<lang>` with the WAV body. On failure or offline: `transcriptSource: 'none'`, `available` stays true, and the UI asks the user to type what was said.
5. Run the engine's `analyze` on the transcript (`kind: 'message'`, `channel: 'call'`, the user's language, `cloudAI: false`).
6. Flags (`voice/flags.ts`): map engine signals (`ASKS_OTP` or `ASKS_PIN` → `ASKS_OTP_OR_PIN`, `AUTHORITY_CLAIM` → `CLAIMS_AUTHORITY`, `URGENCY` → `URGENT`, `SECRECY` → `SECRECY`, `ASKS_REMOTE_APP` → `REMOTE_APP`) and add your own phrase lists in en, hi (Devanagari and romanised), te and bn for `ASKS_MONEY` ("send money", "transfer", "पैसे भेजो", "paise bhej do"...), `CLAIMS_FAMILY` ("it's me, your son", "mummy", "papa", "beta", "accident", "hospital"...) and `NEW_NUMBER_STORY` ("this is my new number", "phone kho gaya"...). Use the engine's normalised text so disguised spellings still match.
7. `tactics` from the engine's `manipulationTactics`. `safeWordPrompt` when `CLAIMS_FAMILY` or `ASKS_MONEY` is set.

### 4.2 `POST /api/transcribe` (`api/transcribe.ts`, helpers in `api/_lib/c/`)

- Rate bucket `transcribe`. Reject bodies over 4,000,000 bytes (413) and content types outside `audio/wav`, `audio/webm`, `audio/ogg`, `audio/mpeg`, `audio/mp4` (400).
- Forward to Groq's OpenAI-compatible transcription endpoint (`https://api.groq.com/openai/v1/audio/transcriptions`) as multipart form data with `model = GROQ_STT_MODEL` (default `whisper-large-v3-turbo`), `language` when given, `response_format: 'verbose_json'` for duration if supported (check Groq's current docs). 20-second timeout. No key → 503 `upstream_unavailable`.
- Return `TranscribeResponse`. Never log the text or the audio; log route, status, bytes and timings.
- Tests in `api/_test/c-transcribe.test.ts` with an injected fetch: size limit, type limit, missing key, upstream 429 → 503, timeout → 504.

### 4.3 Live listening

The kit already has live call listening (`components/scan/ListenSheet.tsx` with the engine's `createLiveListener`, Web Speech API). Offer it on `/voice` as "Listen to a call on speaker" and use it read-only.

## 5. Pages (`features/media`)

### 5.1 Media Lab (`/media`, `/media/:id`)

- Input: drop zone, file picker, `?h=` handoff, sample chips (§6). Images up to 20 MB; videos as in §3.7.
- Progress: real stages (Reading file, Metadata, Content Credentials, Error levels, Frequency, Model), each ticking off as it finishes.
- Result:
  1. Authenticity panel: level, one-sentence explanation, "signals, not proof" line.
  2. Signals list with level icons and plain explanations, each expandable.
  3. Image viewer with an ELA heatmap overlay and an opacity slider; frequency spectrum image (Experimental); hotspot boxes drawn on the image.
  4. Content Credentials card: present or not, generator, AI declared, valid.
  5. Metadata table (selected keys only, "Location data present: yes/no" without coordinates).
  6. Model card: score as a bar with the thresholds marked, model id, "runs on this device".
  7. "How reliable is this?" panel with your measured numbers (§6).
  8. Actions: "Add to a case" (handoff to `/case/new`), save (`db.mediaReports`), share card.
- `/media/:id` reloads a saved report (the image itself is shown only if still in `db.evidenceBlobs`, which you may write to with `caseId: null`).

### 5.2 Voice (`/voice`, `/voice/:id`)

- Input: upload, record (MediaRecorder, max 90 s, visible timer), `?h=` handoff, "Type what was said" fallback, sample voice note (§6), and the live-listening button.
- Result: verdict from the engine analysis (reuse kit analysis components read-only), the flags as clear sentences ("Asks you to send money", "Says he is from the police"), tactics, the transcript with highlighted phrases (kit `HighlightedText`), a spectrogram strip (display only, captioned "Sound picture of the recording; it cannot tell whether a voice is cloned"), and, when `safeWordPrompt`, a safe-word card: "Before you do anything, ask: what is our family word?" If `db.guardian` has no `safeWord`, link to `/guardian` to set one (B's page; it shows a placeholder on your branch).
- Truth line on every voice result: "This checks what the voice asks for. It cannot prove whether a voice is real or cloned."
- Save to `db.voiceReports`; "Add to a case" via handoff.

## 6. Samples and measurement

- Collect (human at C, before or during Phase 1): about 20 photos taken by the team on their own phones (no faces of other people, no documents), and about 20 AI-generated images made by the team with free tools (no real people, no public figures, no real logos). Keep this measurement set **outside the repo** (it may contain personal photos).
- Run the full image analysis on all 40, record a small confusion table per signal and for the level, and choose the thresholds in §3.4 and §3.5 from it. Write the numbers in `docs/progress/c.md` and show them in the "How reliable is this?" panel: "On 40 images we collected (20 camera photos, 20 AI-generated), the model flagged X of 20 AI images and Y of 20 camera photos." Say plainly that this is a small, informal test.
- Commit a few demo samples to `apps/web/public/samples/media/` with `samples.json` (label, what it shows, Sample data): one camera photo of an object, one AI-generated "officer ID card" style image of a fictional person (generated, not a real ID design), one edited image, one synthetic voice note (a team member reading a synthetic Hindi or English scam script, about 20 seconds), and optionally a 10-second clip for video.

## 7. Browser extension (`apps/extension`, Tier 2)

Manifest V3, works in Chrome and Edge (load unpacked from `apps/extension/dist`).

- `background.ts`: context menu items "Check this text with {name}" (selection) and "Check this link with {name}" (link). They open `${APP_ORIGIN}/check?text=...` or `?url=...` in a new tab. `APP_ORIGIN` comes from `import.meta.env.VITE_APP_ORIGIN`, defaulting to `http://localhost:5173`; A sets the production URL at the final build.
- `popup`: a text box that gives an instant rules-only result with the engine's `scoreLive` (offline, no network), plus "Full check in the app".
- `content.ts` on `web.whatsapp.com` and `mail.google.com` only: finds links in the page, runs the engine's local link check (`inspectUrl(url, { expand: false, domainAge: false })`), and adds a small coloured dot after risky links with a tooltip. No page content leaves the browser. Throttle with `MutationObserver` + `requestIdleCallback`.
- Permissions: `contextMenus`, `storage`, `activeTab`, and host permissions only for the two sites above. Name and description from `BRAND`.
- Build with `npm run build -w @akshi/extension`. If the engine's lexicon loading needs `fetch` of bundled JSON in the extension, make it work through Vite's asset handling inside your package only.
- Test manually in Chrome and Edge; write the steps and screenshots into `docs/progress/c.md`.

## 8. After the merge (hours 20–24)

- With A, check that the Case File shows real Media and Voice steps for the demo inputs.
- Fix bugs in your paths on `main`.
- Package the extension zip with the production origin; record a 15-second clip of it for the video.

## 9. Phase plan (details in PROMPTS_C_MEDIA.md)

| Phase | Hours | Content |
| --- | --- | --- |
| 0 | 0–1 | Accounts, keys, clone, `npm ci`, start collecting the sample set; after the bootstrap tag, branch and verify |
| 1 | 1–5 | Image signals: decode, metadata, Content Credentials, ELA, frequency, aggregation, `quickImageSignals` (§2, §3.1–3.4, §3.6) |
| 2 | 5–9 | On-device model, `analyzeImage`, Media Lab UI (§3.5, §5.1) |
| 3 | 9–13 | Voice pipeline, `/api/transcribe`, Voice page (§4, §5.2) |
| 4 | 13–16 | Samples, measurement, reliability panel, video frames (§6, §3.7) |
| 5 | 16–19 | Browser extension (§7) |
| 6 | 19–20 | Freeze: clean up, tests, log, push |
| 7 | 20–24 | Integration support, extension package (§8) |
