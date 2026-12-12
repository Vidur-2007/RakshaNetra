/**
 * @akshi/agents — public API (docs/SPEC_A_AGENTS.md §3.2). No DOM code and no network calls: the
 * web layer passes in a Toolbox. LangGraph loads with the first case, or earlier with loadAgents().
 */
import type { CaseFile } from '@akshi/contracts';
import { createContext } from './context';
import { createStore } from './store';
import type { Toolbox } from './toolbox';
import type { CaseInput } from './types';
import type { TraceSink } from './trace';

export type { Toolbox } from './toolbox';
export type { CaseInput, EarlierCase } from './types';
export { reconcile, SCAM_AT, SUSPICIOUS_AT } from './reconcile';
export { explainReconcile } from './explain';
export { campaignCaseIds, campaignMatches, SAME_CAMPAIGN } from './campaign';
export type { CampaignMatch } from './campaign';
export type { AgentRisk, CheckingAgent, ScoreExplanation, ScoreStep, ScoreStepId } from './explain';
export { anythingChecked, templateSummary } from './summary';
export * from './india';
export * from './lookalike';
export {
  createTrace,
  traceFor,
  traceTools,
  TRACE_MAX_CHARS,
  TraceSchema,
  type TracedAgent,
  type TraceEntry,
  type TraceSink,
} from './trace';
export * from './email';
export * from './payment';
export {
  actionOrder,
  buildDrafts,
  CHAKSHU_URL,
  CYBERCRIME_URL,
  DRAFT_IDS,
  GOLDEN_HOUR_MIN,
  goldenHour,
  HELPLINE,
  needsResponse,
} from './response';
export type {
  ActionId,
  ChecklistItem,
  Draft,
  DraftId,
  GoldenHour,
  MoneyLost,
  ResponseFacts,
} from './response';

/** The similar-scam search, with MiniSearch, loads only when it is used. */
export const loadSimilar = () => import('./similar');
export type { CampaignSample, Embeddings, SimilarDoc, SimilarSearch } from './similar';

/** The FAQ search for "Ask the case" offline, with MiniSearch, loads only when it is used. */
export const loadFaqSearch = () => import('./ask/faq');
export type { FaqHit } from './ask/faq';

export {
  disguise,
  showInvisible,
  summarizeLab,
  TECHNIQUES,
  VARIANT_COUNT,
} from './robust/variants';
export type { LabRun, Strength, Technique, Variant } from './robust/variants';

/** Evidence pack (ZIP with fflate): built and verified on the device, loaded only when used. */
export const loadPack = () => import('./pack');
export type { FileCheck, Manifest, ManifestFile, PackCheck } from './pack';

/** SMS inbox triage (SMS Backup & Restore XML); the sample loads only when asked for. */
export * from './sms';
export * from './patterns';
export * from './recovery';
export * from './profile';
export * from './checkup';
export * from './alerts';

/** The WhatsApp export reader (fflate for .zip exports) loads only when a chat is shown. */
export const loadChat = () => import('./chat');
export type { ChatFormat, ChatMessage, DateOrder, ParsedChat } from './chat';

/** The APK permission reader, with fflate, loads only on its page. */
export const loadApk = () => import('./apk');
export type {
  ApkOutcome,
  ApkPermission,
  ApkProblem,
  ApkRead,
  ApkReport,
  ApkService,
  ServiceKind,
  WatchedPermission,
} from './apk';

/** The Office attachment check (macros, remote templates, DDE), with fflate, loads on its page. */
export const loadOffice = () => import('./office');
export type {
  OfficeApp,
  OfficeFindingId,
  OfficeProblem,
  OfficeRead,
  OfficeSampleSpec,
} from './office';

/**
 * Checks everything in `input` and reports every step change with a new CaseFile. A failing tool
 * marks its own step and the case still completes. Rejects only when aborted (with the signal's
 * reason) or when the agents cannot load; one last update then ends the open steps.
 */
export interface RunOptions {
  /** receives every tool call the agents make (see trace.ts); the CaseFile is unchanged */
  trace?: TraceSink;
}

export async function runCase(
  input: CaseInput,
  tools: Toolbox,
  onUpdate: (c: CaseFile) => void,
  signal?: AbortSignal,
  options: RunOptions = {},
): Promise<CaseFile> {
  signal?.throwIfAborted();
  const store = createStore(input.title ?? 'New case', () => tools.now(), onUpdate);
  store.update(() => ({}));

  // a tool that ignores the signal must not keep the caller waiting
  let onAbort: (() => void) | undefined;
  const aborted = new Promise<never>((_resolve, reject) => {
    onAbort = () => reject(signal?.reason);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
  const run = import('./graph').then((g) =>
    g.runGraph(createContext(input, tools, store, signal, options.trace)),
  );
  try {
    await Promise.race([run, aborted]);
    return store.current();
  } catch (err) {
    store.stop(signal?.aborted ? 'Stopped.' : 'This check could not finish.');
    throw signal?.aborted ? signal.reason : err;
  } finally {
    if (onAbort) signal?.removeEventListener('abort', onAbort);
  }
}

/** Loads LangGraph ahead of the first case, for example when the case page opens. */
export async function loadAgents(): Promise<{ runCase: typeof runCase }> {
  await import('./graph');
  return { runCase };
}
