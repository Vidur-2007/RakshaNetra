/** The case as a printable report; the browser's print dialog saves it as a PDF. */
import type { CaseFile } from '@akshi/contracts';
import { ArrowLeft, Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { Button, buttonVariants } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { mediaMissing } from './Timeline';
import { findingText, formatBytes, formatTime, shownSteps, stepMs, type CaseStage } from './view';
import '@/styles/print.css';

// long parts are a <div>: print.css keeps every <section> on one page
const th = 'py-2 pr-3 text-left align-bottom font-medium';
const td = 'py-2 pr-3 align-top';
const h2 = 'text-lg font-semibold';

/** "Download report" opens the dialog by itself, once, when the fonts are there. */
function usePrintOnArrival(): void {
  const asked = (useLocation().state as { printNow?: unknown } | null)?.printNow === true;
  useEffect(() => {
    if (!asked) return;
    let alive = true;
    void (document.fonts?.ready ?? Promise.resolve()).then(() => {
      if (!alive) return;
      // a reload of this page must not open the dialog again
      window.history.replaceState({ ...window.history.state, usr: null }, '');
      window.print();
    });
    return () => {
      alive = false;
    };
  }, [asked]);
}

export function PrintReport({ c, stage }: { c: CaseFile; stage: CaseStage }) {
  const { t, i18n } = useTranslation('agents');
  const lang = useAppStore((s) => s.lang);
  const [generatedAt] = useState(() => new Date().toISOString());
  usePrintOnArrival();

  const steps = shownSteps(c);
  const withFindings = steps.filter((s) => s.findings.length > 0);
  const { phones, upiIds, domains, emails } = c.entities;
  const entities = [...phones, ...upiIds, ...domains, ...emails];
  const result =
    stage === 'decided'
      ? [
          t(`verdict.${c.verdict}`, { ns: 'translation' }),
          t('riskOutOf', { score: Math.round(c.riskScore) }),
          t('confidence', { pct: Math.round(c.confidence * 100) }),
        ].join(' · ')
      : t(`stage.${stage}`);
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-6 pb-16 sm:px-6">
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/case/${encodeURIComponent(c.id)}`}
          className={buttonVariants({ variant: 'ghost', className: '-ml-2' })}
        >
          <ArrowLeft aria-hidden />
          {t('report.back')}
        </Link>
        <Button size="lg" onClick={() => window.print()}>
          <Printer aria-hidden />
          {t('actions.report')}
        </Button>
      </div>

      <article className="print-sheet">
        <div className="surface flex flex-col gap-6 p-5 sm:p-8">
          <header>
            <h1 className="text-xl font-semibold sm:text-2xl">{t('report.title')}</h1>
            <p className="mt-1 break-words">{c.title}</p>
            <p className="mt-1 text-sm text-text-2">
              {t('report.caseId')}: <span className="font-mono break-all">{c.id}</span>
            </p>
            <p className="text-sm text-text-2">
              {t('report.checkedAt', { date: formatTime(c.createdAt, lang) })} ·{' '}
              {t('report.generatedAt', { date: formatTime(generatedAt, lang) })}
            </p>
            {c.sample && <p className="mt-2 font-semibold">{t('report.sampleNotice')}</p>}
          </header>

          <section>
            <h2 className={h2}>{t('report.result')}</h2>
            <p className="mt-2 font-semibold">{result}</p>
            {c.summary && (
              <p className="mt-1">
                {c.summary}
                {c.aiSummaryUsed && ` (${t('aiSummary')})`}
              </p>
            )}
            <p className="mt-2 text-sm text-text-2">{t('report.disclaimer')}</p>
          </section>

          <section>
            <h2 className={h2}>{t('evidence.title')}</h2>
            <p className="mt-1 text-sm text-text-2">{t('evidence.hint')}</p>
            <ul className="mt-3 flex flex-col gap-3">
              {c.inputs.map((e) => (
                <li key={e.id} className="break-inside-avoid border-t border-glass-border pt-3">
                  <p className="font-medium break-words">{e.label}</p>
                  <p className="text-sm text-text-2">
                    {t(`kind.${e.kind}`)} · {formatBytes(e.sizeBytes)} ·{' '}
                    {formatTime(e.capturedAt, lang)}
                  </p>
                  <p className="text-sm">
                    SHA-256: <span className="font-mono break-all">{e.sha256}</span>
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <div>
            <h2 className={h2}>{t('timeline.title')}</h2>
            <div className="overflow-x-auto">
              <table className="mt-2 w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-glass-border text-text-2">
                    <th className={th}>{t('report.agent')}</th>
                    <th className={th}>{t('report.status')}</th>
                    <th className={th}>{t('risk')}</th>
                    <th className={th}>{t('report.outcome')}</th>
                  </tr>
                </thead>
                <tbody>
                  {steps.map((s) => {
                    const ms = stepMs(s);
                    const missing = mediaMissing(c, s.agent);
                    return (
                      <tr key={s.id} className="border-b border-glass-border">
                        <td className={td}>{t(`agent.${s.agent}`)}</td>
                        <td className={td}>
                          {t(`status.${s.status}`)}
                          {ms !== null && (
                            <span className="block font-mono whitespace-nowrap">
                              {t('seconds', { s: (ms / 1000).toFixed(2) })}
                            </span>
                          )}
                        </td>
                        <td className={`${td} font-mono`}>
                          {s.riskScore === null ? '–' : Math.round(s.riskScore)}
                        </td>
                        <td className={td} lang={lang === 'en' || missing ? undefined : 'en'}>
                          {missing ? t('notOnBranch') : s.summary}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h2 className={h2}>{t('report.findings')}</h2>
            {!withFindings.length && <p className="mt-2 text-text-2">{t('noFindings')}</p>}
            {withFindings.map((s) => (
              <div key={s.id} className="mt-3">
                <h3 className="font-medium">{t(`agent.${s.agent}`)}</h3>
                <ul className="mt-1 list-disc pl-5 text-sm">
                  {s.findings.map((f) => {
                    const text = findingText(f, lang, i18n);
                    return (
                      <li key={`${f.id}:${f.title}`} className="mt-1">
                        <strong>{t(`level.${f.level}`)}:</strong>{' '}
                        <span lang={text.lang}>
                          {text.title}
                          {text.detail && <span className="text-text-2">. {text.detail}</span>}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            {c.links.some((l) => l.safeBrowsing.checked) && (
              <p className="mt-3 text-sm text-text-2">
                <span lang="en">Advisory provided by Google</span>. {t('link.notPerfect')}
              </p>
            )}
          </div>

          {entities.length > 0 && (
            <section>
              <h2 className={h2}>{t('report.entities')}</h2>
              <p className="mt-2 font-mono text-sm break-all">{entities.join(', ')}</p>
            </section>
          )}
        </div>
      </article>
    </div>
  );
}
