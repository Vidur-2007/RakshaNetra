import type { AuthenticityLevel, MediaSignal } from '@akshi/contracts';

const NOTICE_OR_HIGHER = new Set(['notice', 'warning', 'critical']);

/** SPEC_C_MEDIA.md §3.6, exactly. Pure. */
export function aggregateLevel(signals: MediaSignal[], decoded: boolean): AuthenticityLevel {
  if (!decoded) return 'not_checked';

  const aiDeclared = signals.some((s) => s.id === 'C2PA_AI_DECLARED');
  const aiHigh = signals.some((s) => s.id === 'AI_MODEL_HIGH');
  const hasOtherNoticeOrHigher = signals.some(
    (s) => s.id !== 'AI_MODEL_HIGH' && NOTICE_OR_HIGHER.has(s.level),
  );
  if (aiDeclared || (aiHigh && hasOtherNoticeOrHigher)) return 'strong_concerns';

  if (signals.some((s) => NOTICE_OR_HIGHER.has(s.level))) return 'some_concerns';

  return 'no_concerns_found';
}
