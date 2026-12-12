/**
 * The Toolbox the investigation agents use in the browser (docs/SPEC_A_AGENTS.md §5).
 *
 * Text is checked on this device. Two tools use the internet: the link check, which sends the
 * address without personal details in it, and the AI summary, which sends masked finding titles
 * and only when the person turned on the AI second opinion. Both answer null on any failure, so a
 * case always completes offline.
 */
import { loadSimilar, type CampaignSample, type SimilarSearch, type Toolbox } from '@akshi/agents';
import {
  CaseSummaryResponseSchema,
  EmbedResponseSchema,
  IntelUrlResponseSchema,
  type OcrResult,
} from '@akshi/contracts';
import type { MediaOptions } from '@akshi/media';
import type { EngineModule } from '@/lib/engineLoader';
import { loadEngine } from '@/lib/engineLoader';
import { decodeImageFile } from '@/lib/qr';
import { buildRequest, storeResult } from '@/lib/scan';
import { useSession } from '@/lib/session';
import { useAppStore } from '@/lib/store';
import { request } from './net';
import type { ReadText } from './payment/check';

const LINK_TIMEOUT_MS = 8_000;
const SUMMARY_TIMEOUT_MS = 12_000;
/** the similar-scam agent waits 4 s in all */
const EMBED_TIMEOUT_MS = 2_500;
const MAX_EMBED_TEXT = 2_000;

/** Built once, on the first case that needs it: MiniSearch, the samples and the vectors. */
let similarIndex: Promise<{ search: SimilarSearch; model: string | null; dims: number }> | null =
  null;
function similarSearch() {
  similarIndex ??= (async () => {
    const [{ buildCorpus, createSearch, loadEmbeddings }, { PATTERN_CARDS }, campaign] =
      await Promise.all([
        loadSimilar(),
        import('@akshi/content'),
        import('@akshi/content/campaign-samples.json'),
      ]);
    const embeddings = await loadEmbeddings();
    const docs = buildCorpus(
      campaign.default.samples as unknown as CampaignSample[],
      PATTERN_CARDS,
    );
    const usable = embeddings && embeddings.dims > 0 ? embeddings : null;
    return {
      search: createSearch(docs, usable),
      model: usable?.model ?? null,
      dims: usable?.dims ?? 0,
    };
  })();
  similarIndex.catch(() => (similarIndex = null));
  return similarIndex;
}
const MAX_URL = 2_048;

export interface ToolboxOptions {
  /** stops running checks when the person leaves the page */
  signal?: AbortSignal;
  /** the person downloaded the on-device AI-image model and allows its use (Media Lab) */
  useModel?: boolean;
}

// loaded with the first file, so a text-only case never waits for it
const media = () => import('@akshi/media');

type MaskPII = EngineModule['maskPII'];

/**
 * The link as it may be sent to the link check: no user name, no fragment, and no query value that
 * holds a personal detail (a phone number, an email address, a UPI ID). The path stays, because
 * without it a short link leads nowhere. Null when it is not a web address.
 */
export function linkToSend(raw: string, maskPII: MaskPII, depth = 0): string | null {
  const text = raw.trim();
  let u: URL;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `http://${text}`);
  } catch {
    return null;
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  // "https://mybank.in@evil.example" opens evil.example: check that, without the decoy
  u.username = '';
  u.password = '';
  u.hash = '';
  for (const [key, value] of [...u.searchParams]) {
    if (maskPII(key).masked !== key) {
      u.searchParams.delete(key); // "?9876543210"
      continue;
    }
    // a link inside a link tells where a redirect goes, so it is cleaned instead of removed
    const inner = depth === 0 && /^https?:\/\//i.test(value) ? linkToSend(value, maskPII, 1) : null;
    const clean = inner ?? (maskPII(value).masked === value ? value : '');
    if (clean !== value) u.searchParams.set(key, clean);
  }
  return u.href.length <= MAX_URL ? u.href : null;
}

