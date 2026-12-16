/**
 * Money and count formatting for the AVDAN web apps. Money is ALWAYS integer kobo in and out of the
 * API; these helpers are the only place kobo becomes text or text becomes kobo.
 */

const WHOLE = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0, minimumFractionDigits: 0 })
const EXACT = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 2, minimumFractionDigits: 2 })

/** Whole amounts read ₦3,725; anything with kobo shows both decimals (₦3,724.40). */
const naira = (kobo: number) => (kobo % 100 === 0 ? WHOLE : EXACT).format(kobo / 100)

/** 250000 -> "₦2,500"; 250050 -> "₦2,500.50". Non-integer or non-finite input renders "—". */
export function formatNaira(kobo: number | null | undefined): string {
  if (kobo === null || kobo === undefined || !Number.isFinite(kobo)) return '—'
  return naira(Math.round(kobo))
}

/** Signed variant for wallet entries: "+₦1,000" / "-₦1,000". */
export function formatNairaSigned(kobo: number): string {
  if (!Number.isFinite(kobo)) return '—'
  const sign = kobo < 0 ? '-' : '+'
  return `${sign}${naira(Math.abs(Math.round(kobo)))}`
}

/**
 * Exact decimal-naira text to kobo ("1,250.5" -> 125050). Returns null for anything that is not a
 * plain amount with at most two decimals. No floating point arithmetic is involved.
 */
export function nairaTextToKobo(text: string): number | null {
  const t = text.trim().replace(/,/g, '')
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(t)
  if (!m) return null
  const whole = Number(m[1])
  const frac = Number((m[2] ?? '').padEnd(2, '0') || '0')
  const kobo = whole * 100 + frac
  return Number.isSafeInteger(kobo) ? kobo : null
}

/** Kobo to editable naira text without separators: 125050 -> "1250.5", 100000 -> "1000". */
export function koboToNairaText(kobo: number): string {
  const whole = Math.trunc(kobo / 100)
  const frac = Math.abs(kobo % 100)
  return frac === 0 ? String(whole) : `${whole}.${String(frac).padStart(2, '0').replace(/0$/, '')}`
}

/** Counter badge text: hidden at zero, capped at 99+. Returns null when nothing should show. */
export function badgeCount(n: number | null | undefined): string | null {
  if (!n || n <= 0) return null
  return n > 99 ? '99+' : String(n)
}
