/**
 * Security checkup: eight protections against the scams this app checks for, each with where the
 * advice comes from. The person answers yes, no or not sure; the answers stay on the device. The
 * total is how many protections are on, weighted by how much each one stops: it is not a
 * measure of how safe anyone is.
 */
import { z } from 'zod';

export type CheckupItem =
  | 'email_2sv'
  | 'whatsapp_2sv'
  | 'bank_alerts'
  | 'mobile_connections'
  | 'store_apps'
  | 'saved_1930'
  | 'aadhaar_lock'
  | 'family_word';

export interface CheckupItemSpec {
  id: CheckupItem;
  /** share of the total, out of 100 */
  weight: number;
  /** where the advice comes from, shown as a "Why" link */
  source?: string;
  /** a page in this app that helps with it */
  tool?: string;
}

/** Heaviest first, the order the page asks in. Opened on 12 Dec 2026. */
export const CHECKUP_ITEMS: readonly CheckupItemSpec[] = [
  { id: 'email_2sv', weight: 20, source: 'https://support.google.com/accounts/answer/185839' },
  { id: 'whatsapp_2sv', weight: 15, source: 'https://faq.whatsapp.com/1920866721452534' },
  {
    id: 'bank_alerts',
    weight: 15,
    // RBI, customer protection: limiting liability in unauthorised electronic transactions
    source: 'https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=11040&Mode=0',
  },
  {
    id: 'mobile_connections',
    weight: 15,
    source: 'https://tafcop.sancharsaathi.gov.in/telecomUser/',
  },
  { id: 'store_apps', weight: 15, tool: '/modules/apk' },
  { id: 'saved_1930', weight: 10, source: 'https://i4c.mha.gov.in/' },
  { id: 'aadhaar_lock', weight: 5, source: 'https://uidai.gov.in/' },
  { id: 'family_word', weight: 5 },
];

export const CHECKUP_IDS = CHECKUP_ITEMS.map((i) => i.id);

export type CheckupAnswer = 'yes' | 'no' | 'unsure';

export const CheckupStateSchema = z.object({
  answers: z.partialRecord(
    z.enum(CHECKUP_IDS as [CheckupItem, ...CheckupItem[]]),
    z.enum(['yes', 'no', 'unsure']),
  ),
  updatedAt: z.string().nullable(),
});
export type CheckupState = z.infer<typeof CheckupStateSchema>;

export const EMPTY_CHECKUP: CheckupState = { answers: {}, updatedAt: null };

/** Stored answers, or an empty checkup when there are none or they do not parse. */
export function parseCheckup(raw: string | null): CheckupState {
  if (!raw) return EMPTY_CHECKUP;
  try {
    const r = CheckupStateSchema.safeParse(JSON.parse(raw));
    return r.success ? r.data : EMPTY_CHECKUP;
  } catch {
    return EMPTY_CHECKUP;
  }
}

export interface CheckupResult {
  /** 0 to 100: the weight of the protections answered "yes" */
  score: number;
  on: number;
  total: number;
  /** answered */
  answered: number;
  /** every protection not answered "yes", heaviest first */
  todo: CheckupItemSpec[];
}

export function checkupResult(answers: CheckupState['answers']): CheckupResult {
  let score = 0;
  let on = 0;
  const todo: CheckupItemSpec[] = [];
  for (const item of CHECKUP_ITEMS) {
    if (answers[item.id] === 'yes') {
      score += item.weight;
      on += 1;
    } else todo.push(item);
  }
  const answered = CHECKUP_ITEMS.filter((i) => answers[i.id] !== undefined).length;
  return { score, on, total: CHECKUP_ITEMS.length, answered, todo };
}

export function answerCheckup(
  state: CheckupState,
  id: CheckupItem,
  answer: CheckupAnswer,
  now: Date,
): CheckupState {
  return { answers: { ...state.answers, [id]: answer }, updatedAt: now.toISOString() };
}
