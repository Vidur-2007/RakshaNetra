/** Saved rehearsals in db.rehearsals. Storage can be unavailable (private mode): never throw. */
import { RehearsalSessionSchema, type RehearsalSession } from '@akshi/contracts';
import { db } from '@/lib/db';

export async function saveRehearsal(session: RehearsalSession): Promise<boolean> {
  try {
    await db.rehearsals.put(RehearsalSessionSchema.parse(session));
    return true;
  } catch {
    return false;
  }
}

export async function getRehearsal(id: string): Promise<RehearsalSession | null> {
  try {
    const rec = await db.rehearsals.get(id);
    const parsed = RehearsalSessionSchema.safeParse(rec);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function recentRehearsals(limit = 6): Promise<RehearsalSession[]> {
  try {
    return await db.rehearsals.orderBy('startedAt').reverse().limit(limit).toArray();
  } catch {
    return [];
  }
}
