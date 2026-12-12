// POST /api/transcribe — SPEC.md §8.2, SPEC_C_MEDIA.md §4.2. Raw audio body, ?lang= optional.
// Never logs the audio or the transcript — only route, status, bytes and timings.
import { TranscribeResponseSchema } from '@akshi/contracts';
import { apiError, json, logEvent } from '../_lib/http.js';
import { limited } from '../_lib/ratelimit.js';
import {
  isAllowedContentType,
  TRANSCRIBE_MAX_BYTES,
  TranscribeTimeoutError,
  TranscribeUpstreamError,
  transcribeWithGroq,
} from '../_lib/c/transcribe.js';

export async function POST(request: Request): Promise<Response> {
  const t0 = Date.now();
  const limit = limited('transcribe', request);
  if (limit) return limit;

  const contentType = (request.headers.get('content-type') ?? '').split(';')[0]!.trim();
  if (!isAllowedContentType(contentType)) {
    return apiError(400, 'bad_request', 'unsupported audio content type');
  }

  const body = await request.arrayBuffer();
  if (body.byteLength > TRANSCRIBE_MAX_BYTES) {
    return apiError(413, 'bad_request', 'audio too large');
  }

  const language = new URL(request.url).searchParams.get('lang') ?? undefined;

  try {
    const result = await transcribeWithGroq(body, contentType, { language });
    const response = TranscribeResponseSchema.parse(result);
    logEvent('transcribe', { status: 200, bytes: body.byteLength, ms: Date.now() - t0 });
    return json(response);
  } catch (err) {
    if (err instanceof TranscribeTimeoutError) {
      logEvent('transcribe', { status: 504, bytes: body.byteLength, ms: Date.now() - t0 });
      return apiError(504, 'timeout', 'transcription timed out');
    }
    if (err instanceof TranscribeUpstreamError) {
      logEvent('transcribe', { status: 503, bytes: body.byteLength, ms: Date.now() - t0, err: err.message });
      return apiError(503, 'upstream_unavailable', 'transcription unavailable');
    }
    logEvent('transcribe', { status: 500, bytes: body.byteLength, ms: Date.now() - t0 });
    return apiError(500, 'internal', 'transcription failed');
  }
}
