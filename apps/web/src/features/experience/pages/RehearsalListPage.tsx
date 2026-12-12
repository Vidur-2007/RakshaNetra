import { ArrowRight, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { RehearsalSession } from '@akshi/contracts';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { SCENARIOS, scenarioById, type Difficulty } from '../rehearsal/scenarios';
import { recentRehearsals } from '../rehearsal/store';
import { TacticIcons } from '../rehearsal/ui';
import { TiltCard } from '../ui/TiltCard';

const DIFFICULTY_TONE: Record<Difficulty, string> = {
  easy: 'text-brand border-brand/40',
  medium: 'text-risk-warn border-risk-warn/40',
  hard: 'text-risk-scam border-risk-scam/40',
};

/** /rehearsal: pick a scenario (SPEC_B_EXPERIENCE.md §5.3). */
export default function RehearsalListPage() {
  const { t } = useTranslation('experience');
  const lang = useAppStore((s) => s.lang);
  usePageTitle(t('rehearsal.title'));
  const [recent, setRecent] = useState<RehearsalSession[]>([]);

  useEffect(() => {
    let live = true;
    void recentRehearsals().then((list) => {
      if (live) setRecent(list.filter((s) => s.endedAt));
    });
    return () => {
      live = false;
    };
  }, []);

  return (
    <section aria-labelledby="page-title" className="mx-auto w-full max-w-5xl px-4 pt-8 pb-10 sm:px-6 lg:pt-14">
      <h1 id="page-title" className="enter-rise text-[2.5rem] leading-[1.05] tracking-tight sm:text-[3.25rem]">
        <span className="sr-only">{t('rehearsal.title')}</span>
        <span aria-hidden>
          {t('rehearsal.titleA')} <em className="text-brand italic">{t('rehearsal.titleEm')}</em>
        </span>
      </h1>
      <p className="enter-rise mt-3 max-w-2xl text-base text-text-2 sm:text-lg">{t('rehearsal.sub')}</p>
      <p className="mt-4 flex max-w-2xl items-start gap-2 rounded-2xl border border-glass-border bg-surface-2 px-3.5 py-2.5 text-sm text-text-2">
        <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        {t('rehearsal.simNote')}
      </p>

      <h2 className="mt-8 text-sm font-semibold tracking-wide text-text-2 uppercase">{t('rehearsal.pick')}</h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SCENARIOS.map((s) => (
          <li key={s.id}>
            <TiltCard className="h-full">
              <Link
                to={`/rehearsal/${s.id}`}
                className="group flex h-full flex-col rounded-3xl border border-glass-border bg-surface p-5 transition-colors hover:border-overlay/30 focus-visible:outline-2 focus-visible:outline-brand"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-lg font-semibold tracking-tight">{s.title[lang]}</h3>
                  <span
                    className={cn(
                      'shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium',
                      DIFFICULTY_TONE[s.difficulty],
                    )}
                  >
                    {t(`rehearsal.difficulty.${s.difficulty}`)}
                  </span>
                </div>
                <p className="mt-2 flex-1 text-sm text-text-2">{s.setup[lang]}</p>
                <TacticIcons tactics={s.tactics} className="mt-4" />
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand">
                  {t('rehearsal.start')}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
              </Link>
            </TiltCard>
          </li>
        ))}
      </ul>

      <h2 className="mt-10 text-sm font-semibold tracking-wide text-text-2 uppercase">{t('rehearsal.recent')}</h2>
      {recent.length === 0 ? (
        <p className="mt-2 text-sm text-text-2">{t('rehearsal.noRecent')}</p>
      ) : (
        <ul className="mt-3 divide-y divide-glass-border rounded-2xl border border-glass-border">
          {recent.map((r) => (
            <li key={r.id}>
              <Link
                to={`/rehearsal/${r.id}`}
                className="flex min-h-tap items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-overlay/5"
              >
                <span className="font-medium">{scenarioById(r.scenario).title[lang]}</span>
                <span className={cn('text-xs', r.outcome === 'gave_in' ? 'text-risk-scam' : 'text-text-2')}>
                  {t(`rehearsal.outcome.${r.outcome}`)} ·{' '}
                  {new Date(r.startedAt).toLocaleDateString(lang === 'en' ? 'en-IN' : `${lang}-IN`)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
