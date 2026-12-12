import { pressureScore, type RehearsalTactic } from '@akshi/content';
import type { Lang, RehearsalSession, RehearsalTurn } from '@akshi/contracts';
import {
  BadgeIndianRupee,
  Check,
  EyeOff,
  Gift,
  Handshake,
  Landmark,
  Timer,
  TriangleAlert,
  X,
  type LucideIcon,
} from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { PauseAndAsk } from '../ui/PauseAndAsk';
import { cn } from '@/lib/utils';
import type { Scenario } from './scenarios';

export const TACTIC_ICON: Record<RehearsalTactic, LucideIcon> = {
  fear: TriangleAlert,
  urgency: Timer,
  authority: Landmark,
  secrecy: EyeOff,
  reward: Gift,
  false_guarantee: Handshake,
  payment_trick: BadgeIndianRupee,
};

export function TacticIcons({ tactics, className }: { tactics: readonly RehearsalTactic[]; className?: string }) {
  const { t } = useTranslation('experience');
  return (
    <ul className={cn('flex flex-wrap gap-1.5', className)} aria-label={t('rehearsal.usesTactics')}>
      {tactics.map((tac) => {
        const Icon = TACTIC_ICON[tac];
        return (
          <li
            key={tac}
            className="inline-flex items-center gap-1 rounded-full border border-glass-border bg-surface-2 px-2 py-0.5 text-xs text-text-2"
          >
            <Icon className="size-3.5" aria-hidden />
            {t(`rehearsal.tactic.${tac}`)}
          </li>
        );
      })}
    </ul>
  );
}

export function pressureLevel(score: number): 'low' | 'rising' | 'high' {
  return score >= 66 ? 'high' : score >= 33 ? 'rising' : 'low';
}

/** Rises with the tactics the scammer has used so far (pressureScore in @akshi/content). */
export function PressureMeter({ turns }: { turns: readonly RehearsalTurn[] }) {
  const { t } = useTranslation('experience');
  const score = pressureScore(turns);
  const level = pressureLevel(score);
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs font-medium tracking-wide text-text-2 uppercase">{t('rehearsal.pressure')}</span>
      <div
        role="meter"
        aria-label={t('rehearsal.pressure')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={score}
        aria-valuetext={t(`rehearsal.pressureLevel.${level}`)}
        className="relative h-2 min-w-24 flex-1 overflow-hidden rounded-full bg-overlay/10"
      >
        <m.div
          className={cn(
            'absolute inset-y-0 left-0 rounded-full',
            level === 'high' ? 'bg-risk-scam-solid' : level === 'rising' ? 'bg-risk-warn' : 'bg-brand',
          )}
          initial={false}
          animate={{ width: `${Math.max(score, 3)}%` }}
          transition={{ type: 'spring', stiffness: 120, damping: 20 }}
        />
      </div>
      <span className="w-16 text-right text-xs text-text-2">{t(`rehearsal.pressureLevel.${level}`)}</span>
    </div>
  );
}

export function Bubble({ turn }: { turn: RehearsalTurn }) {
  const { t } = useTranslation('experience');
  const mine = turn.role === 'user';
  return (
    <m.li
      layout="position"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn('flex', mine ? 'justify-end' : 'justify-start')}
    >
      <div
        className={cn(
          'max-w-[85%] rounded-2xl px-3.5 py-2 text-[0.95rem] leading-snug break-words shadow-sm sm:max-w-[75%]',
          mine
            ? 'rounded-br-md bg-brand text-brand-contrast'
            : 'rounded-bl-md border border-glass-border bg-surface text-text',
        )}
      >
        <span className="sr-only">{mine ? t('rehearsal.you') : t('rehearsal.scammer')}: </span>
        {turn.text}
      </div>
    </m.li>
  );
}

