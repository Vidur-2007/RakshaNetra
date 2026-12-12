import { analyze, manipulationTactics } from '@akshi/engine';
import type { AnalysisResult, Lang, TranscribeResponse, VoiceReport } from '@akshi/contracts';
import { evidenceFromBlob } from '../evidence';
import { decodeVoice, VOICE_MAX_SECONDS } from './decode';
import { deriveFlags } from './flags';
import { encodeWav } from './wav';

export interface AnalyzeVoiceOptions {
  signal?: AbortSignal;
  lang?: Lang;
  transcript?: string;
}

async function transcribeViaApi(
  samples: Float32Array,
  sampleRate: number,
  lang: Lang,
  signal?: AbortSignal,
): Promise<string | null> {
  try {
    const wav = encodeWav(samples, sampleRate);
    const res = await fetch(`/api/transcribe?lang=${lang}`, {
      method: 'POST',
      headers: { 'content-type': 'audio/wav' },
      body: wav,
      signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as TranscribeResponse;
    return data.text;
  } catch {
    return null; // offline, or the request failed — SPEC_C_MEDIA.md §4.1 step 4
  }
}

/** SPEC_C_MEDIA.md §4.1: decode, transcribe (or use opts.transcript), analyse, flag, safe word. */
export async function analyzeVoiceReal(file: Blob, opts: AnalyzeVoiceOptions = {}): Promise<VoiceReport> {
  const start = performance.now();
  const evidence = await evidenceFromBlob(file, 'audio');
  const lang: Lang = opts.lang ?? 'en';

  const decoded = await decodeVoice(file);
  // A manual transcript can still be analysed even if the clip itself would not decode.
  const available = decoded !== null || !!opts.transcript;

  let transcript = opts.transcript ?? '';
  let transcriptSource: VoiceReport['transcriptSource'] = opts.transcript ? 'manual' : 'none';

  if (!opts.transcript && decoded) {
    const result = await transcribeViaApi(decoded.samples, decoded.sampleRate, lang, opts.signal);
    if (result !== null) {
      transcript = result;
      transcriptSource = 'groq_whisper';
    }
  }

  let analysis: AnalysisResult | null = null;
  let flags: VoiceReport['flags'] = [];
  let tactics: string[] = [];
  if (transcript) {
    analysis = await analyze({
      kind: 'message',
      text: transcript,
      channel: 'call',
      lang,
      options: { cloudAI: false, expandLinks: false, domainAge: false },
    });
    flags = deriveFlags(
      analysis.signals.map((s) => s.id),
      transcript,
      lang,
    );
    tactics = manipulationTactics(analysis.signals, lang).map((t) => t.tactic);
  }

  const safeWordPrompt = flags.includes('CLAIMS_FAMILY') || flags.includes('ASKS_MONEY');

  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    evidence,
    available,
    durationSec: decoded?.durationSec ?? null,
    transcript,
    transcriptSource,
    transcriptLang: transcript ? lang : null,
    analysis,
    flags,
    tactics,
    safeWordPrompt,
    latencyMs: performance.now() - start,
  };
}

/**
 * `VoiceReport` has no field for "the clip was cut to 90 seconds" (the contract is frozen,
 * SPEC.md §6.2 — logged under Requests, docs/progress/c.md). The UI infers it from `durationSec`
 * landing on the cap, which is a reasonable proxy, not a certainty (a clip exactly 90.000s long
 * would also show it, having not actually been trimmed).
 */
export function wasLikelyTrimmed(durationSec: number | null): boolean {
  return durationSec != null && durationSec >= VOICE_MAX_SECONDS;
}
