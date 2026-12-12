import type {
  AnalysisResult,
  CaseFile,
  CaseSummaryRequest,
  CaseSummaryResponse,
  Lang,
  LinkIntel,
  MediaReport,
  MediaSignal,
  OcrResult,
  PaymentScreenshotReport,
  VoiceReport,
} from '@akshi/contracts';
import type { Box, MediaOptions } from '@akshi/media';
import type { EarlierCase } from './types';

/**
 * Everything the agents can do, passed in by the web layer (docs/SPEC_A_AGENTS.md §3.1), so this
 * package has no DOM code and no network calls and runs in tests with fakes.
 */
export interface Toolbox {
  analyzeText(input: {
    text: string;
    kind: 'message' | 'chat' | 'email' | 'url' | 'upi_id' | 'phone' | 'qr';
    lang: Lang;
    qrPayload?: string;
  }): Promise<AnalysisResult>;
  ocrImage(file: Blob, lang: Lang): Promise<OcrResult>;
  decodeQr(file: Blob): Promise<string | null>;
  /** the web layer sets `useModel` from the person's Media Lab choice; agents never ask for it */
  analyzeImage(file: Blob, opts?: MediaOptions): Promise<MediaReport>;
  /** without it, videos are reported as not checked */
  analyzeVideo?(file: Blob, opts?: MediaOptions): Promise<MediaReport>;
  analyzeVoice(file: Blob, opts?: MediaOptions & { lang?: Lang }): Promise<VoiceReport>;
  quickImageSignals(file: Blob): Promise<MediaSignal[]>;
  elaHotspots(file: Blob): Promise<Box[]>;
  /** null offline */
  linkIntel(url: string): Promise<LinkIntel | null>;
  checkPayment(file: Blob, lang: Lang): Promise<PaymentScreenshotReport>;
  /** [] if unavailable */
  similar(text: string): Promise<CaseFile['similar']>;
  /** null offline */
  summarize(req: CaseSummaryRequest): Promise<CaseSummaryResponse | null>;
  /** the person's earlier cases on this device, for the Intel agent; [] if unavailable */
  earlierCases?(): Promise<readonly EarlierCase[]>;
  now(): Date;
}
