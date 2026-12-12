/** SMS inbox triage: each received SMS scored by the engine plus the sender checks, top 20 kept. */
import type { AnalysisResult, Finding, Verdict } from '@akshi/contracts';
import { callerFindings, factsFrom } from '../india';
import { sebiFindings } from '../india/sebi';
import { investmentHandleFindings } from '../india/valid';
import { patternFindings, patternFloor } from '../patterns';
import { SCAM_AT, SUSPICIOUS_AT } from '../reconcile';
import type { BackupSms } from './backup';

export const TOP_N = 20;

export interface TriageRow {
  /** position in the parsed list, a stable key */
  index: number;
  sms: BackupSms;
  risk: number;
  verdict: Verdict;
  category: AnalysisResult['category'];
  /** sender and payment checks (ids `india.*`) and scam patterns (`scam.*`) */
  findings: Finding[];
}

export function triageRow(
  index: number,
  sms: BackupSms,
  r: Pick<
    AnalysisResult,
    'text' | 'signals' | 'category' | 'entities' | 'qr' | 'riskScore' | 'verdict'
  >,
): TriageRow {
  const facts = factsFrom(r, { sender: sms.address, channel: 'sms' });
  const patterns = patternFindings(r);
  const floor = patternFloor(patterns) ?? 0;
  const risk = Math.max(r.riskScore, floor);
  return {
    index,
    sms,
    risk,
    // a pattern floor can lift the engine's verdict, as it does for the message step in a case
    verdict:
      risk >= SCAM_AT
        ? 'scam'
        : risk >= SUSPICIOUS_AT && r.verdict === 'no_signs'
          ? 'suspicious'
          : r.verdict,
    category: r.category,
    findings: [
      ...patterns,
      ...callerFindings(facts),
      ...investmentHandleFindings(r),
      ...sebiFindings(r),
    ].filter((f) => f.level !== 'info'),
  };
}

export interface TriageFilter {
  verdict: 'all' | 'scam' | 'suspicious';
  /** only messages whose sender or payee raised a warning sign */
  senderWarnings: boolean;
}

/** Highest risk first, then more sender warnings, then newest. */
export function topRows(
  rows: readonly TriageRow[],
  filter: TriageFilter = { verdict: 'all', senderWarnings: false },
  n = TOP_N,
): TriageRow[] {
  return rows
    .filter((r) => filter.verdict === 'all' || r.verdict === filter.verdict)
    .filter((r) => !filter.senderWarnings || r.findings.length > 0)
    .sort(
      (a, b) => b.risk - a.risk || b.findings.length - a.findings.length || b.sms.date - a.sms.date,
    )
    .slice(0, n);
}

/** The text a case starts from: the sender on a "From:" line, so the sender checks see it. */
export const caseText = (sms: Pick<BackupSms, 'address' | 'body'>) =>
  `From: ${sms.address}\n${sms.body}`;
