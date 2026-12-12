/**
 * Agent trace: every tool call an agent makes, with its timing and a short summary of what went in
 * and came out. Kept beside the case, not in it (the CaseFile contract is frozen); the web layer
 * saves it on the device. Inputs are masked and cut to 80 characters: no message text, file name
 * or full link is kept.
 */
import type { AgentId } from '@akshi/contracts';
import { maskPII } from '@akshi/engine';
import { z } from 'zod';
import type { Toolbox } from './toolbox';

export const TRACE_MAX_CHARS = 80;
/** a case keeps at most this many calls */
export const TRACE_MAX_ENTRIES = 300;

export const TraceEntrySchema = z.object({
  /** the step that made the call; "planner" sorts the inputs before the agents run */
  agent: z.string(),
  tool: z.string(),
  startedAt: z.string(),
  durationMs: z.number().nonnegative(),
  input: z.string().max(TRACE_MAX_CHARS),
  output: z.string().max(TRACE_MAX_CHARS),
  ok: z.boolean(),
});
export type TraceEntry = z.infer<typeof TraceEntrySchema>;
export const TraceSchema = z.array(TraceEntrySchema).max(TRACE_MAX_ENTRIES);

export type TraceSink = (entry: TraceEntry) => void;
export type TracedAgent = AgentId | 'planner';

const cut = (s: string) => (s.length > TRACE_MAX_CHARS ? `${s.slice(0, TRACE_MAX_CHARS - 1)}…` : s);

const fileSummary = (f: Blob) => {
  const kb = f.size < 1024 ? `${f.size} B` : `${Math.round(f.size / 1024)} KB`;
  return `${f.type || 'file'}, ${kb}`;
};

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return 'a link';
  }
}

/** What went in, without the content itself. */
function inputSummary(tool: string, args: readonly unknown[]): string {
  const [first] = args;
  if (tool === 'analyzeText' && first && typeof first === 'object' && 'text' in first) {
    const { text, kind } = first as { text: string; kind: string };
    return `${kind}: ${maskPII(text).masked.replace(/\s+/g, ' ')}`;
  }
  if (tool === 'linkIntel' && typeof first === 'string') return hostOf(first);
  if (tool === 'similar' && typeof first === 'string') return `${first.length} characters of text`;
  if (tool === 'summarize' && first && typeof first === 'object' && 'findings' in first)
    return `${(first as { findings: unknown[] }).findings.length} findings`;
  if (typeof Blob !== 'undefined' && first instanceof Blob) return fileSummary(first);
  return '';
}

/** What came out, in a few words. */
function outputSummary(tool: string, value: unknown): string {
  if (value === null || value === undefined) return 'no answer';
  if (Array.isArray(value))
    return `${value.length} ${tool === 'elaHotspots' ? 'regions' : 'items'}`;
  if (typeof value === 'string')
    return tool === 'decodeQr' ? 'QR code found' : `${value.length} characters`;
  if (typeof value !== 'object') return String(value);
  const v = value as Record<string, unknown>;
  if (tool === 'ocrImage' && typeof v.text === 'string') return `${v.text.length} characters read`;
  if (tool === 'checkPayment' && typeof v.outcome === 'string') return v.outcome;
  if (tool === 'summarize') return 'summary written';
  if (typeof v.riskScore === 'number') {
    const signals = Array.isArray(v.signals) ? `, ${v.signals.length} signals` : '';
    return `risk ${Math.round(v.riskScore)}${signals}`;
  }
  if (typeof v.level === 'string') return v.level;
  if (v.analysis && typeof v.analysis === 'object' && 'riskScore' in v.analysis)
    return `risk ${Math.round(Number((v.analysis as { riskScore: unknown }).riskScore))}`;
  return 'done';
}

const NOT_TRACED = new Set(['now']);

/** The same toolbox, recording every call `agent` makes. */
export function traceTools(tools: Toolbox, agent: TracedAgent, sink: TraceSink): Toolbox {
  const traced: Partial<Record<keyof Toolbox, unknown>> = {};
  for (const key of Object.keys(tools) as (keyof Toolbox)[]) {
    const fn = tools[key];
    if (typeof fn !== 'function' || NOT_TRACED.has(key)) {
      traced[key] = fn;
      continue;
    }
    traced[key] = async (...args: unknown[]) => {
      const started = tools.now();
      const t0 = Date.now();
      const record = (ok: boolean, output: string) =>
        sink({
          agent,
          tool: key,
          startedAt: started.toISOString(),
          durationMs: Date.now() - t0,
          input: cut(inputSummary(key, args)),
          output: cut(output),
          ok,
        });
      try {
        const value: unknown = await (fn as (...a: unknown[]) => Promise<unknown>).apply(
          tools,
          args,
        );
        record(true, outputSummary(key, value));
        return value;
      } catch (err) {
        record(false, err instanceof Error ? err.name : 'failed');
        throw err;
      }
    };
  }
  return traced as Toolbox;
}

/** Collects a case's trace, newest last, capped. */
export function createTrace(onChange?: (entries: readonly TraceEntry[]) => void) {
  const entries: TraceEntry[] = [];
  return {
    entries: entries as readonly TraceEntry[],
    sink: ((e) => {
      if (entries.length >= TRACE_MAX_ENTRIES) return;
      entries.push(e);
      onChange?.(entries);
    }) satisfies TraceSink,
  };
}

/** Entries of one step, in call order. */
export const traceFor = (entries: readonly TraceEntry[], agent: TracedAgent) =>
  entries.filter((e) => e.agent === agent);
