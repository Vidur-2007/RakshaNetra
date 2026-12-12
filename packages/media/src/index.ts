/**
 * @akshi/media — public API (docs/SPEC.md §7.2). Names and signatures are frozen; bodies are not.
 * Load exifr, c2pa-web and transformers.js with dynamic import() only.
 */
import type { Lang, MediaReport, MediaSignal, VoiceReport } from '@akshi/contracts';
import { analyzeVoiceReal } from './voice/analyze';
import { decodeVoice } from './voice/decode';
import { computeSpectrogram, type Spectrogram } from './voice/spectrogram';
export type { Spectrogram } from './voice/spectrogram';
import { evidenceFromBlob } from './evidence';
import { aggregateLevel } from './image/aggregate';
import { getC2paSignals } from './image/c2pa';
import { decodeImage, readPixels } from './image/decode';
import { runEla } from './image/ela';
import { readExifSignals } from './image/exif';
import { detectFormat } from './image/format';
import {
  centerCropGray,
  fft2dMagnitudeShifted,
  frequencySignal,
  logMagnitudeImage,
  periodicPeakMetric,
} from './image/frequency';
import { aiImageScore, aiModelSignal } from './image/model';

// Not frozen: a small, UI-facing convenience re-export (SPEC §6.4 keeps apps/web's own
// `@akshi/engine` imports behind `lib/engine.ts`, which does not expose this; routing it through
// our own package instead of touching that B-owned file).
export { tacticText, type Tactic } from '@akshi/engine';

export interface MediaProgress {
  stage: string;
  pct: number;
}
export interface MediaOptions {
  signal?: AbortSignal;
  useModel?: boolean;
  onProgress?: (p: MediaProgress) => void;
}
/** A rectangle in original-image pixels. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

// typed as the union, so code that compares it compiles with either value
export const MEDIA_IMPLEMENTATION = 'real' as 'stub' | 'real';

function report(opts: MediaOptions | undefined, stage: string, pct: number) {
  try {
    opts?.onProgress?.({ stage, pct });
  } catch {
    // a throwing progress callback must never break the analysis
  }
}

async function notChecked(file: Blob, kind: 'image' | 'video'): Promise<MediaReport> {
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    evidence: await evidenceFromBlob(file, kind),
    kind,
    available: false,
    width: null,
    height: null,
    durationSec: null,
    exif: {},
    c2pa: { present: false, valid: null, generator: null, aiDeclared: false },
    aiScore: null,
    aiModel: null,
    frames: [],
    signals: [],
    level: 'not_checked',
    latencyMs: 0,
  };
}

/** EXIF signals plus the derived format and screenshot-likely flag, shared by every image entry point. */
async function exifSignalsOf(file: Blob, dims: { originalWidth: number; originalHeight: number }) {
  const result = await readExifSignals(file, dims);
  const format = detectFormat(file.type);
  const screenshotLikely = result.signals.some((s) => s.id === 'SCREENSHOT_LIKELY');
  return { ...result, format, screenshotLikely };
}

function frequencySignalOf(pixels: Uint8ClampedArray, width: number, height: number): MediaSignal | null {
  const gray = centerCropGray(pixels, width, height);
  if (!gray) return null;
  const magnitude = fft2dMagnitudeShifted(gray, Math.sqrt(gray.length));
  const metric = periodicPeakMetric(magnitude, Math.sqrt(gray.length));
  return frequencySignal(metric);
}

export async function analyzeImage(file: Blob, opts?: MediaOptions): Promise<MediaReport> {
  const start = performance.now();
  const evidence = await evidenceFromBlob(file, 'image');

  const decoded = await decodeImage(file);
  report(opts, 'decode', 10);
  if (!decoded || opts?.signal?.aborted) {
    const base = await notChecked(file, 'image');
    return { ...base, evidence, latencyMs: performance.now() - start };
  }

  const pixels = readPixels(decoded);
  if (!pixels) {
    const base = await notChecked(file, 'image');
    return { ...base, evidence, latencyMs: performance.now() - start };
  }

  const exifResult = await exifSignalsOf(file, decoded);
  report(opts, 'metadata', 30);

  const [c2paResult, elaResult] = await Promise.all([getC2paSignals(file), runEla(decoded, pixels, exifResult.format, exifResult.screenshotLikely)]);
  report(opts, 'c2pa', 55);
  report(opts, 'ela', 75);

  const freqSignal = frequencySignalOf(pixels, decoded.width, decoded.height);
  report(opts, 'frequency', opts?.useModel ? 80 : 90);

  let aiScore: number | null = null;
  let aiModel: string | null = null;
  if (opts?.useModel) {
    const modelResult = await aiImageScore(decoded.canvas, {
      onProgress: (p) => report(opts, p.stage, p.pct),
    });
    aiScore = modelResult.aiScore;
    aiModel = modelResult.aiModel;
  }
  report(opts, 'model', 95);

  const modelSignal = aiModelSignal(aiScore);
  const signals: MediaSignal[] = [
    ...exifResult.signals,
    ...c2paResult.signals,
    ...(elaResult.signal ? [elaResult.signal] : []),
    ...(freqSignal ? [freqSignal] : []),
    ...(modelSignal ? [modelSignal] : []),
  ];
  const level = aggregateLevel(signals, true);
  report(opts, 'done', 100);

  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    evidence,
    kind: 'image',
    available: true,
    width: decoded.width,
    height: decoded.height,
    durationSec: null,
    exif: exifResult.exif,
    c2pa: c2paResult.c2pa,
    aiScore,
    aiModel,
    frames: [],
    signals,
    level,
    latencyMs: performance.now() - start,
  };
}

