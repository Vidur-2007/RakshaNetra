/**
 * Where each India-specific rule (and each file-label rule) comes from. The UI shows a small "Why" link next to every finding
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
  /** SEBI's registered intermediaries, by category (INA advisers, INH analysts, INZ brokers, INP PMS) */
  sebiRegistered: 'https://www.sebi.gov.in/sebiweb/other/OtherAction.do?doRecognised=yes',
  /** RBI's list "DLA's deployed by Regulated Entities", linked from the rbi.org.in home page */
  rbiDla:
    'https://data.rbi.org.in/BOE/OpenDocument/opendoc/custom.jsp?sIDType=CUID&iDocID=ARfEgy.WNSVIvFfvSIVmBCw',
  /** IPTC Digital Source Type scheme (trainedAlgorithmicMedia and related labels) */
  iptcSourceType: 'https://cv.iptc.org/newscodes/digitalsourcetype/',
  /** AUTOMATIC1111 web UI: "Adds information about generation parameters to PNG as a text chunk" */
  sdPngInfo: 'https://github.com/AUTOMATIC1111/stable-diffusion-webui/wiki/Features#png-info',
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
  'india.sebi_claim_no_number': SOURCES.sebiRegistered,
  'india.sebi_number': SOURCES.sebiRegistered,
  'scam.loan_app': SOURCES.rbiDla,
  'image.ai_source_type': SOURCES.iptcSourceType,
  'image.ai_composite': SOURCES.iptcSourceType,
  'image.ai_prompt': SOURCES.sdPngInfo,
};

export function sourceFor(findingId: string): string | undefined {
  return FINDING_SOURCES[findingId];
}