export function createToolbox({ signal, useModel = false }: ToolboxOptions = {}): Toolbox {
  const abort = signal ? { signal } : {};
  const mediaOptions = <T extends MediaOptions>(opts?: T) => ({ ...abort, ...opts, useModel });

  // the planner reads every picture to sort it; the payment check then uses the same text
  const read = new WeakMap<Blob, Map<string, Promise<OcrResult>>>();
  const readText: ReadText = (file, langs, onProgress) => {
    const known = read.get(file) ?? new Map<string, Promise<OcrResult>>();
    read.set(file, known);
    const key = langs.join();
    const text =
      known.get(key) ?? loadEngine().then(({ ocrImage }) => ocrImage(file, langs, onProgress));
    known.set(key, text);
    return text;
  };

  return {
    async analyzeText({ text, kind, lang, qrPayload }) {
      const [{ analyze }, { blocklistValues }] = await Promise.all([
        loadEngine(),
        import('@/lib/db'),
      ]);
      const { aiOptIn, online } = useAppStore.getState();
      const req = buildRequest(text, kind, {
        lang,
        cloudAI: aiOptIn,
        online,
        blocklist: await blocklistValues().catch(() => []),
        ...abort,
      });
      const result = await analyze({
        ...req,
        ...(qrPayload === undefined ? {} : { qrPayload }),
        // the link agent looks links up; doing it here as well would count one fact twice
        options: { ...req.options, expandLinks: false, domainAge: false },
      });
      if (result.aiUsed) useSession.getState().countAiCall();
      await storeResult(result); // the case links to this scan
      return result;
    },

    ocrImage: (file, lang) => readText(file, lang === 'en' ? ['en'] : [lang, 'en']),

    decodeQr: (file) => decodeImageFile(file),

    analyzeImage: async (file, opts) => (await media()).analyzeImage(file, mediaOptions(opts)),
    analyzeVideo: async (file, opts) => (await media()).analyzeVideo(file, mediaOptions(opts)),
    analyzeVoice: async (file, opts) => (await media()).analyzeVoice(file, mediaOptions(opts)),
    quickImageSignals: async (file) => (await media()).quickImageSignals(file, abort),
    elaHotspots: async (file) => (await media()).elaHotspots(file, abort),

    async linkIntel(url) {
      const { maskPII } = await loadEngine();
      const link = linkToSend(url, maskPII);
      if (link === null) return null;
      const raw = await request(
        `/api/intel/url?${new URLSearchParams({ url: link }).toString()}`,
        { method: 'GET' },
        LINK_TIMEOUT_MS,
        signal,
      );
      const parsed = IntelUrlResponseSchema.safeParse(raw);
      return parsed.success ? { ...parsed.data, url } : null;
    },

    checkPayment: async (file, lang) =>
      (await import('./payment/check')).checkPayment(file, lang, { ...abort, readText }),

    async similar(text) {
      const [{ search, model, dims }, { maskPII }] = await Promise.all([
        similarSearch(),
        loadEngine(),
      ]);
      // the text leaves the device only for the AI second opinion the person turned on
      let vector: number[] | null = null;
      if (useAppStore.getState().aiOptIn && model) {
        const raw = await request(
          '/api/embed',
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              text: maskPII(text.slice(0, MAX_EMBED_TEXT)).masked.slice(0, MAX_EMBED_TEXT),
            }),
          },
          EMBED_TIMEOUT_MS,
          signal,
        );
        const parsed = EmbedResponseSchema.safeParse(raw);
        if (parsed.success && parsed.data.model === model && parsed.data.vector.length === dims) {
          vector = parsed.data.vector;
          useSession.getState().countAiCall();
        }
      }
      return search.search(text, vector);
    },

    async summarize(req) {
      if (!useAppStore.getState().aiOptIn) return null;
      const { maskPII } = await loadEngine();
      const body = {
        ...req,
        findings: req.findings.map((f) => ({ level: f.level, title: maskPII(f.title).masked })),
      };
      const raw = await request(
        '/api/case/summary',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        },
        SUMMARY_TIMEOUT_MS,
        signal,
      );
      const parsed = CaseSummaryResponseSchema.safeParse(raw);
      if (!parsed.success) return null;
      useSession.getState().countAiCall();
      return parsed.data;
    },

    async earlierCases() {
      const { db } = await import('@/lib/db');
      const stored = await db.cases.toArray();
      return stored.map(({ id, verdict, entities, sample }) => ({ id, verdict, entities, sample }));
    },

    now: () => new Date(),
  };
}
