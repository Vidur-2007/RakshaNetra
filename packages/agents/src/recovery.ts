/**
 * Recovery tracker: what to do after money is lost to a scam, in order, with the time each step
 * should be done by (counted from when the money left). Pure: the page stores the state.
 * Every step cites where its deadline comes from.
 */
import { z } from 'zod';

export type RecoveryStepId =
  | 'call_1930'
  | 'tell_bank'
  | 'file_complaint'
  | 'secure_accounts'
  | 'report_number'
  | 'follow_up_bank'
  | 'ombudsman';

export interface RecoveryStep {
  id: RecoveryStepId;
  /** hours after the money left; null for no deadline */
  dueHours: number | null;
  /** hours after the money left before this step makes sense; 0 for at once */
  fromHours: number;
  source: string;
}

/**
 * Deadlines: 1930 in the "golden hour" (the earlier the report, the likelier a hold on the money);
 * the bank within 3 working days for zero liability (RBI, 6 July 2017, about 72 hours here);
 * the RBI Ombudsman when the bank has not answered in 30 days (RB-IOS 2021).
 */
export const RECOVERY_STEPS: readonly RecoveryStep[] = [
  { id: 'call_1930', dueHours: 1, fromHours: 0, source: 'https://cybercrime.gov.in/' },
  {
    id: 'tell_bank',
    dueHours: 72,
    fromHours: 0,
    source: 'https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=11040&Mode=0',
  },
  { id: 'file_complaint', dueHours: 24, fromHours: 0, source: 'https://cybercrime.gov.in/' },
  { id: 'secure_accounts', dueHours: 24, fromHours: 0, source: 'https://cybercrime.gov.in/' },
  {
    id: 'report_number',
    dueHours: null,
    fromHours: 0,
    source: 'https://sancharsaathi.gov.in/sfc/',
  },
  {
    id: 'follow_up_bank',
    dueHours: 24 * 10,
    fromHours: 24 * 3,
    source: 'https://cybercrime.gov.in/',
  },
  { id: 'ombudsman', dueHours: null, fromHours: 24 * 30, source: 'https://cms.rbi.org.in/' },
];

const IsoDate = z.string().datetime({ offset: true });

export const RecoveryStateSchema = z.object({
  /** when the money left, ISO */
  lostAt: IsoDate.nullable(),
  /** complaint acknowledgement number from cybercrime.gov.in or 1930, as typed */
  ackNumber: z.string().max(40).default(''),
  /** step → when it was marked done, ISO */
  done: z.record(z.string(), IsoDate).default({}),
});
export type RecoveryState = z.infer<typeof RecoveryStateSchema>;

export const EMPTY_RECOVERY: RecoveryState = { lostAt: null, ackNumber: '', done: {} };

/** Reads stored state; anything invalid gives an empty tracker. */
export function parseRecovery(raw: string | null): RecoveryState {
  if (!raw) return EMPTY_RECOVERY;
  try {
    const r = RecoveryStateSchema.safeParse(JSON.parse(raw));
    return r.success ? r.data : EMPTY_RECOVERY;
  } catch {
    return EMPTY_RECOVERY;
  }
}

export type StepStatus = 'done' | 'overdue' | 'due' | 'later' | 'open';

export interface StepView extends RecoveryStep {
  status: StepStatus;
  doneAt: string | null;
  /** ISO, when a deadline and the loss time are known */
  dueAt: string | null;
  /** ISO, for steps that start later (follow-up, ombudsman) */
  startsAt: string | null;
}

const HOUR = 3_600_000;

/** Each step with its status at `now`, in the order to do them (open overdue steps first). */
export function recoverySteps(state: RecoveryState, now: Date): StepView[] {
  const lost = state.lostAt ? Date.parse(state.lostAt) : null;
  const views = RECOVERY_STEPS.map((s): StepView => {
    const doneAt = state.done[s.id] ?? null;
    const dueAt = lost !== null && s.dueHours !== null ? lost + s.dueHours * HOUR : null;
    const startsAt = lost !== null && s.fromHours > 0 ? lost + s.fromHours * HOUR : null;
    const status: StepStatus = doneAt
      ? 'done'
      : startsAt !== null && now.getTime() < startsAt
        ? 'later'
        : dueAt === null
          ? 'open'
          : now.getTime() > dueAt
            ? 'overdue'
            : 'due';
    return {
      ...s,
      status,
      doneAt,
      dueAt: dueAt === null ? null : new Date(dueAt).toISOString(),
      startsAt: startsAt === null ? null : new Date(startsAt).toISOString(),
    };
  });
  const rank: Record<StepStatus, number> = { overdue: 0, due: 1, open: 2, later: 3, done: 4 };
  return views
    .map((v, i) => ({ v, i }))
    .sort((a, b) => rank[a.v.status] - rank[b.v.status] || a.i - b.i)
    .map(({ v }) => v);
}

/** Marks a step done at `now`, or not done. */
export function toggleStep(state: RecoveryState, id: RecoveryStepId, now: Date): RecoveryState {
  const done = { ...state.done };
  if (done[id]) delete done[id];
  else done[id] = now.toISOString();
  return { ...state, done };
}