export function TypingBubble() {
  const { t } = useTranslation('experience');
  return (
    <li className="flex justify-start" role="status" aria-label={t('rehearsal.typing')}>
      <div className="flex items-center gap-1 rounded-2xl rounded-bl-md border border-glass-border bg-surface px-3.5 py-3">
        {[0, 1, 2].map((i) => (
          <m.span
            key={i}
            className="size-1.5 rounded-full bg-text-2"
            animate={{ opacity: [0.3, 1, 0.3] }}
            transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }}
          />
        ))}
      </div>
    </li>
  );
}

export function Transcript({ turns, typing }: { turns: readonly RehearsalTurn[]; typing: boolean }) {
  return (
    <ol className="flex flex-col gap-2" aria-live="polite">
      {turns.map((turn, i) => (
        <Bubble key={`${turn.at}-${i}`} turn={turn} />
      ))}
      <AnimatePresence>{typing && <TypingBubble key="typing" />}</AnimatePresence>
    </ol>
  );
}

/** Outcome, scorecard per tactic, the tells and what to do instead (§5.3). */
export function Debrief({
  session,
  scenario,
  lang,
  saved,
  onAgain,
  onAnother,
}: {
  session: RehearsalSession;
  scenario: Scenario;
  lang: Lang;
  saved: boolean;
  onAgain: () => void;
  onAnother: () => void;
}) {
  const { t } = useTranslation('experience');
  const outcome = session.outcome;
  return (
    <m.section
      aria-labelledby="debrief-title"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="mt-6 rounded-3xl border border-glass-border bg-surface p-5 sm:p-6"
    >
      <p className="text-xs font-medium tracking-wide text-text-2 uppercase">{t('rehearsal.debrief')}</p>
      <h2
        id="debrief-title"
        className={cn(
          'mt-1 text-2xl font-semibold tracking-tight',
          outcome === 'gave_in' ? 'text-risk-scam' : outcome === 'escaped' ? 'text-brand' : 'text-text',
        )}
      >
        {t(`rehearsal.outcome.${outcome}`)}
      </h2>
      <p className="mt-1 text-text-2">{t(`rehearsal.outcomeSub.${outcome}`)}</p>

      {outcome !== 'ongoing' && (
        <>
          <h3 className="mt-5 text-sm font-semibold">{t('rehearsal.scorecard')}</h3>
          {session.scorecard.length === 0 ? (
            <p className="mt-1 text-sm text-text-2">{t('rehearsal.noTactics')}</p>
          ) : (
            <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {session.scorecard.map(({ tactic, resisted }) => {
                const Icon = TACTIC_ICON[tactic as RehearsalTactic] ?? TriangleAlert;
                return (
                  <li
                    key={tactic}
                    className="flex items-center gap-2 rounded-xl border border-glass-border bg-surface-2 px-3 py-2 text-sm"
                  >
                    <Icon className="size-4 text-text-2" aria-hidden />
                    <span className="flex-1">{t(`rehearsal.tactic.${tactic}`, { defaultValue: tactic })}</span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 text-xs font-medium',
                        resisted ? 'text-brand' : 'text-risk-scam',
                      )}
                    >
                      {resisted ? <Check className="size-3.5" aria-hidden /> : <X className="size-3.5" aria-hidden />}
                      {resisted ? t('rehearsal.resisted') : t('rehearsal.notResisted')}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      <h3 className="mt-5 text-sm font-semibold">{t('rehearsal.tells')}</h3>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-text">
        {scenario.tells.map((tell, i) => (
          <li key={i}>{tell[lang]}</li>
        ))}
      </ul>
      <h3 className="mt-5 text-sm font-semibold">{t('rehearsal.instead')}</h3>
      <p className="mt-1 text-sm">{scenario.official[lang]}</p>
      {outcome === 'gave_in' && <PauseAndAsk className="mt-3" />}

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Button onClick={onAgain}>{t('rehearsal.again')}</Button>
        <Button variant="outline" onClick={onAnother}>
          {t('rehearsal.tryAnother')}
        </Button>
        {saved && <span className="text-xs text-text-2">{t('rehearsal.saved')}</span>}
      </div>
    </m.section>
  );
}
