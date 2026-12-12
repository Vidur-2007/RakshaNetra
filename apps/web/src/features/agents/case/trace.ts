/** The agent trace of a case, kept in this browser beside the case (key `trace:<caseId>`). */
import { TraceSchema, type TraceEntry } from '@akshi/agents';
import { safeLocalStorage } from '@/lib/safeStorage';

export const traceKey = (caseId: string) => `trace:${caseId}`;

export function readTrace(caseId: string): TraceEntry[] {
  try {
    const parsed = TraceSchema.safeParse(
      JSON.parse(safeLocalStorage.getItem(traceKey(caseId)) ?? '[]'),
    );
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export function saveTrace(caseId: string, entries: readonly TraceEntry[]): void {
  safeLocalStorage.setItem(traceKey(caseId), JSON.stringify(entries));
}
