import type { CaseFile, Lang } from '@akshi/contracts';
import {
  ArrowLeft,
  Waypoints,
  CircleAlert,
  CircleDashed,
  LoaderCircle,
  SearchX,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams, useSearchParams } from 'react-router';
import { RevealProvider } from '@/components/analysis/reveal';
import { VerdictHeader } from '@/components/analysis/VerdictHeader';
import { buttonVariants } from '@/components/ui/button';
import { usePageTitle } from '@/hooks/usePageTitle';
import { warmup, type AnalysisResult } from '@/lib/engine';
import { VERDICT_COLOR } from '@/lib/risk';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { AgentTabs } from '../case/AgentTabs';
import { AskCase } from '../case/AskCase';
import { CaseActions } from '../case/CaseActions';
import { ChatTimelines } from '../case/ChatTimeline';
import { EvidenceList } from '../case/EvidenceList';
import { NextSteps } from '../case/NextSteps';
import { PrintReport } from '../case/PrintReport';
import { useCase } from '../case/runs';
import { campaignCaseIds, needsResponse, templateSummary } from '@akshi/agents';
import { Timeline } from '../case/Timeline';
import { Chip, LangPicker, PageTitle, SampleBadge, Section } from '../case/ui';
import { useScans } from '../case/useScans';
import { WhyScore } from '../case/WhyScore';
import { asResult, caseStage, formatTime, type CaseStage } from '../case/view';

