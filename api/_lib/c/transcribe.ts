/**
 * Groq Whisper transcription (SPEC_C_MEDIA.md §4.2). Groq's transcription endpoint is OpenAI's
 * `audio/transcriptions` shape: multipart `file`, `model`, optional `language` (ISO-639-1),
 * `response_format` (we always ask for `verbose_json` for duration). Max 25 MB upstream, well
 * above our own 4,000,000-byte limit, so that is never the binding constraint.
 */
export const TRANSCRIBE_MAX_BYTES = 4_000_000;
export const TRANSCRIBE_ALLOWED_TYPES = [
  'audio/wav',
  'audio/webm',
  'audio/ogg',
  'audio/mpeg',
  'audio/mp4',
] as const;
export type TranscribeContentType = (typeof TRANSCRIBE_ALLOWED_TYPES)[number];
export const TRANSCRIBE_TIMEOUT_MS = 20_000;
const GROQ_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';

export interface TranscribeResult {
  text: string;
  lang: string | null;
  durationSec: number | null;
  provider: 'groq';
}

export class TranscribeUpstreamError extends Error {}
export class TranscribeTimeoutError extends Error {}

const EXTENSION_BY_TYPE: Record<TranscribeContentType, string> = {
  'audio/wav': 'wav',
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'mp4',
};

export interface TranscribeOptions {
  language?: string | null;
  apiKey?: string;
  model?: string;
  fetchImpl?: typeof fetch;
}

/** Never logs `body` or the returned text — only the caller's route logs status/bytes/timing. */
export async function transcribeWithGroq(
  body: ArrayBuffer,
  contentType: TranscribeContentType,
  opts: TranscribeOptions = {},
): Promise<TranscribeResult> {
  const apiKey = opts.apiKey ?? process.env.GROQ_API_KEY;
  if (!apiKey) throw new TranscribeUpstreamError('no Groq API key configured');

  const fetchImpl = opts.fetchImpl ?? fetch;
  const model = opts.model ?? process.env.GROQ_STT_MODEL ?? 'whisper-large-v3-turbo';

  const form = new FormData();
  form.append('file', new Blob([body], { type: contentType }), `audio.${EXTENSION_BY_TYPE[contentType]}`);
  form.append('model', model);
  form.append('response_format', 'verbose_json');
  if (opts.language) form.append('language', opts.language);

  let res: Response;
  try {
    res = await fetchImpl(GROQ_URL, {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}` },
      body: form,
      signal: AbortSignal.timeout(TRANSCRIBE_TIMEOUT_MS),
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'TimeoutError') throw new TranscribeTimeoutError();
    throw new TranscribeUpstreamError(err instanceof Error ? err.message : 'network error');
  }

  if (!res.ok) throw new TranscribeUpstreamError(`groq responded ${res.status}`);

  const data = (await res.json()) as Record<string, unknown>;
  return {
    text: typeof data.text === 'string' ? data.text : '',
    lang: typeof data.language === 'string' ? data.language : null,
    durationSec: typeof data.duration === 'number' ? data.duration : null,
    provider: 'groq',
  };
}

export function isAllowedContentType(contentType: string): contentType is TranscribeContentType {
  return (TRANSCRIBE_ALLOWED_TYPES as readonly string[]).includes(contentType);
}
