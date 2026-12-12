/** SMS inbox triage from an "SMS Backup & Restore" XML file. */
export {
  decodeXml,
  looksLikeSmsBackup,
  MAX_BACKUP_BYTES,
  MAX_BACKUP_MESSAGES,
  parseSmsBackup,
  received,
  type BackupSms,
} from './backup';
export { caseText, topRows, TOP_N, triageRow, type TriageFilter, type TriageRow } from './triage';

/** The made-up sample backup, loaded only when asked for. */
export const loadSmsSample = async (): Promise<string> =>
  (await import('../../fixtures/sms-backup-sample')).SMS_BACKUP_SAMPLE;
