import { traceFor, type TraceEntry } from '@akshi/agents';
import type { AgentId, AgentStep, CaseFile } from '@akshi/contracts';
import { MEDIA_IMPLEMENTATION } from '@akshi/media';
import {
  AudioLines,
  Check,
  ChevronDown,
  Image as ImageIcon,
  Link2,
  ListTree,
  LoaderCircle,
  MessageSquareText,
  Minus,
  Radar,
  ReceiptIndianRupee,
  Scale,
  ScrollText,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import { m } from 'motion/react';
import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { transition } from '@/lib/motion';
import { riskTone, TONE_COLOR } from '@/lib/risk';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { readTrace } from './trace';
import { FindingList } from './ui';
import { shownSteps, stepMs } from './view';

const AGENT_ICON: Record<AgentId, LucideIcon> = {
  planner: ListTree,
  message: MessageSquareText,
  link: Link2,
  payment: ReceiptIndianRupee,
  media: ImageIcon,
  voice: AudioLines,
  intel: Radar,
  reconciler: Scale,
  summary: ScrollText,
};

const STATUS_ICON: Record<AgentStep['status'], LucideIcon> = {
  queued: Minus,
  running: LoaderCircle,
  done: Check,
  skipped: Minus,
  failed: TriangleAlert,
};

/** True while Laptop C's media package is the placeholder: then nothing was looked at. */
export function mediaMissing(c: CaseFile, agent: AgentId): boolean {
  if (MEDIA_IMPLEMENTATION !== 'stub' || c.sample) return false;
  return (agent === 'media' && c.media.length > 0) || (agent === 'voice' && c.voice.length > 0);
}

function Row({ c, step, calls }: { c: CaseFile; step: AgentStep; calls: readonly TraceEntry[] }) {
  const { t } = useTranslation('agents');
  const lang = useAppStore((s) => s.lang);
  const [open, setOpen] = useState(false);
  const panel = useId();
  const Icon = AGENT_ICON[step.agent];
  const Status = STATUS_ICON[step.status];
  const ms = stepMs(step);
  const missing = mediaMissing(c, step.agent);
  const quiet = step.status === 'skipped' && !missing;
  const n = step.findings.length;
  return (
    <m.li
      layout="position"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={transition.base}
      data-agent={step.agent}
      data-status={step.status}
      className="relative flex gap-3 pb-5 last:pb-0"
    >
      {/* the line to the next step */}
      <span
        className="absolute top-10 bottom-0 left-[1.1875rem] w-px bg-glass-border [li:last-child>&]:hidden"
        aria-hidden
      />
      <span
        className={cn(
          'relative grid size-10 shrink-0 place-items-center rounded-full border border-glass-border bg-surface-2',
          step.status === 'running' && 'border-brand/60',
        )}
        aria-hidden
      >
        <Icon className={cn('size-4.5', quiet ? 'text-text-2' : 'text-text')} />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h3 className={cn('font-medium', quiet && 'text-text-2')}>{t(`agent.${step.agent}`)}</h3>
          <span
            className={cn(
              'inline-flex items-center gap-1 text-sm text-text-2',
              step.status === 'running' && 'text-brand',
            )}
          >
            <Status
              className={cn('size-3.5', step.status === 'running' && 'animate-spin')}
              aria-hidden
            />
            {t(`status.${step.status}`)}
          </span>
          {step.riskScore !== null && (
            <span className="inline-flex items-center gap-1.5 font-mono text-sm text-text">
              <span
                className="size-2 rounded-full"
                style={{ background: TONE_COLOR[riskTone(step.riskScore)] }}
                aria-hidden
              />
              <span className="sr-only">{t('risk')} </span>
              {Math.round(step.riskScore)}
            </span>
          )}
          {ms !== null && (
            <span className="ml-auto font-mono text-xs text-text-2">
              {t('seconds', { s: (ms / 1000).toFixed(ms < 10_000 ? 2 : 1) })}
            </span>
          )}
        </div>
        {missing ? (
          <p className="mt-0.5 text-sm text-text-2">{t('notOnBranch')}</p>
        ) : (
          step.summary && (
            <p
              className="mt-0.5 text-sm break-words text-text-2"
              lang={lang === 'en' ? undefined : 'en'}
            >
              {step.summary}
            </p>
          )
        )}
        {n > 0 && (
          <>
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls={panel}
              className="-ml-2 inline-flex min-h-tap items-center gap-1.5 rounded-chip px-2 text-sm font-medium text-brand outline-none hover:underline focus-visible:outline-2 focus-visible:outline-brand"
            >
              {t('findingCount', { count: n })}
              <ChevronDown
                className={cn('size-4 transition-transform', open && 'rotate-180')}
                aria-hidden
              />
            </button>
            <div id={panel} hidden={!open}>
              {open && (
                <m.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={transition.fast}
                  className="surface-raised p-3.5"
                >
                  <FindingList findings={step.findings} />
                </m.div>
              )}
            </div>
          </>
        )}
        {calls.length > 0 && <TracePanel calls={calls} />}
      </div>
    </m.li>
  );
}

/** The tool calls behind one step: what was asked, how long it took, what came back. */
export function TracePanel({ calls }: { calls: readonly TraceEntry[] }) {
  const { t } = useTranslation('agents');
  return (
    <details className="group mt-1" data-testid="trace">
      <summary className="-ml-2 inline-flex min-h-tap cursor-pointer list-none items-center gap-1.5 rounded-chip px-2 text-sm text-text-2 outline-none hover:text-text focus-visible:outline-2 focus-visible:outline-brand">
        <ListTree className="size-4" aria-hidden />
        {t('trace.title', { count: calls.length })}
        <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <ol className="surface-raised mt-1 flex flex-col divide-y divide-glass-border p-3 text-sm">
        {calls.map((e, i) => (
          <li key={`${e.tool}:${i}`} className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center gap-x-2">
              <span className="font-mono font-medium text-text">{e.tool}</span>
              <span className={cn('text-xs', e.ok ? 'text-text-2' : 'text-risk-scam')}>
                {e.ok ? t('trace.ok') : t('trace.failed')}
              </span>
              <span className="ml-auto font-mono text-xs text-text-2">
                {t('trace.ms', { ms: Math.round(e.durationMs) })}
              </span>
            </div>
            {e.input && (
              <p className="font-mono text-xs break-all text-text-2" lang="en">
                {t('trace.in')} {e.input}
              </p>
            )}
            <p className="font-mono text-xs break-all text-text-2" lang="en">
              {t('trace.out')} {e.output}
            </p>
          </li>
        ))}
      </ol>
    </details>
  );
}

/** One row per agent, shown when the agent starts. Nothing here is timed for effect. */
export function Timeline({ c }: { c: CaseFile }) {
  // the trace is saved as the agents work; read again whenever the case changes
  const trace = useMemo(() => readTrace(c.id), [c.id, c.updatedAt]);
  return (
    <ol className="flex flex-col">
      {shownSteps(c).map((s) => (
        <Row key={s.id} c={c} step={s} calls={traceFor(trace, s.agent)} />
      ))}
    </ol>
  );
}
