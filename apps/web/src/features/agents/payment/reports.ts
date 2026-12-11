/**
 * Finished payment checks: db.paymentReports, with a copy in memory for private windows. The
 * picture itself is kept only in memory, for "Add to a case"; it is gone after a reload.
 */
import type { PaymentScreenshotReport } from '@akshi/contracts';
import { useEffect, useState } from 'react';

const loadDb = async () => (await import('@/lib/db')).db;

const reports = new Map<string, PaymentScreenshotReport>();
const pictures = new Map<string, File>();

const EARLIER = 5;

export async function keepReport(report: PaymentScreenshotReport, picture: File): Promise<void> {
  reports.set(report.id, report);
  pictures.set(report.id, picture);
  try {
    await (await loadDb()).paymentReports.put(report);
  } catch {
    /* memory copy only */
  }
}

/** The checked picture, while this tab still has it. */
export const pictureOf = (reportId: string): File | null => pictures.get(reportId) ?? null;

export type ReportLoad =
  { state: 'loading' } | { state: 'missing' } | { state: 'ready'; report: PaymentScreenshotReport };

export function useReport(id: string): ReportLoad {
  const [stored, setStored] = useState<{ id: string; report: PaymentScreenshotReport | null }>();
  useEffect(() => {
    if (reports.has(id)) return;
    let alive = true;
    void loadDb()
      .then((db) => db.paymentReports.get(id))
      .catch(() => undefined)
      .then((report) => alive && setStored({ id, report: report ?? null }));
    return () => {
      alive = false;
    };
  }, [id]);
  const report = reports.get(id) ?? (stored?.id === id ? stored.report : undefined);
  if (report === undefined) return { state: 'loading' };
  return report ? { state: 'ready', report } : { state: 'missing' };
}

/** The newest checks of this device; empty until storage has answered. */
export function useEarlierReports(): PaymentScreenshotReport[] {
  const [list, setList] = useState<PaymentScreenshotReport[]>([]);
  useEffect(() => {
    let alive = true;
    void loadDb()
      .then((db) => db.paymentReports.orderBy('createdAt').reverse().limit(EARLIER).toArray())
      .catch((): PaymentScreenshotReport[] => [])
      .then((stored) => {
        if (!alive) return;
        const all = new Map([...stored, ...reports.values()].map((r) => [r.id, r]));
        setList(
          [...all.values()]
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .slice(0, EARLIER),
        );
      });
    return () => {
      alive = false;
    };
  }, []);
  return list;
}

/** Tests only. */
export function resetReports(): void {
  reports.clear();
  pictures.clear();
}
