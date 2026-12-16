import type { DesignTone } from '@avdan/mobile'

/** The five order queues. Each is one request: the API takes a comma-separated status list. */
export type QueueKey = 'new' | 'preparing' | 'ready' | 'in-transit' | 'history'

interface StatusInfo {
  queue: QueueKey
  tone: DesignTone | 'soft'
  /** One line on who moves the order next. */
  note: string
}

/**
 * All 24 platform statuses, the queue each belongs to (reference Order-status.csv) and what it
 * means for a vendor. Display labels come from `@/constants/status`; this holds only the queue,
 * tone and explanation.
 */
const STATUS: Record<string, StatusInfo> = {
  PENDING: { queue: 'history', tone: 'soft', note: 'The customer has not paid yet. Nothing to do.' },
  PAID: { queue: 'new', tone: 'warn', note: 'Accept or reject this order.' },
  VENDOR_ACCEPTED: { queue: 'preparing', tone: 'warn', note: 'Prepare the items, then mark the order ready.' },
  VENDOR_REJECTED: { queue: 'history', tone: 'danger', note: 'You declined this order. The customer is refunded.' },
  PREPARING: { queue: 'preparing', tone: 'warn', note: 'Mark the order ready once it is packed.' },
  READY_FOR_PICKUP: { queue: 'ready', tone: 'ok', note: 'Waiting for a rider to collect it.' },
  PICKED_UP: { queue: 'in-transit', tone: 'info', note: 'A rider has collected the order.' },
  IN_TRANSIT_TO_HUB: { queue: 'in-transit', tone: 'info', note: 'Heading to the agent hub for a quality check.' },
  ARRIVED_AT_HUB: { queue: 'in-transit', tone: 'info', note: 'At the agent hub, waiting for its check.' },
  AT_HUB: { queue: 'in-transit', tone: 'info', note: 'At the agent hub.' },
  QA_IN_PROGRESS: { queue: 'in-transit', tone: 'warn', note: 'The hub is checking the items.' },
  QA_PASSED: { queue: 'in-transit', tone: 'ok', note: 'The items passed. Delivery comes next.' },
  QA_FAILED: { queue: 'in-transit', tone: 'danger', note: 'The hub found a problem. AVDAN will be in touch.' },
  VENDOR_REMEDIATION: { queue: 'in-transit', tone: 'danger', note: 'A correction is needed. AVDAN will contact you.' },
  OUT_FOR_DELIVERY: { queue: 'in-transit', tone: 'info', note: 'On its way to the customer.' },
  DELIVERED: { queue: 'history', tone: 'ok', note: 'Delivered. Your payout clears after the review window.' },
  FAILED_DELIVERY: { queue: 'history', tone: 'danger', note: 'The delivery did not complete. AVDAN is handling it.' },
  PAYMENT_RELEASE_PENDING: { queue: 'history', tone: 'warn', note: 'Your earnings are being released.' },
  PAYMENT_RELEASED: { queue: 'history', tone: 'ok', note: 'Your earnings were released to your wallet.' },
  COMPLETED: { queue: 'history', tone: 'ok', note: 'This order is complete.' },
  DISPUTED: { queue: 'history', tone: 'danger', note: 'AVDAN is reviewing a dispute. This is read-only for you.' },
  DISPUTE_RESOLVED: { queue: 'history', tone: 'soft', note: 'AVDAN resolved the dispute. This is read-only for you.' },
  REFUND_INITIATED: { queue: 'history', tone: 'soft', note: 'AVDAN started a refund to the customer. This is read-only for you.' },
  CANCELLED: { queue: 'history', tone: 'soft', note: 'This order was cancelled.' },
}

const FALLBACK: StatusInfo = { queue: 'history', tone: 'soft', note: 'AVDAN is handling the next step.' }

export function statusInfo(status: string): StatusInfo {
  return STATUS[status] ?? FALLBACK
}

const statusesOf = (queue: QueueKey) => Object.keys(STATUS).filter((s) => STATUS[s].queue === queue)

