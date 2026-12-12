// Browser-only: AudioContext/OfflineAudioContext have no jsdom implementation, so this file cannot
// be unit-tested directly. Fails closed (null) in that environment, the same path a genuinely
// undecodable clip takes (SPEC_C_MEDIA.md §4.1).
export const VOICE_SAMPLE_RATE = 16000;
export const VOICE_MAX_SECONDS = 90;

export interface DecodedVoice {
  /** Mono PCM at VOICE_SAMPLE_RATE, in [-1, 1]. */
  samples: Float32Array;
  sampleRate: number;
  /** <= VOICE_MAX_SECONDS */
  durationSec: number;
  /** true when the original clip was longer than VOICE_MAX_SECONDS and was cut down. */
  trimmed: boolean;
}

function getAudioContextCtor(): typeof AudioContext | undefined {
  const g = globalThis as typeof globalThis & { webkitAudioContext?: typeof AudioContext };
  return g.AudioContext ?? g.webkitAudioContext;
}

/** Decodes any format the browser supports, downmixes to mono and resamples to 16 kHz. */
export async function decodeVoice(file: Blob): Promise<DecodedVoice | null> {
  const Ctor = getAudioContextCtor();
  if (!Ctor || typeof OfflineAudioContext === 'undefined') return null;

  let ctx: AudioContext | undefined;
  try {
    const arrayBuffer = await file.arrayBuffer();
    ctx = new Ctor();
    const decoded = await ctx.decodeAudioData(arrayBuffer);

    const trimmed = decoded.duration > VOICE_MAX_SECONDS;
    const durationSec = Math.min(decoded.duration, VOICE_MAX_SECONDS);
    const length = Math.max(1, Math.ceil(durationSec * VOICE_SAMPLE_RATE));

    const offline = new OfflineAudioContext(1, length, VOICE_SAMPLE_RATE);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start(0, 0, durationSec);
    const rendered = await offline.startRendering();

    return { samples: rendered.getChannelData(0), sampleRate: VOICE_SAMPLE_RATE, durationSec, trimmed };
  } catch {
    return null;
  } finally {
    void ctx?.close?.();
  }
}
