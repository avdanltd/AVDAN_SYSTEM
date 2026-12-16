/** Every date a person reads is in Lagos time (WAT), whatever the browser's own zone is. */
export const LAGOS_TZ = 'Africa/Lagos'

const DATE = new Intl.DateTimeFormat('en-GB', { timeZone: LAGOS_TZ, day: 'numeric', month: 'short', year: 'numeric' })
const TIME = new Intl.DateTimeFormat('en-GB', { timeZone: LAGOS_TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const DAY_KEY = new Intl.DateTimeFormat('en-CA', { timeZone: LAGOS_TZ, year: 'numeric', month: '2-digit', day: '2-digit' })

type DateInput = string | number | Date | null | undefined

function parse(value: DateInput): Date | null {
  if (value === null || value === undefined || value === '') return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

/** "16 Dec 2026". Missing or unreadable input renders "—". */
export function formatDay(value: DateInput): string {
  const d = parse(value)
  return d ? DATE.format(d) : '—'
}

/** "14:05" */
export function formatTime(value: DateInput): string {
  const d = parse(value)
  return d ? TIME.format(d) : '—'
}

/** "16 Dec 2026, 14:05" */
export function formatDateTime(value: DateInput): string {
  const d = parse(value)
  return d ? `${DATE.format(d)}, ${TIME.format(d)}` : '—'
}

/** The Lagos calendar day as YYYY-MM-DD (for date inputs, query params and grouping). */
export function lagosDateKey(value: DateInput = new Date()): string {
  const d = parse(value)
  return d ? DAY_KEY.format(d) : ''
}

/** "just now", "5m ago", "3h ago", "2d ago". */
export function formatAgo(value: DateInput): string {
  const d = parse(value)
  if (!d) return '—'
  const minutes = Math.floor((Date.now() - d.getTime()) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  return hours < 24 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`
}
