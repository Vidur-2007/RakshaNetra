import type { MediaSignal } from '@akshi/contracts';
import type { MediaProgress } from '../index';

// SPEC_C_MEDIA.md §3.5. Loaded by dynamic import() only, after the user agrees to the download.
export const MODEL_ID = 'onnx-community/CommunityForensics-DeepfakeDet-ViT-ONNX';
export const AI_MODEL_HIGH_THRESHOLD = 0.85;
export const AI_MODEL_MEDIUM_THRESHOLD = 0.6;

/**
 * This model's `config.json` has `num_classes: 1` and no `id2label`: one sigmoid logit, not a
 * softmax-labelled classifier. Transformers.js's high-level `pipeline('image-classification', ...)`
 * applies `softmax` to the raw logits before scoring (see its source in
 * `@huggingface/transformers/src/pipelines/image-classification.js`); softmax of a single value is
 * always 1, which would make every image score "100% AI" regardless of content. So this reads the
 * model and processor directly and applies sigmoid itself (docs/progress/c.md, Decisions).
 */
type Dtype = 'fp32' | 'fp16' | 'q8' | 'q4';

export interface ModelLoadOptions {
  onProgress?: (p: MediaProgress) => void;
  dtype?: Dtype;
}

export interface AiScoreResult {
  aiScore: number | null;
  aiModel: string | null;
}

interface LoadedModel {
  model: { (input: unknown): Promise<{ logits: { data: ArrayLike<number> } }> };
  processor: { (input: unknown): Promise<{ pixel_values: unknown }> };
}

let loaded: Promise<LoadedModel> | null = null;
let loadedDtype: Dtype | null = null;

/**
 * `'gpu' in navigator` is true in Chromium even with no real adapter (headless, software-only,
 * some sandboxes, some remote desktops) — confirmed while testing this: it picked 'webgpu', the
 * adapter request failed ("No available adapters"), and the whole model load threw, silently
 * giving `aiScore: null` on every image. Probing `requestAdapter()` catches that case before
 * committing to a device; `loadModel` below also retries once on 'wasm' if 'webgpu' still fails
 * for some other reason, since this is a core result (AI score), not something to fail silently on
 * if a fallback can still get it.
 */
async function pickDevice(): Promise<'webgpu' | 'wasm'> {
  if (typeof navigator === 'undefined' || !('gpu' in navigator)) return 'wasm';
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    const adapter = await gpu?.requestAdapter();
    return adapter ? 'webgpu' : 'wasm';
  } catch {
    return 'wasm';
  }
}

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

/**
 * The model's own published `preprocessor_config.json` sets `size: {440, 440}` and `crop_size:
 * 384` (a timm `crop_pct`-style recipe: resize the shorter edge to `crop_size / crop_pct` ≈ 440,
 * then centre-crop to `crop_size`) but has no `do_center_crop`, so transformers.js's generic
 * `ViTImageProcessor` (which only centre-crops when that flag is explicitly true) squash-resizes
 * straight to 440x440 and stops. Confirmed by actually running it two ways: left uncorrected, ONNX
 * throws `BroadcastIterator` errors from a 27x27 (plus the CLS token, 730) patch grid meeting
 * position embeddings sized for the model's real 384x384 input (24x24, 577); corrected by
 * squash-resizing straight to 384x384 (no crop), it runs but gives implausible scores on two real
 * test photos (see docs/progress/c.md, Decisions) — ViT position embeddings expect a proper,
 * undistorted crop, not a squashed one. This reproduces the resize-then-centre-crop the config
 * actually intends, rather than trusting its `do_center_crop`-less surface (an upstream config
 * bug, not ours to fix).
 */
function fixProcessorSizing(processor: unknown): void {
  const ip = (processor as { image_processor?: Record<string, unknown> }).image_processor;
  if (!ip) return;
  ip.do_resize = true;
  ip.size = { shortest_edge: 440 };
  ip.do_center_crop = true;
  ip.crop_size = 384;
}

async function loadModelOn(
  dtype: Dtype,
  device: 'webgpu' | 'wasm',
  progress_callback: (info: { status: string; progress?: number }) => void,
): Promise<LoadedModel> {
  const { AutoModelForImageClassification, AutoProcessor } = await import('@huggingface/transformers');
  const [model, processor] = await Promise.all([
    AutoModelForImageClassification.from_pretrained(MODEL_ID, { dtype, device, progress_callback }),
    AutoProcessor.from_pretrained(MODEL_ID, { progress_callback }),
  ]);
  fixProcessorSizing(processor);
  return { model, processor } as LoadedModel;
}

/** Loads (and caches) the model and its processor. Re-loads only if a different dtype is asked for. */
async function loadModel(opts: ModelLoadOptions): Promise<LoadedModel> {
  const dtype = opts.dtype ?? 'q8';
  if (loaded && loadedDtype === dtype) return loaded;

  loadedDtype = dtype;
  loaded = (async () => {
    const device = await pickDevice();
    const progress_callback = (info: { status: string; progress?: number }) => {
      if (info.status === 'progress_total' && typeof info.progress === 'number') {
        opts.onProgress?.({ stage: 'model', pct: Math.round(info.progress) });
      }
    };
    try {
      return await loadModelOn(dtype, device, progress_callback);
    } catch (err) {
      if (device === 'wasm') throw err;
      return await loadModelOn(dtype, 'wasm', progress_callback);
    }
  })();
  return loaded;
}

/**
 * Probability (0-1) that `canvas` shows AI-generated or AI-edited content, from the on-device
 * model. null on any failure (model unavailable, offline, decode error) — never throws.
 */
export async function aiImageScore(
  canvas: OffscreenCanvas,
  opts: ModelLoadOptions = {},
): Promise<AiScoreResult> {
  try {
    const { model, processor } = await loadModel(opts);
    const { RawImage } = await import('@huggingface/transformers');
    const image = RawImage.fromCanvas(canvas);
    const { pixel_values } = await processor(image);
    const output = await model({ pixel_values });
    const logit = output.logits.data[0];
    if (typeof logit !== 'number' || !Number.isFinite(logit)) return { aiScore: null, aiModel: null };
    return { aiScore: sigmoid(logit), aiModel: MODEL_ID };
  } catch {
    return { aiScore: null, aiModel: null };
  }
}

/** SPEC_C_MEDIA.md §3.5 thresholds, provisional until Phase 4 tunes them. Pure. */
export function aiModelSignal(aiScore: number | null): MediaSignal | null {
  if (aiScore == null) return null;
  if (aiScore >= AI_MODEL_HIGH_THRESHOLD) {
    return {
      id: 'AI_MODEL_HIGH',
      level: 'warning',
      score: aiScore,
      note: 'The on-device model rates this image as very likely made or edited with AI.',
    };
  }
  if (aiScore >= AI_MODEL_MEDIUM_THRESHOLD) {
    return {
      id: 'AI_MODEL_MEDIUM',
      level: 'notice',
      score: aiScore,
      note: 'The on-device model finds some signs this image may be made or edited with AI.',
    };
  }
  return null;
}
