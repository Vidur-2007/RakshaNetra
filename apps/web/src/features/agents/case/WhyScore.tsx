/**
 * "Why this score": the fixed reconciliation rules drawn as a waterfall, from explainReconcile().
 * Every bar is on one 0–110 scale, with the 40 and 70 lines, so a person can see which agent set
 * the score and what each rule added or took away.
 */
import { explainReconcile, type ScoreStep } from '@akshi/agents';
import type { CaseFile } from '@akshi/contracts';
import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { TONE_COLOR, VERDICT_COLOR, riskTone } from '@/lib/risk';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { localeOf } from './view';

const SCALE = 110;
const pct = (n: number) => `${(Math.max(0, Math.min(SCALE, n)) / SCALE) * 100}%`;
const fmt = (n: number) => String(Math.round(n * 10) / 10);

function Bar({
  from,
  to,
  color,
  hatched,
}: {
  from: number;
  to: number;
  color: string;
  hatched?: boolean;
}) {
  const lo = Math.min(from, to);
  const hi = Math.max(from, to);
  const style: CSSProperties = {
    left: pct(lo),
    width: `max(2px, calc(${pct(hi)} - ${pct(lo)}))`,
    background: hatched
      ? `repeating-linear-gradient(135deg, color-mix(in srgb, ${color} 55%, transparent) 0 4px, transparent 4px 8px)`
      : color,
    borderColor: color,
  };
  return <span className="absolute inset-y-1 rounded-sm border" style={style} aria-hidden />;
}

function Track({ children }: { children?: ReactNode }) {
  return (
    <div className="relative h-7 w-full rounded-md bg-surface-2">
      {/* the verdict lines */}
      <span
        className="absolute inset-y-0 border-l border-dashed"
        style={{ left: pct(40), borderColor: 'var(--risk-warn)' }}
        aria-hidden
      />
      <span
        className="absolute inset-y-0 border-l border-dashed"
        style={{ left: pct(70), borderColor: 'var(--risk-scam)' }}
        aria-hidden
      />
      {children}
    </div>
  );
}

function Row({
  label,
  value,
  note,
  muted,
  children,
}: {
  label: string;
  value: string;
  note?: string;
  muted?: boolean;
  children?: ReactNode;
}) {
  return (
    <li className={cn('grid gap-1 py-2', muted && 'opacity-70')}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium text-text">{label}</span>
        <span className="font-mono text-sm tabular-nums text-text">{value}</span>
      </div>
      <Track>{children}</Track>
      {note && <p className="text-sm text-text-2">{note}</p>}
    </li>
  );
}

export function WhyScore({ c }: { c: CaseFile }) {
  const { t } = useTranslation('agents');
  const lang = useAppStore((s) => s.lang);
  const e = useMemo(() => explainReconcile(c), [c]);
  const step = (id: ScoreStep['id']) => e.steps.find((s) => s.id === id) as ScoreStep;
  const names = (ids: readonly string[]) =>
    new Intl.ListFormat(localeOf(lang), { type: 'conjunction' }).format(
      ids.map((a) => t(`agent.${a}`)),
    );

  const base = step('base');
  const corroboration = step('corroboration');
  const cap = step('media_cap');
  const max = step('max_100');
  const final = step('final');
  const verdictColor = VERDICT_COLOR[e.verdict];
  const signed = (n: number) => (n > 0 ? `+${fmt(n)}` : fmt(n));

  return (
    <div data-testid="why-score">
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-2">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-3 border-l-2 border-dashed"
            style={{ borderColor: 'var(--risk-warn)' }}
          />
          {t('why.suspiciousLine', { score: e.thresholds.suspicious })}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-3 border-l-2 border-dashed"
            style={{ borderColor: 'var(--risk-scam)' }}
          />
          {t('why.scamLine', { score: e.thresholds.scam })}
        </span>
      </p>

      <h3 className="mt-4 text-sm font-medium text-text-2">{t('why.agents')}</h3>
      <ul className="flex flex-col">
        {e.agents.map((a) => (
          <Row
            key={a.agent}
            label={t(`agent.${a.agent}`)}
            value={a.risk === null ? t('why.noScore') : fmt(a.risk)}
            muted={a.risk === null}
          >
            {a.risk !== null && <Bar from={0} to={a.risk} color={TONE_COLOR[riskTone(a.risk)]} />}
          </Row>
        ))}
        {!e.agents.length && <li className="py-2 text-text-2">{t('why.noAgents')}</li>}
      </ul>

      <h3 className="mt-4 text-sm font-medium text-text-2">{t('why.rules')}</h3>
      <ol className="flex flex-col">
        <Row
          label={t('why.base')}
          value={fmt(base.total)}
          note={
            e.topAgent ? t('why.baseHint', { agent: t(`agent.${e.topAgent}`) }) : t('why.baseNone')
          }
        >
          <Bar from={0} to={base.total} color="var(--text-2)" />
        </Row>
        <Row
          label={t('why.corroboration')}
          value={corroboration.applied ? signed(corroboration.delta) : '±0'}
          muted={!corroboration.applied}
          note={
            corroboration.applied
              ? t('why.corroborationHint', { agents: names(e.concerned) })
              : t('why.corroborationNo')
          }
        >
          <Bar from={0} to={base.total} color="var(--text-2)" hatched />
          {corroboration.applied && (
            <Bar from={base.total} to={corroboration.total} color="var(--risk-scam)" />
          )}
        </Row>
        <Row
          label={t('why.mediaCap')}
          value={cap.applied ? signed(cap.delta) : '±0'}
          muted={!cap.applied}
          note={cap.applied ? t('why.mediaCapHint') : t('why.mediaCapNo')}
        >
          <Bar from={0} to={cap.total} color="var(--text-2)" hatched />
          {cap.applied && (
            <Bar from={cap.total} to={cap.total - cap.delta} color="var(--risk-safe)" hatched />
          )}
        </Row>
        {max.applied && (
          <Row label={t('why.max100')} value={signed(max.delta)} note={t('why.max100Hint')}>
            <Bar from={0} to={max.total} color="var(--text-2)" hatched />
            <Bar from={max.total} to={max.total - max.delta} color="var(--risk-safe)" hatched />
          </Row>
        )}
        <Row
          label={t('why.final')}
          value={fmt(final.total)}
          note={t('why.finalHint', {
            verdict: t(`verdict.${e.verdict}`, { ns: 'translation' }),
            suspicious: e.thresholds.suspicious,
            scam: e.thresholds.scam,
          })}
        >
          <Bar from={0} to={final.total} color={verdictColor} />
        </Row>
      </ol>
      <p className="mt-3 text-sm text-text-2">{t('why.noAi')}</p>
    </div>
  );
}
