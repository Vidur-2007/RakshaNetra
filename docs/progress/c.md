# Progress log: Laptop C

## Plan (Phases 1-6, SPEC_C_MEDIA.md §9)

- **Phase 1 (hours 1-5): image signals.** `packages/media/src/image/decode.ts` (Blob to ImageBitmap to canvas, 1600px long edge cap), `image/exif.ts` (exifr, the 11 allowed keys, `NO_CAMERA_METADATA`, `METADATA_STRIPPED`, `EDITING_SOFTWARE_TAG`, `METADATA_DATES_MISMATCH`, `SCREENSHOT_LIKELY`), `image/c2pa.ts` (dynamic import of the default c2pa-web entry, `C2PA_PRESENT`/`C2PA_AI_DECLARED`/`C2PA_INVALID`), `image/ela.ts` (re-encode at q0.90, per-pixel diff heatmap, 16x16 block z-score hotspots, boxes in original-image pixels), `image/frequency.ts` (256x256 centre-crop radix-2 FFT, no dependency), `image/aggregate.ts` (signals to `AuthenticityLevel` per §3.6). Ship `quickImageSignals` (metadata + ELA only) and `elaHotspots` for real, under the 1.5s budget. Keep `packages/media/test/contract.test.ts` green throughout.
- **Phase 2 (hours 5-9): on-device model and Media Lab UI.** `image/model.ts`: transformers.js pipeline on `onnx-community/CommunityForensics-DeepfakeDet-ViT-ONNX`, read the raw sigmoid logit directly (see Decisions below), run in a Web Worker, `device: 'webgpu'` with WASM fallback, one-time download consent + progress stored in `localStorage` via the kit's `safeStorage`. Wire `analyzeImage` for real, set `MEDIA_IMPLEMENTATION = 'real'`. Build `/media` and `/media/:id` (§5.1): drop zone, `?h=` handoff, progress stages, authenticity panel, ELA overlay with opacity slider, frequency view (labelled Experimental), Content Credentials card, metadata table, model score bar, save to `db.mediaReports`.
- **Phase 3 (hours 9-13): voice pipeline.** `voice/decode.ts` (decodeAudioData, mono downmix, 16kHz resample via OfflineAudioContext, 90s cap), `voice/wav.ts` (16-bit PCM encoder), `voice/spectrogram.ts` (display data), `voice/flags.ts` (engine signal mapping plus own en/hi/te/bn phrase lists for `ASKS_MONEY`, `CLAIMS_FAMILY`, `NEW_NUMBER_STORY`), `voice/analyze.ts` (transcribe to engine analyze to flags to `VoiceReport`). `api/transcribe.ts` + `api/_lib/c/` (Groq Whisper, rate bucket `transcribe`, 4,000,000-byte cap, `api/_test/c-transcribe.test.ts` with injected fetch). Build `/voice` and `/voice/:id` (§5.2): upload/record/type-fallback, live-listening button (read-only use of kit `ListenSheet`), flags as sentences, spectrogram strip, safe-word card linking to `/guardian`, save to `db.voiceReports`.
- **Phase 4 (hours 13-16): samples and measurement.** Collect ~20 camera photos + ~20 AI images outside the repo; run the full image pipeline on all 40; build the confusion table per signal and for the aggregate level; use it to set the `FREQUENCY_ARTIFACTS` threshold (§3.4) and confirm or revise the `fp16` vs `q8` model dtype decision above. Write the numbers into this log and into the "How reliable is this?" panel copy. Commit demo samples + `samples.json` to `apps/web/public/samples/media/`. Tier 3 video frame sampling (`video/frames.ts`, `analyzeVideo`, `FRAME_SCORE_SPIKES`) if time allows.
- **Phase 5 (hours 16-19): browser extension.** `apps/extension`: `background.ts` context menu (text/link to `/check`), `popup` using `engine.scoreLive` offline, `content.ts` as its own IIFE entry (per A's note: a content script can't use `import`) on `web.whatsapp.com` and `mail.google.com` only, risky-link dots throttled with `MutationObserver` + `requestIdleCallback`. Manual test in Chrome and Edge, record steps and screenshots here.
- **Phase 6 (hours 19-20): freeze.** Clean up, `npm run typecheck && npm test && npm run build -w @akshi/web`, finish this log (Done/Deferred/Known issues/Decisions/Requests), commit, push, write "FROZEN" at the top per SPEC §9.3.
- **Phase 7 (hours 20-24): after the merge.** Verify the Case File shows real Media/Voice steps with A's wiring; fix bugs in owned paths on `main`; package the extension zip with the production origin.

Cross-laptop notes already queued from A's log (`docs/progress/a.md` on `feat/a-agents`): tell A the `localStorage` key for the on-device model switch once it exists; `elaHotspots` boxes must be in original-image pixels for A's payment checker to test overlap (sample is `apps/web/public/samples/payments/edited-amount.png`, changed region x 82-482, y 278-402); `/media/:id` and `/voice/:id` are linked from every case already by A's side.

## Done

### Phase 0: setup and verification (12 Dec 2026)