/** The engine's words for the person's language load on demand; redraw when they are there. */
function useEngineStrings(): void {
  const lang = useAppStore((s) => s.lang);
  const [, redraw] = useState(0);
  useEffect(() => {
    let alive = true;
    warmup(lang).then(
      () => alive && redraw((n) => n + 1),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [lang]);
}

const WAITING_ICON = {
  checking: LoaderCircle,
  stopped: CircleAlert,
  unchecked: CircleDashed,
} as const;

function Verdict({
  c,
  stage,
  category,
}: {
  c: CaseFile;
  stage: CaseStage;
  category: AnalysisResult['category'];
}) {
  const { t } = useTranslation('agents');
  const lang = useAppStore((s) => s.lang);
  const [summaryLang, setSummaryLang] = useState<Lang | null>(null);
  if (stage !== 'decided') {
    const Icon = WAITING_ICON[stage];
    const busy = stage === 'checking';
    return (
      <div className="flex items-start gap-4">
        <Icon
          className={cn('size-8 shrink-0 text-text-2', busy && 'animate-spin text-brand')}
          aria-hidden
        />
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">{t(`stage.${stage}`)}</h2>
          <p className="mt-1 text-text-2">{c.summary || t(`stageHint.${stage}`)}</p>
        </div>
      </div>
    );
  }
  // another language: the summary is written again from the findings, with the template
  const summary = summaryLang ? templateSummary(c, summaryLang) : c.summary;
  return (
    <>
      <VerdictHeader result={asResult(c, summary || t('writingSummary'), category)} />
      <div className="mt-3" data-testid="summary-lang">
        <LangPicker
          label={t('summaryLang')}
          value={summaryLang ?? lang}
          onChange={(l) => setSummaryLang(l === lang ? null : l)}
        />
      </div>
      {c.aiSummaryUsed && !summaryLang && (
        <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-text-2">
          <Chip color="var(--ai)">
            <Sparkles className="size-3.5 text-ai" aria-hidden />
            {t('aiSummary')}
          </Chip>
          {t('aiSummaryHint')}
        </p>
      )}
    </>
  );
}

/** Earlier cases on this device that share a number, UPI ID or website with this one. */
function CampaignChips({ c }: { c: CaseFile }) {
  const { t } = useTranslation('agents');
  const ids = campaignCaseIds(c);
  if (!ids.length) return null;
  return (
    <div className="mt-4" data-testid="same-campaign">
      <ul className="flex flex-wrap gap-2">
        {ids.map((id) => (
          <li key={id}>
            <Link
              to={`/case/${encodeURIComponent(id)}`}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-sm text-text underline-offset-4 hover:underline"
              style={{
                borderColor: 'color-mix(in srgb, var(--risk-warn) 55%, transparent)',
                background: 'color-mix(in srgb, var(--risk-warn) 12%, transparent)',
              }}
            >
              <Waypoints className="size-4" aria-hidden />
              {t('campaign.chip', { id: id.slice(0, 8) })}
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-sm text-text-2">{t('campaign.hint')}</p>
    </div>
  );
}

function CaseView({ c, stage }: { c: CaseFile; stage: CaseStage }) {
  const { t } = useTranslation('agents');
  const lang = useAppStore((s) => s.lang);
  const scans = useScans(c);
  const decided = stage === 'decided';
  return (
    <div className="relative">
      {decided && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-24 h-[36rem]"
          style={{
            background: `radial-gradient(60% 55% at 50% 0%, color-mix(in srgb, ${VERDICT_COLOR[c.verdict]} 14%, transparent), transparent 70%)`,
          }}
        />
      )}
      <p role="status" className="sr-only">
        {decided
          ? `${t(`verdict.${c.verdict}`, { ns: 'translation' })}. ${t('riskOutOf', { score: Math.round(c.riskScore) })}. ${c.summary}`
          : t(`stage.${stage}`)}
      </p>
      <div className="relative mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6 lg:pt-10">
        <Link
          to="/case"
          className={buttonVariants({ variant: 'ghost', size: 'sm', className: '-ml-2' })}
        >
          <ArrowLeft aria-hidden />
          {t('allCases')}
        </Link>
        <div className="mt-3 mb-5">
          <PageTitle>{c.title}</PageTitle>
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-text-2">
            {formatTime(c.createdAt, lang)}
            {c.sample && <SampleBadge />}
          </p>
        </div>
        {/* one column on phones, with the actions right after the verdict */}
        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start lg:gap-6">
          <div className="contents min-w-0 flex-col gap-4 lg:flex">
            <section className="surface order-1 p-4 sm:p-6" data-testid="case-verdict">
              <Verdict c={c} stage={stage} category={scans?.[0]?.category ?? null} />
              <CampaignChips c={c} />
            </section>
            {decided && (
              <Section title={t('why.title')} hint={t('why.hint')} className="order-3">
                <WhyScore c={c} />
              </Section>
            )}
            <Section title={t('timeline.title')} hint={t('timeline.hint')} className="order-3">
              <Timeline c={c} />
            </Section>
            <ChatTimelines c={c} className="order-4" />
            <Section title={t('details.title')} className="order-4">
              <AgentTabs c={c} scans={scans} />
            </Section>
            {decided && (
              <Section title={t('ask.title')} hint={t('ask.hint')} className="order-4">
                <AskCase c={c} />
              </Section>
            )}
          </div>
          <div className="contents min-w-0 flex-col gap-4 lg:flex">
            <Section title={t('actions.title')} className="order-2">
              <CaseActions c={c} stage={stage} />
            </Section>
            {decided && needsResponse(c.verdict) && (
              <Section title={t('next.title')} hint={t('next.hint')} className="order-2">
                <NextSteps c={c} />
              </Section>
            )}
            <Section title={t('evidence.title')} hint={t('evidence.hint')} className="order-5">
              <EvidenceList evidence={c.inputs} />
            </Section>
            {c.similar.length > 0 && (
              <Section
                title={t('similar.title')}
                hint={t('similar.hint')}
                extra={<SampleBadge />}
                className="order-6"
              >
                <ul className="flex flex-col divide-y divide-glass-border">
                  {c.similar.map((s) => (
                    <li key={s.id} className="py-2.5 first:pt-0 last:pb-0">
                      {s.title}
                    </li>
                  ))}
                </ul>
              </Section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CasePage() {
  const { t } = useTranslation('agents');
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const load = useCase(id);
  useEngineStrings();
  usePageTitle(load.state === 'ready' ? load.case.title : t('nav.case', { ns: 'translation' }));

  if (load.state === 'loading')
    return <p className="mx-auto max-w-6xl px-4 pt-12 text-text-2 sm:px-6">{t('loading')}</p>;
  if (load.state === 'missing')
    return (
      <section className="mx-auto flex max-w-xl flex-col items-center px-4 pt-16 text-center">
        <SearchX className="mb-4 size-10 text-text-2" aria-hidden />
        <PageTitle>{t('missing.title')}</PageTitle>
        <p className="mt-2 text-text-2">{t('missing.body')}</p>
        <Link to="/case" className={buttonVariants({ size: 'lg', className: 'mt-6' })}>
          {t('allCases')}
        </Link>
      </section>
    );

  const stage = caseStage(load.case, load.running);
  if (params.get('print') === '1') return <PrintReport c={load.case} stage={stage} />;
  return (
    <RevealProvider>
      <CaseView c={load.case} stage={stage} />
    </RevealProvider>
  );
}
