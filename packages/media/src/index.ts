// STUB — owned by Laptop C, replaced on feat/c-media
/**
 * @akshi/media — public API (docs/SPEC.md §7.2). Names and signatures are frozen; bodies are not.
 * Load exifr, c2pa-web and transformers.js with dynamic import() only.
 */
import type { Lang, MediaReport, MediaSignal, VoiceReport } from '@akshi/contracts';
import { evidenceFromBlob } from './evidence';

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
export const MEDIA_IMPLEMENTATION = 'stub' as 'stub' | 'real';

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

export function analyzeImage(file: Blob, _opts?: MediaOptions): Promise<MediaReport> {
  return notChecked(file, 'image');
}

export function analyzeVideo(file: Blob, _opts?: MediaOptions): Promise<MediaReport> {
  return notChecked(file, 'video');
}

export async function analyzeVoice(
  file: Blob,
  _opts?: MediaOptions & { lang?: Lang; transcript?: string },
): Promise<VoiceReport> {
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    evidence: await evidenceFromBlob(file, 'audio'),
    available: false,
    durationSec: null,
    transcript: '',
    transcriptSource: 'none',
    transcriptLang: null,
    analysis: null,
    flags: [],
    tactics: [],
    safeWordPrompt: false,
    latencyMs: 0,
  };
}

/** Metadata and error-level analysis only, no model, under 1.5 s. */
export function quickImageSignals(
  _file: Blob,
  _opts?: { signal?: AbortSignal },
): Promise<MediaSignal[]> {
  return Promise.resolve([]);
}

/** Hotspot boxes from error-level analysis; [] when it does not apply. */
export function elaHotspots(_file: Blob, _opts?: { signal?: AbortSignal }): Promise<Box[]> {
  return Promise.resolve([]);
}
