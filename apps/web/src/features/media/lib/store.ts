import type { MediaReport } from '@akshi/contracts';
import { db } from '@/lib/db';

export async function saveMediaReport(report: MediaReport): Promise<void> {
  await db.mediaReports.put(report);
}

export function getMediaReport(id: string): Promise<MediaReport | undefined> {
  return db.mediaReports.get(id);
}

/** Keeps the original file so the image can still be shown on `/media/:id` and re-verified. */
export async function saveMediaEvidenceBlob(evidenceId: string, blob: Blob): Promise<void> {
  await db.evidenceBlobs.put({ id: evidenceId, caseId: null, blob });
}

export async function getMediaEvidenceBlob(evidenceId: string): Promise<Blob | undefined> {
  return (await db.evidenceBlobs.get(evidenceId))?.blob;
}
