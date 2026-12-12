/**
 * Preparedness (SPEC_B_EXPERIENCE.md §7): 0-100 from facts on this device. It says how ready the
 * user is to handle a scam attempt, never how risky or safe they are, and every step that raises
 * it is shown.
 */
import { db } from '@/lib/db';
import { isSampleCheck } from '@/lib/sampleHistory';
import { getSafeWord } from './guardian';

export interface PreparednessFacts {
  guardianContact: boolean;
  safeWord: boolean;
  rehearsalEscaped: boolean;
  checkDone: boolean;
  blocklistUsed: boolean;
}

export type StepId = keyof PreparednessFacts;

export const STEPS: readonly { id: StepId; points: number; to: string }[] = [
  { id: 'guardianContact', points: 25, to: '/guardian' },
  { id: 'safeWord', points: 25, to: '/guardian' },
  { id: 'rehearsalEscaped', points: 20, to: '/rehearsal' },
  { id: 'checkDone', points: 15, to: '/check' },
  { id: 'blocklistUsed', points: 15, to: '/dashboard' },
];

export interface Preparedness {
  score: number;
  steps: { id: StepId; points: number; to: string; done: boolean }[];
}

export function scorePreparedness(facts: PreparednessFacts): Preparedness {
  const steps = STEPS.map((s) => ({ ...s, done: facts[s.id] }));
  return { score: steps.reduce((a, s) => a + (s.done ? s.points : 0), 0), steps };
}

async function safely<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch {
    return fallback;
  }
}

/** Read the facts. The guardian contact comes from the kit store, so the caller passes it in. */
export async function loadPreparednessFacts(guardianContact: boolean): Promise<PreparednessFacts> {
  const [safeWord, escaped, checks, blocked] = await Promise.all([
    getSafeWord().then(Boolean),
    safely(() => db.rehearsals.where('outcome').equals('escaped').count(), 0),
    safely(async () => (await db.scans.toCollection().primaryKeys()).filter((id) => !isSampleCheck(String(id))).length, 0),
    safely(() => db.blocklist.count(), 0),
  ]);
  return {
    guardianContact,
    safeWord,
    rehearsalEscaped: escaped > 0,
    checkDone: checks > 0,
    blocklistUsed: blocked > 0,
  };
}
