/** What one run shares between its agents, and the helpers they all use. */
import type { AgentId, AgentStep, CaseFile, Evidence, Finding } from '@akshi/contracts';
import type { TextKind } from './classify';
import type { CaseStore } from './store';
import type { Toolbox } from './toolbox';
import { traceTools, type TracedAgent, type TraceSink } from './trace';
import type { CaseInput } from './types';

export interface TextItem {
  evidenceId: string;
  text: string;
  kind: TextKind;
  qrPayload?: string;
}
export interface FileItem {
  evidenceId: string;
  file: File;
}

/** The inputs sorted by the agent that checks them, plus what the agents learn on the way. */
export interface Work {
  texts: TextItem[];
  payments: FileItem[];
  photos: FileItem[];
  screenshots: FileItem[];
  videos: FileItem[];
  audio: FileItem[];
  /** text of every input, for the similar-scam search */
  corpus: string[];
  /** link → the inputs that contain it */
  linkSources: Map<string, Set<string>>;
  /** phone, UPI ID or domain → the inputs that contain it */
  entitySources: Map<string, Set<string>>;
  /** blocked entities, or the inputs that contain a blocked website */
  blocklisted: Set<string>;
  /** WhatsApp exports among the inputs */
  chats: { evidenceId: string; messages: number; people: number }[];
}

export interface RunContext {
  input: CaseInput;
  tools: Toolbox;
  store: CaseStore;
  signal: AbortSignal | undefined;
  work: Work;
  /** receives every tool call, when the caller keeps a trace */
  trace?: TraceSink;
}

/** The context one agent runs with: its tool calls are traced under its name. */
export function forAgent(ctx: RunContext, agent: TracedAgent): RunContext {
  return ctx.trace ? { ...ctx, tools: traceTools(ctx.tools, agent, ctx.trace) } : ctx;
}

export function createContext(
  input: CaseInput,
  tools: Toolbox,
  store: CaseStore,
  signal?: AbortSignal,
  trace?: TraceSink,
): RunContext {
  return {
    input,
    tools,
    store,
    signal,
    ...(trace ? { trace } : {}),
    work: {
      texts: [],
      payments: [],
      photos: [],
      screenshots: [],
      videos: [],
      audio: [],
      corpus: [],
      linkSources: new Map(),
      entitySources: new Map(),
      blocklisted: new Set(),
      chats: [],
    },
  };
}

// ───────────────────────────── running a step ─────────────────────────────

export interface Outcome {
  status?: 'done' | 'skipped';
  summary: string;
  findings?: Finding[];
  riskScore?: number | null;
  change?: (c: CaseFile) => Partial<CaseFile>;
}

/** Shows the step as running, then its result. A throwing tool fails the step, not the case. */
export async function runAgent(
  ctx: RunContext,
  agent: AgentId,
  work: () => Promise<Outcome> | Outcome,
): Promise<void> {
  const { store, tools, signal } = ctx;
  signal?.throwIfAborted();
  store.step(agent, { status: 'running', startedAt: tools.now().toISOString() });
  let patch: Partial<AgentStep>;
  let change: Outcome['change'];
  try {
    const out = await work();
    change = out.change;
    patch = {
      status: out.status ?? 'done',
      summary: out.summary,
      findings: out.findings ?? [],
      riskScore: out.riskScore ?? null,
    };
  } catch (err) {
    signal?.throwIfAborted();
    warn(agent, err);
    patch = { status: 'failed', summary: 'This check could not finish.' };
  }
  signal?.throwIfAborted();
  store.step(agent, { ...patch, endedAt: tools.now().toISOString() }, change);
}

export function skip(
  ctx: RunContext,
  agent: AgentId,
  reason = 'Nothing for this agent to check.',
): void {
  ctx.store.step(agent, { status: 'skipped', summary: reason });
}

export function warn(agent: AgentId, err: unknown): void {
  console.warn(`[agents] ${agent}: a check failed`, err);
}

// ───────────────────────────── calling tools ─────────────────────────────

/** Runs a check on every item in parallel and keeps the ones that worked. */
export async function checkEach<T, R>(
  agent: AgentId,
  items: readonly T[],
  check: (item: T) => Promise<R>,
): Promise<{ ok: { item: T; result: R }[]; failed: number }> {
  const ok: { item: T; result: R }[] = [];
  const settled = await Promise.allSettled(items.map(check));
  settled.forEach((s, i) => {
    if (s.status === 'fulfilled') ok.push({ item: items[i] as T, result: s.value });
    else warn(agent, s.reason);
  });
  return { ok, failed: items.length - ok.length };
}

/** As checkEach, but throws when nothing worked, so the step shows as failed. */
export async function checkSome<T, R>(
  agent: AgentId,
  items: readonly T[],
  check: (item: T) => Promise<R>,
): Promise<{ ok: { item: T; result: R }[]; failed: number }> {
  const out = await checkEach(agent, items, check);
  if (items.length > 0 && out.ok.length === 0) throw new Error('no item could be checked');
  return out;
}

/** A tool's answer, or `fallback` when it throws or takes longer than `ms`. */
export async function within<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise.catch(() => fallback),
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/** Reports carry their own evidence; the case keeps the planner's, so ids match its inputs. */
export function withEvidence<T extends { evidence: Evidence }>(
  ctx: RunContext,
  id: string,
  report: T,
): T {
  const evidence = ctx.store.current().inputs.find((e) => e.id === id);
  return evidence ? { ...report, evidence } : report;
}

// ───────────────────────────── words and sets ─────────────────────────────

export const AGENT_NAMES: Record<AgentId, string> = {
  planner: 'Planner',
  message: 'Message',
  link: 'Link',
  payment: 'Payment',
  media: 'Media',
  voice: 'Voice',
  intel: 'Intel',
  reconciler: 'Reconciler',
  summary: 'Summary',
};

export const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

export function list(items: string[]): string {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

/** " 1 photo could not be checked.", or nothing. */
export const leftOut = (n: number, one: string) =>
  n > 0 ? ` ${plural(n, one)} could not be checked.` : '';

export const union = (a: readonly string[], b: Iterable<string>) => [...new Set([...a, ...b])];

export function addSource(map: Map<string, Set<string>>, key: string, evidenceId: string): void {
  map.set(key, (map.get(key) ?? new Set()).add(evidenceId));
}
