/** Ease-out cubic: fast start, gentle landing. */
export function easeOutCubic(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return 1 - (1 - c) ** 3;
}

/** The value shown `elapsed` ms into a count from `from` to `to` that lasts `durationMs`. */
export function tickerValue(from: number, to: number, elapsed: number, durationMs: number): number {
  if (durationMs <= 0 || elapsed >= durationMs) return to;
  if (elapsed <= 0) return from;
  return from + (to - from) * easeOutCubic(elapsed / durationMs);
}

/** Formats a ticker value with a fixed number of decimals (Latin digits, as the kit shows scores everywhere). */
export function formatTicker(value: number, decimals: number, locale = 'en-IN'): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}
