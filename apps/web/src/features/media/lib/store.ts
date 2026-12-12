import type { MediaReport, VoiceReport } from '@akshi/contracts';
import { db } from '@/lib/db';

export async function saveMediaReport(report: MediaReport): Promise<void> {
  await db.mediaReports.put(report);
}

export function getMediaReport(id: string): Promise<MediaReport | undefined> {
  return db.mediaReports.get(id);
}

export async function saveVoiceReport(report: VoiceReport): Promise<void> {
  await db.voiceReports.put(report);
}

export function getVoiceReport(id: string): Promise<VoiceReport | undefined> {
  return db.voiceReports.get(id);
}

/** Keeps the original file so the image/clip can still be shown on `/media/:id` or `/voice/:id`. */
export async function saveMediaEvidenceBlob(evidenceId: string, blob: Blob): Promise<void> {
  await db.evidenceBlobs.put({ id: evidenceId, caseId: null, blob });
}

export async function getMediaEvidenceBlob(evidenceId: string): Promise<Blob | undefined> {
  return (await db.evidenceBlobs.get(evidenceId))?.blob;
}

/**
 * Whether a family safe word has been set — checked, never read or shown (SPEC.md §7.5: `/guardian`
 * is the only page allowed to write or display `db.guardian`'s `safeWord` value).
 */
export async function hasSafeWord(): Promise<boolean> {
  return (await db.guardian.get('safeWord')) !== undefined;
}
