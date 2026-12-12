import { ArrowRight, Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { NumberTicker } from '../ui/NumberTicker';
import { loadPreparednessFacts, scorePreparedness, type Preparedness } from './preparedness';

/** Dashboard and /guardian card: how prepared you are, and the steps that raise it. */
export function PreparednessCard({ className }: { className?: string }) {
  const { t } = useTranslation('experience');
  const hasContact = useAppStore((s) => !!s.trustedContact?.phone);
  const [prep, setPrep] = useState<Preparedness | null>(null);

  useEffect(() => {
    let live = true;
    void loadPreparednessFacts(hasContact).then((facts) => {
      if (live) setPrep(scorePreparedness(facts));
    });
    return () => {
      live = false;
    };
  }, [hasContact]);

  const score = prep?.score ?? 0;
  return (
    <section aria-labelledby="prep-title" className={cn('rounded-3xl border border-glass-border bg-surface p-5 sm:p-6', className)}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="prep-title" className="text-lg font-semibold tracking-tight">
            {t('prep.title')}
          </h2>
          <p className="mt-1 max-w-md text-sm text-text-2">{t('prep.sub')}</p>
        </div>
        <p className="font-mono" aria-live="polite">
          <span className="text-4xl text-text">{prep ? <NumberTicker value={score} /> : '–'}</span>
          <span className="text-text-2">/100</span>
        </p>
      </div>
      <div
        role="meter"
        aria-label={t('prep.title')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={score}
        className="mt-4 h-2 overflow-hidden rounded-full bg-overlay/10"
      >
        <div className="h-full rounded-full bg-brand transition-[width] duration-700" style={{ width: `${score}%` }} />
      </div>
      <ul className="mt-4 grid gap-1.5 sm:grid-cols-2">
        {(prep?.steps ?? []).map((s) => (
          <li key={s.id}>
            {s.done ? (
              <span className="flex min-h-tap items-center gap-2 rounded-xl px-3 text-sm text-text-2">
                <Check className="size-4 text-brand" aria-hidden />
                <span className="flex-1">{t(`prep.step.${s.id}`)}</span>
                <span className="sr-only">{t('prep.done')}</span>
              </span>
            ) : (
              <Link
                to={s.to}
                className="flex min-h-tap items-center gap-2 rounded-xl border border-glass-border px-3 text-sm hover:border-overlay/30"
              >
                <span className="font-mono text-xs text-brand">+{s.points}</span>
                <span className="flex-1">{t(`prep.step.${s.id}`)}</span>
                <ArrowRight className="size-4 text-text-2" aria-hidden />
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
