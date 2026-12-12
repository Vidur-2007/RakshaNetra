/** India-specific checks: callers, SMS sender headers, SEBI @valid UPI handles and SEBI numbers. */
export { callerFindings, claimedAuthority, factsFrom, readSender } from './checks';
export type { CallerFacts, Channel, SenderReading } from './checks';
export { headerBrands, headerIn, parseHeader } from './header';
export type { HeaderCategory, SenderHeader } from './header';
export { classifyNumber, numbersIn } from './phone';
export type { IndianNumber, NumberKind } from './phone';
export { FINDING_SOURCES, SOURCES, sourceFor } from './sources';
export type { SourceId } from './sources';
export {
  investmentHandleFindings,
  isInvestmentPitch,
  normalizeVpa,
  payeesOf,
  readHandle,
  VALID_CATEGORIES,
} from './valid';
export type { HandleReading, ValidHandle } from './valid';
export { claimsSebi, SEBI_KINDS, sebiFindings, sebiNumbers } from './sebi';
export type { SebiKind, SebiNumber } from './sebi';