export function analyzeVideo(file: Blob, _opts?: MediaOptions): Promise<MediaReport> {
  return notChecked(file, 'video');
}

export function analyzeVoice(
  file: Blob,
  opts?: MediaOptions & { lang?: Lang; transcript?: string },
): Promise<VoiceReport> {
  return analyzeVoiceReal(file, opts);
}

/** Metadata and error-level analysis only, no model, under 1.5 s. */
export async function quickImageSignals(
  file: Blob,
  _opts?: { signal?: AbortSignal },
): Promise<MediaSignal[]> {
  const decoded = await decodeImage(file);
  if (!decoded) return [];
  const pixels = readPixels(decoded);
  if (!pixels) return [];
  const exifResult = await exifSignalsOf(file, decoded);
  const elaResult = await runEla(decoded, pixels, exifResult.format, exifResult.screenshotLikely);
  return [...exifResult.signals, ...(elaResult.signal ? [elaResult.signal] : [])];
}

/** Hotspot boxes from error-level analysis; [] when it does not apply. */
export async function elaHotspots(file: Blob, _opts?: { signal?: AbortSignal }): Promise<Box[]> {
  const decoded = await decodeImage(file);
  if (!decoded) return [];
  const pixels = readPixels(decoded);
  if (!pixels) return [];
  const exifResult = await exifSignalsOf(file, decoded);
  const elaResult = await runEla(decoded, pixels, exifResult.format, exifResult.screenshotLikely);
  return elaResult.hotspotBoxes;
}

/**
 * The ELA diff heatmap for the Media Lab's overlay. Not part of the frozen SPEC.md §7.2 contract
 * (there is no heatmap field on `MediaReport`): the page calls this alongside `analyzeImage` to
 * get the pixels to draw.
 */
export async function elaHeatmap(
  file: Blob,
): Promise<{ heatmap: Uint8ClampedArray; width: number; height: number } | null> {
  const decoded = await decodeImage(file);
  if (!decoded) return null;
  const pixels = readPixels(decoded);
  if (!pixels) return null;
  const elaResult = await runEla(decoded, pixels, detectFormat(file.type), false);
  if (!elaResult.heatmap) return null;
  return { heatmap: elaResult.heatmap, width: decoded.width, height: decoded.height };
}

/**
 * The frequency-view spectrum image for the Media Lab's "Experimental" panel. Not part of the
 * frozen SPEC.md §7.2 contract, for the same reason as `elaHeatmap`. null when the image is
 * smaller than the 256x256 analysis crop.
 */
export async function frequencySpectrum(
  file: Blob,
): Promise<{ image: Uint8ClampedArray; size: number } | null> {
  const decoded = await decodeImage(file);
  if (!decoded) return null;
  const pixels = readPixels(decoded);
  if (!pixels) return null;
  const gray = centerCropGray(pixels, decoded.width, decoded.height);
  if (!gray) return null;
  const size = Math.sqrt(gray.length);
  const magnitude = fft2dMagnitudeShifted(gray, size);
  return { image: logMagnitudeImage(magnitude, size), size };
}

/**
 * The raw (un-thresholded) frequency-artifact metric, for the Phase 4 measurement/calibration page
 * only (docs/progress/c.md §6). `analyzeImage`'s own `FREQUENCY_ARTIFACTS` signal already applies
 * `FREQ_ARTIFACT_THRESHOLD` to this same number; this exposes it directly so a threshold can be
 * chosen from real data instead of guessed. Not part of the frozen contract.
 */
export async function frequencyArtifactMetric(file: Blob): Promise<number | null> {
  const decoded = await decodeImage(file);
  if (!decoded) return null;
  const pixels = readPixels(decoded);
  if (!pixels) return null;
  const gray = centerCropGray(pixels, decoded.width, decoded.height);
  if (!gray) return null;
  const size = Math.sqrt(gray.length);
  const magnitude = fft2dMagnitudeShifted(gray, size);
  return periodicPeakMetric(magnitude, size);
}

/**
 * The display-only spectrogram strip for the Voice page (SPEC_C_MEDIA.md §5.2). Not part of the
 * frozen contract, for the same reason as `elaHeatmap`/`frequencySpectrum`. null when the clip
 * cannot be decoded.
 */
export async function voiceSpectrogram(file: Blob): Promise<Spectrogram | null> {
  const decoded = await decodeVoice(file);
  if (!decoded) return null;
  return computeSpectrogram(decoded.samples);
}
