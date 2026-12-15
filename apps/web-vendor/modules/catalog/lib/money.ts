/** Money helpers for the catalogue. Every amount is an integer number of kobo; naira text is only ever typed or shown. */

/** Strict price parser: plain digits with at most two decimals, no separators, at least ₦1. Exact kobo or null. */
export function nairaTextToKobo(text: string): number | null {
  const t = text.trim()
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null
  const [whole = '0', frac = ''] = t.split('.')
  const kobo = Number(whole) * 100 + Number(frac.padEnd(2, '0'))
  if (!Number.isSafeInteger(kobo) || kobo < 100) return null
  return kobo
}

export { koboToNairaText, formatNaira } from '@/components/ui-vendor/money'

/** A whole number of 0 or more (stock). Returns null for blanks, decimals, negatives, exponents. */
export function parseWholeCount(text: string): number | null {
  const t = text.trim()
  if (!/^\d{1,9}$/.test(t)) return null
  return Number(t)
}
