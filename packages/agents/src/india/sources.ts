/**
 * Where each India-specific rule comes from. The UI shows a small "Why" link next to every finding
 * that has one. Opened on 12 Dec 2026 unless noted in docs/progress/a.md.
 */
export const SOURCES = {
  /** TRAI press release No. 135 of 2025: 1600-series numbers for service and transactional calls */
  trai1600: 'https://www.trai.gov.in/sites/default/files/2025-11/PR_No.135of2025.pdf',
  /** SMS header suffixes -P, -S, -T, -G (a provider's notice; no TRAI page found) */
  smsHeader:
    'https://help.zoho.com/portal/en/community/topic/important-update-trai-mandates-new-sms-header-format',
  /** SEBI press release No. 64 of 2025: validated "@valid" UPI handles and SEBI Check */
  sebiValid: 'https://www.sebi.gov.in/sebi_data/attachdocs/oct-2025/1759322811695.pdf',
  /** SEBI Check: confirm a registered intermediary's UPI ID or bank account */
  sebiCheck: 'https://siportal.sebi.gov.in/intermediary/sebi-check',
} as const;

export type SourceId = keyof typeof SOURCES;

/** Finding id → its source. */
export const FINDING_SOURCES: Readonly<Record<string, string>> = {
  'india.bank_from_mobile': SOURCES.trai1600,
  'india.foreign_number': SOURCES.trai1600,
  'india.telemarketing_otp': SOURCES.trai1600,
  'india.service_number': SOURCES.trai1600,
  'india.promo_header_sensitive': SOURCES.smsHeader,
  'india.header_brand_mismatch': SOURCES.smsHeader,
  'india.investment_not_valid_handle': SOURCES.sebiValid,
  'india.valid_handle': SOURCES.sebiCheck,
};

export function sourceFor(findingId: string): string | undefined {
  return FINDING_SOURCES[findingId];
}