- Cloned, `npm ci` (851 packages). Branch `feat/c-media` created from the `bootstrap` tag (commit `2685653`).
- Read `SPEC.md`, `SPEC_C_MEDIA.md`, `REUSE_MAP.md`, this log; skimmed `SPEC_A_AGENTS.md` §3 (Toolbox, graph, reconciliation) and `SPEC_B_EXPERIENCE.md` §3 (unified intake routing to `/media?h=` and `/voice?h=`).
- Verified on this branch:
  - `npm run typecheck` — clean, all four workspaces (`web`, `extension`, `eval`, root).
  - `npm test` — 913 tests, 101 files, all passed.
  - `npm run build -w @akshi/web` — succeeds. PWA precache 175 entries. Largest chunks (`engine`, `model`, `campaign-samples`) are already present from the kit and are not loaded on the landing page's first chunk.
  - `npm run build -w @akshi/extension` — succeeds (`background.js`, `content.js`, `popup.js`, `manifest.json` emitted to `apps/extension/dist`).
  - Nothing failed in a frozen file; no Requests needed from this step.
- Confirmed the `packages/media` stub (`src/index.ts`, `src/evidence.ts`) against `SPEC.md` §7.2: `MediaProgress`, `MediaOptions`, `Box`, `MEDIA_IMPLEMENTATION`, `analyzeImage`, `analyzeVideo`, `analyzeVoice`, `quickImageSignals`, `elaHotspots` all match the frozen signatures exactly. `packages/media/test/contract.test.ts` passes against the stub (part of the 913).
- Confirmed `packages/contracts/src/snow.ts` exports `MediaSignalSchema`, `MediaReportSchema`, `VoiceReportSchema`, `MEDIA_SIGNAL_IDS`, `VOICE_FLAG_IDS` matching §7.2. Spot-checked `media-ai-portrait.json` and `voice-authority-demand.json` fixtures by eye against the schemas — both already pass the bootstrap's own fixture-parsing test.
- Confirmed `exifr@7.1.3`, `@contentauth/c2pa-web@0.17.3`, `@huggingface/transformers@4.3.2` are installed in `node_modules` and pinned in `packages/media/package.json`, matching `SPEC.md` §4's bootstrap dependency list.
- `apps/web/src/features/media/` stub confirmed: `index.ts` registers `/media`, `/media/:id`, `/voice`, `/voice/:id` behind a lazy `Placeholder`; `locales/{en,hi,te,bn}.json` are empty objects (own namespace `media`, to be filled as pages are built).

## In progress

- Phase 1 not yet started: image decode, metadata (`exifr`), Content Credentials (`c2pa-web`), ELA, frequency view, aggregation.

## Deferred

(none yet)

## Known issues

(none found this phase)

## Decisions

- **`@contentauth/c2pa-web` (0.17.3, current, replaces deprecated `c2pa`/`c2pa-js`)**: read path is `createC2pa()` → `Reader.fromBlob(c2pa, blob.type, blob)` → `reader.manifestStore()` → `reader.free()`. Load the wasm via the **default entry** (`@contentauth/c2pa-web`, separate `c2pa_bg.wasm`, streaming-compileable), not the `/inline` entry (base64-embeds wasm in the JS bundle, explicitly documented as adding significant bundle size) — matches SPEC §3.2's "prefer the variant that fetches the Wasm file over the inline base64 one". Validation is exposed as a `validation_status` array that reports **only failure codes**: `C2PA_INVALID` is "array non-empty", not a boolean flag. The read-side field for `C2PA_AI_DECLARED` (`digitalSourceType` of `trainedAlgorithmicMedia` / `compositeWithTrainedAlgorithmicMedia`) is documented only on the write side (`Builder.setIntent`); the versioned API reference 404'd. Will confirm the exact path in the live `manifestStore` object by logging it against a real C2PA-signed sample in Phase 1, per the general C2PA spec convention (an assertion on `manifest.actions[]`).
- **`onnx-community/CommunityForensics-DeepfakeDet-ViT-ONNX`**: this is a **single-logit sigmoid model** (`config.json` has `num_classes: 1`, no `id2label` map) — not a standard 2-label softmax classifier. `fakeProb = sigmoid(logit)`, `realProb = 1 - fakeProb`. Transformers.js's default `image-classification` pipeline label/score post-processing is built for softmax multi-label output and is unlikely to give a correctly-named label out of the box; `image/model.ts` will read the raw output and compute `aiScore` itself rather than trust a pipeline label string. Confirm this against a real run before relying on it.
- **dtype**: published ONNX files are `model.onnx` 144 MB (fp32), `model_fp16.onnx` 72.1 MB, `model_quantized.onnx`/`model_int8.onnx`/`model_uint8.onnx` 37 MB (transformers.js `dtype: 'q8'` maps here), `model_q4.onnx`/`model_bnb4.onnx` 24.4 MB, `model_q4f16.onnx` 21.2 MB. The base model card explicitly warns dynamic quantization without calibration "can diverge from FP32 by up to 10–70 percentage points, especially on out-of-distribution generators" and recommends fp32 for consistency. Plan: default to **`fp16` (72.1 MB)** as the one-time download, matching SPEC §3.5's "about N MB, stays on this device" prompt; benchmark `q8` (37 MB) against our 40-image measurement set in Phase 4 and only ship it as default if scores stay close to fp16 on that set, per SPEC §3.5's own instruction ("choose the smallest dtype that keeps scores close to full precision on your samples"). No official guidance exists on `device: 'webgpu'` vs WASM for this model size — will benchmark both in Phase 2 and pick empirically.
- Reported accuracy numbers on a community "OpenSight" mirror page (~97.2%, F1 0.968, AUC-ROC 0.992) are flagged by their own author as unverified; not using them in any UI copy.

## Requests

(none yet)
