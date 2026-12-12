/**
 * /case/recovery: after money is lost, the steps to take, in order, with the time each is due
 * (counted from when the money left). Kept on this device in safeStorage; nothing is sent.
 */
import {
  parseRecovery,
  recoverySteps,
  toggleStep,
  EMPTY_RECOVERY,
  type RecoveryState,
  type StepView,
} from '@akshi/agents';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button, buttonVariants } from '@/components/ui/button';
import { usePageTitle } from '@/hooks/usePageTitle';
import { safeLocalStorage } from '@/lib/safeStorage';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { Chip, PageTitle } from '../case/ui';
import { formatTime } from '../case/view';

export const RECOVERY_KEY = 'agents.recovery';

/** ISO → the value a datetime-local input takes, in local time */
function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const STATUS_COLOR: Record<StepView['status'], string | undefined> = {
  overdue: 'var(--risk-scam)',
  due: 'var(--risk-warn)',
  open: undefined,
  later: undefined,
  done: undefined,
};

export default function RecoveryPage() {
  const { t } = useTranslation('agents');
  usePageTitle(t('recovery.title'));
  const lang = useAppStore((s) => s.lang);
  const [state, setState] = useState<RecoveryState>(() =>
    parseRecovery(safeLocalStorage.getItem(RECOVERY_KEY)),
  );
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const save = (next: RecoveryState) => {
    setState(next);
    safeLocalStorage.setItem(RECOVERY_KEY, JSON.stringify(next));
  };

  const steps = recoverySteps(state, now);

  return (
    <section className="mx-auto w-full max-w-3xl px-4 pt-8 sm:px-6 lg:pt-12">
      <Link
        to="/case"
        className={buttonVariants({ variant: 'ghost', size: 'sm', className: '-ml-2' })}
      >
        <ArrowLeft aria-hidden />
        {t('allCases')}
      </Link>
      <div className="mt-3">
        <PageTitle>{t('recovery.title')}</PageTitle>
      </div>
      <p className="mt-2 max-w-2xl text-text-2">{t('recovery.intro')}</p>

      <div className="surface mt-5 flex flex-col gap-4 p-4 sm:p-6">
        <label className="flex flex-col gap-1.5 text-sm text-text">
          {t('recovery.lostAt')}
          <input
            type="datetime-local"
            value={toLocalInput(state.lostAt)}
            onChange={(e) => {
              const d = e.target.value ? new Date(e.target.value) : null;
              save({
                ...state,
                lostAt: d && !Number.isNaN(d.getTime()) ? d.toISOString() : null,
              });
            }}
            className="min-h-11 w-full rounded-card border border-input bg-surface-2 px-3.5 text-base text-text outline-none focus-visible:outline-2 focus-visible:outline-brand"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm text-text">
          {t('recovery.ack')}
          <input
            type="text"
            maxLength={40}
            value={state.ackNumber}
            onChange={(e) => save({ ...state, ackNumber: e.target.value })}
            className="min-h-11 w-full rounded-card border border-input bg-surface-2 px-3.5 font-mono text-base text-text outline-none focus-visible:outline-2 focus-visible:outline-brand"
          />
        </label>
        <p className="text-sm text-text-2">{t('recovery.privacy')}</p>
      </div>

      <ol className="mt-5 flex flex-col gap-3" data-testid="recovery-steps">
        {steps.map((s) => (
          <li
            key={s.id}
            data-step={s.id}
            className={cn('surface flex gap-3 p-4', s.status === 'done' && 'opacity-70')}
          >
            <input
              type="checkbox"
              checked={s.status === 'done'}
              onChange={() => save(toggleStep(state, s.id, new Date()))}
              aria-label={t(`recovery.steps.${s.id}.title`)}
              className="mt-1 size-5 shrink-0 accent-brand"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className={cn('font-medium text-text', s.status === 'done' && 'line-through')}>
                  {t(`recovery.steps.${s.id}.title`)}
                </p>
                <Chip color={STATUS_COLOR[s.status]}>{t(`recovery.status.${s.status}`)}</Chip>
              </div>
              <p className="mt-0.5 text-sm text-text-2">{t(`recovery.steps.${s.id}.detail`)}</p>
              <p className="mt-1 text-xs text-text-2">
                {s.doneAt
                  ? t('recovery.doneAt', { time: formatTime(s.doneAt, lang) })
                  : s.startsAt && s.status === 'later'
                    ? t('recovery.startsAt', { time: formatTime(s.startsAt, lang) })
                    : s.dueAt
                      ? t('recovery.dueAt', { time: formatTime(s.dueAt, lang) })
                      : null}
              </p>
              <a
                href={s.source}
                target="_blank"
                rel="noreferrer"
                className="mt-0.5 inline-block text-sm text-brand underline underline-offset-2"
                aria-label={t('source.whyLabel')}
              >
                {t('source.why')}
              </a>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-5">
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            safeLocalStorage.removeItem(RECOVERY_KEY);
            setState(EMPTY_RECOVERY);
          }}
        >
          <Trash2 aria-hidden />
          {t('recovery.clear')}
        </Button>
      </div>
    </section>
  );
}
