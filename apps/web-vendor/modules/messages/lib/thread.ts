import type { VendorMessage } from '../services/messages.service'

export const MAX_MESSAGE_LENGTH = 2000
/** Show the counter in warning colour from here on. */
export const NEAR_LIMIT = 1800

/** A short day label for the separator between groups of messages. */
export function dayLabel(iso: string, now = new Date()): string {
  const d = new Date(iso)
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((startOf(now) - startOf(d)) / 86_400_000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  return d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })
}

export interface DayGroup {
  label: string
  messages: VendorMessage[]
}

/** Groups an oldest-first list by calendar day, keeping the order. */
export function groupByDay(messages: VendorMessage[]): DayGroup[] {
  const groups: DayGroup[] = []
  for (const m of messages) {
    const label = dayLabel(m.created_at)
    const last = groups[groups.length - 1]
    if (last && last.label === label) last.messages.push(m)
    else groups.push({ label, messages: [m] })
  }
  return groups
}
