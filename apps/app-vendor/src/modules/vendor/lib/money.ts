/**
 * Money and count parsing for the product screens. Every amount is an integer number of kobo;
 * naira text is only ever typed or shown. Mirrors web-vendor modules/catalog/lib/money.ts.
 */

/** Plain digits with at most two decimals, no separators, at least ₦1. Exact kobo or null. */
export function nairaTextToKobo(text: string): number | null {
  const t = text.trim()
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null
  const [whole = '0', frac = ''] = t.split('.')
  const kobo = Number(whole) * 100 + Number(frac.padEnd(2, '0'))
  if (!Number.isSafeInteger(kobo) || kobo < 100) return null
  return kobo
}

/** 55000 for 5_500_000 kobo, 4500.5 for 450_050 (no trailing zeros, no grouping). */
export function koboToNairaText(kobo: number): string {
  const whole = Math.floor(kobo / 100)
  const frac = kobo % 100
  if (frac === 0) return String(whole)
  return `${whole}.${String(frac).padStart(2, '0').replace(/0$/, '')}`
}

/** A whole number of 0 or more (stock). Null for blanks, decimals, negatives, exponents. */
export function parseWholeCount(text: string): number | null {
  const t = text.trim()
  if (!/^\d{1,9}$/.test(t)) return null
  return Number(t)
}

export const PRICE_REASON = 'Enter a price of at least ₦1 with at most two decimals.'
export const STOCK_REASON = 'Enter a whole number of 0 or more.'