export interface QueueDef {
  key: QueueKey
  label: string
  /** Comma-separated, ready for `?status=`. */
  statuses: string
  emptyTitle: string
  emptyText: string
}

export const QUEUES: QueueDef[] = [
  { key: 'new', label: 'New', statuses: statusesOf('new').join(','), emptyTitle: 'No new orders', emptyText: 'Paid orders appear here the moment a customer checks out.' },
  { key: 'preparing', label: 'Preparing', statuses: statusesOf('preparing').join(','), emptyTitle: 'Nothing in preparation', emptyText: 'Orders you accept move here until you mark them ready.' },
  { key: 'ready', label: 'Ready', statuses: statusesOf('ready').join(','), emptyTitle: 'Nothing ready for pickup', emptyText: 'Mark an order ready when it is packed.' },
  { key: 'in-transit', label: 'In transit', statuses: statusesOf('in-transit').join(','), emptyTitle: 'No orders in transit', emptyText: 'Orders appear here once a rider collects them.' },
  { key: 'history', label: 'History', statuses: statusesOf('history').join(','), emptyTitle: 'No order history', emptyText: 'Completed, unpaid and inactive orders are kept here.' },
]

export const queueByKey = (key: string): QueueDef => QUEUES.find((q) => q.key === key) ?? QUEUES[0]

export const canAcceptReject = (status: string) => status === 'PAID'
export const canMarkReady = (status: string) => status === 'VENDOR_ACCEPTED' || status === 'PREPARING'

/** What the API leaves the order in after each action (accept advances two states in one call). */
export const NEXT_STATUS = { accept: 'PREPARING', reject: 'VENDOR_REJECTED', ready: 'READY_FOR_PICKUP' } as const

/** Customers are shown by first name only, whatever the API sends. */
export function firstName(name?: string | null): string {
  const first = (name ?? '').trim().split(/\s+/)[0]
  return first || 'Customer'
}

/** "Basmati Rice 25kg" / "+ 1 more item" / "25kg" for the row under a product name. */
export function itemOption(item: { size?: string | null; color?: string | null }): string | null {
  const parts = [item.color, item.size].filter((p): p is string => !!p && p.trim().length > 0)
  return parts.length ? parts.join(' · ') : null
}

export const REJECT_REASONS = [
  { value: 'product_unavailable', label: 'Product unavailable' },
  { value: 'too_busy', label: 'Too busy right now' },
  { value: 'other', label: 'Other reason' },
] as const

export type RejectReason = (typeof REJECT_REASONS)[number]['value']

/** Canonical reason plus the optional note, as the web dashboard sends it. */
export function rejectPayload(reason: RejectReason, note: string): string {
  const trimmed = note.trim()
  return trimmed ? `${reason}: ${trimmed}` : reason
}

/* ── Journey ──────────────────────────────────────────────────────────────── */

export const JOURNEY = [
  { label: 'Order paid', states: ['PAID'] },
  { label: 'Accepted and preparing', states: ['VENDOR_ACCEPTED', 'PREPARING'] },
  { label: 'Ready for pickup', states: ['READY_FOR_PICKUP'] },
  { label: 'Collected by rider', states: ['PICKED_UP', 'IN_TRANSIT_TO_HUB', 'ARRIVED_AT_HUB', 'AT_HUB', 'QA_IN_PROGRESS', 'QA_PASSED', 'QA_FAILED', 'VENDOR_REMEDIATION', 'OUT_FOR_DELIVERY'] },
  { label: 'Delivered', states: ['DELIVERED'] },
  { label: 'Payout pending', states: ['PAYMENT_RELEASE_PENDING'] },
  { label: 'Payment released', states: ['PAYMENT_RELEASED', 'COMPLETED'] },
] as const

/** Index of the journey step the order is on, or -1 when it left the normal path. */
export function journeyIndex(status: string): number {
  return JOURNEY.findIndex((s) => (s.states as readonly string[]).includes(status))
}

/** "14:32" for a "last updated" line. */
export function formatClock(ms: number): string {
  if (!ms) return ''
  return new Date(ms).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit', hour12: false })
}
