/**
 * Robustness lab: one message, 30 disguised copies (lookalike letters, digits, spacing, invisible
 * characters, romanised Hindi and mixes), each checked by the offline engine. Shows how many are
 * still caught and which ones slip through. Everything runs on this device.
 */
import { disguise, showInvisible, summarizeLab, type LabRun, type Variant } from '@akshi/agents';
import { ArrowLeft, FlaskConical, LoaderCircle, Shuffle } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button, buttonVariants } from '@/components/ui/button';
import { usePageTitle } from '@/hooks/usePageTitle';
import { loadEngine } from '@/lib/engineLoader';
import { TONE_COLOR, riskTone } from '@/lib/risk';
import { buildRequest, MAX_INPUT } from '@/lib/scan';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { PageTitle, SampleBadge } from '../case/ui';

/** A made-up message for the sample button. */
export const LAB_SAMPLE =
  'URGENT: your account will be blocked today. Verify your KYC immediately at http://kyc-update.example and pay the fine.';

type State =
  | { stage: 'idle' }
  | { stage: 'running'; done: number }
  | { stage: 'done'; original: number; run: LabRun }
  | { stage: 'failed' };

export async function runLab(
  message: string,
  lang: ReturnType<typeof useAppStore.getState>['lang'],
  onProgress: (done: number) => void = () => undefined,
): Promise<{ original: number; run: LabRun }> {
  const { analyze } = await loadEngine();
  const score = (text: string) =>
    analyze(
      buildRequest(text, 'message', { lang, cloudAI: false, online: false, blocklist: [] }),
    ).then((r) => r.riskScore);
  const variants: Variant[] = disguise(message);
  const original = await score(message);
  const risks: number[] = [];
  for (const v of variants) {
    risks.push(await score(v.text).catch(() => 0));
    onProgress(risks.length);
  }
  return { original, run: summarizeLab(variants, risks) };
}

export default function RobustnessPage() {
  const { t } = useTranslation('agents');
  usePageTitle(t('lab.title'));
  const lang = useAppStore((s) => s.lang);
  const [text, setText] = useState('');
  const [sample, setSample] = useState(false);
  const [state, setState] = useState<State>({ stage: 'idle' });
  const inputId = useId();

  const start = async () => {
    const message = text.trim();
    if (!message) return;
    setState({ stage: 'running', done: 0 });
    try {
      const { original, run } = await runLab(message, lang, (done) =>
        setState({ stage: 'running', done }),
      );
      setState({ stage: 'done', original, run });
    } catch {
      setState({ stage: 'failed' });
    }
  };

  return (
    <section className="mx-auto w-full max-w-4xl px-4 pt-8 sm:px-6 lg:pt-12">
      <Link
        to="/case"
        className={buttonVariants({ variant: 'ghost', size: 'sm', className: '-ml-2' })}
      >
        <ArrowLeft aria-hidden />
        {t('allCases')}
      </Link>
      <div className="mt-3">
        <PageTitle>{t('lab.title')}</PageTitle>
      </div>
      <p className="mt-2 max-w-2xl text-text-2">{t('lab.intro')}</p>

      <form
        className="surface mt-5 flex flex-col gap-3 p-4 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          void start();
        }}
      >
        <label htmlFor={inputId} className="font-medium">
          {t('lab.label')}
        </label>
        <textarea
          id={inputId}
          value={text}
          maxLength={MAX_INPUT}
          onChange={(e) => {
            setText(e.target.value);
            setSample(false);
          }}
          className="min-h-28 w-full resize-y rounded-card border border-input bg-surface-2 p-3.5 text-base text-text outline-none focus-visible:outline-2 focus-visible:outline-brand"
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" size="lg" disabled={!text.trim() || state.stage === 'running'}>
            <Shuffle aria-hidden />
            {t('lab.run')}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setText(LAB_SAMPLE);
              setSample(true);
            }}
          >
            <FlaskConical aria-hidden />
            {t('lab.useSample')}
          </Button>
          {sample && <SampleBadge />}
        </div>
        <p className="text-sm text-text-2">{t('lab.privacy')}</p>
      </form>

      <div className="mt-5" aria-live="polite">
        {state.stage === 'running' && (
          <p role="status" className="flex items-center gap-2 text-text-2">
            <LoaderCircle className="size-4 animate-spin text-brand" aria-hidden />
            {t('lab.progress', { done: state.done, total: 30 })}
          </p>
        )}
        {state.stage === 'failed' && <p className="text-text-2">{t('lab.failed')}</p>}
        {state.stage === 'done' && <Results original={state.original} run={state.run} />}
      </div>
    </section>
  );
}

function Results({ original, run }: { original: number; run: LabRun }) {
  const { t } = useTranslation('agents');
  const pct = Math.round(run.rate * 100);
  return (
    <div className="flex flex-col gap-4" data-testid="lab-results">
      <div className="surface p-4 sm:p-6">
        <p className="text-4xl font-semibold tabular-nums">{pct}%</p>
        <p className="mt-1 text-text">
          {t('lab.caught', { caught: run.caught, total: run.total })}
        </p>
        <p className="mt-1 text-sm text-text-2">
          {t('lab.original', { score: Math.round(original) })}
        </p>
        {original < 40 && <p className="mt-2 text-sm text-text">{t('lab.originalLow')}</p>}
        <div className="mt-4 flex h-14 items-end gap-0.5" aria-hidden>
          {run.variants.map((v) => (
            <span
              key={v.id}
              className="flex-1 rounded-t-sm"
              style={{
                height: `${Math.max(6, v.risk)}%`,
                background: TONE_COLOR[riskTone(v.risk)],
              }}
            />
          ))}
        </div>
      </div>

      <div className="surface p-4 sm:p-6">
        <h2 className="text-sm font-medium tracking-wide text-text-2 uppercase">
          {t('lab.missedTitle', { count: run.missed.length })}
        </h2>
        {run.missed.length === 0 ? (
          <p className="mt-3 text-text">{t('lab.noneMissed')}</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2" data-testid="lab-missed">
            {run.missed.map((v) => (
              <VariantRow key={v.id} v={v} />
            ))}
          </ul>
        )}
      </div>

      <details className="surface p-4 sm:p-6">
        <summary className="cursor-pointer font-medium">{t('lab.allTitle')}</summary>
        <ul className="mt-3 flex flex-col gap-2">
          {run.variants.map((v) => (
            <VariantRow key={v.id} v={v} />
          ))}
        </ul>
      </details>
      <p className="text-sm text-text-2">{t('lab.note')}</p>
    </div>
  );
}

function VariantRow({ v }: { v: Variant & { risk: number } }) {
  const { t } = useTranslation('agents');
  return (
    <li className="rounded-card border border-glass-border p-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="font-medium text-text">
          {t(`lab.technique.${v.technique}`)}{' '}
          <span className="text-text-2">{t('lab.strength', { n: v.strength })}</span>
        </span>
        <span className="font-mono tabular-nums" style={{ color: TONE_COLOR[riskTone(v.risk)] }}>
          {t('chat.risk', { score: Math.round(v.risk) })}
        </span>
      </div>
      <p className={cn('mt-1 font-mono text-sm break-words whitespace-pre-wrap text-text')}>
        {showInvisible(v.text)}
      </p>
    </li>
  );
}
