import type { OrderStatus } from '@avdan/types'

import { StatusPill, type PillTone } from './status-pill'

/** Plain wording and colour group for all 24 order statuses. The text always carries the meaning. */
export const ORDER_STATUS: Record<OrderStatus, { label: string; tone: PillTone }> = {
  PENDING: { label: 'Awaiting payment', tone: 'amber' },
  PAID: { label: 'Paid', tone: 'blue' },
  VENDOR_ACCEPTED: { label: 'Accepted', tone: 'blue' },
  VENDOR_REJECTED: { label: 'Rejected', tone: 'red' },
  PREPARING: { label: 'Preparing', tone: 'amber' },
  READY_FOR_PICKUP: { label: 'Ready for pickup', tone: 'amber' },
  PICKED_UP: { label: 'Picked up', tone: 'blue' },
  IN_TRANSIT_TO_HUB: { label: 'On the way to hub', tone: 'blue' },
  ARRIVED_AT_HUB: { label: 'Arrived at hub', tone: 'blue' },
  AT_HUB: { label: 'At hub', tone: 'blue' },
  QA_IN_PROGRESS: { label: 'Quality check', tone: 'purple' },
  QA_PASSED: { label: 'Quality check passed', tone: 'green' },
  QA_FAILED: { label: 'Quality check failed', tone: 'red' },
  VENDOR_REMEDIATION: { label: 'Correction needed', tone: 'red' },
  OUT_FOR_DELIVERY: { label: 'Out for delivery', tone: 'blue' },
  DELIVERED: { label: 'Delivered', tone: 'green' },
  FAILED_DELIVERY: { label: 'Delivery failed', tone: 'red' },
  RESCHEDULED: { label: 'Rescheduled', tone: 'amber' },
  RETURNED: { label: 'Returned to vendor', tone: 'red' },
  PAYMENT_RELEASE_PENDING: { label: 'Payout pending', tone: 'amber' },
  PAYMENT_RELEASED: { label: 'Payment released', tone: 'green' },
  COMPLETED: { label: 'Completed', tone: 'green' },
  DISPUTED: { label: 'In dispute', tone: 'purple' },
  DISPUTE_RESOLVED: { label: 'Dispute resolved', tone: 'green' },
  REFUND_INITIATED: { label: 'Refund initiated', tone: 'red' },
  CANCELLED: { label: 'Cancelled', tone: 'red' },
}

const RECORD_TONES: Record<string, PillTone> = {
  active: 'green',
  approved: 'green',
  verified: 'green',
  live: 'green',
  online: 'green',
  available: 'green',
  visible: 'green',
  completed: 'green',
  success: 'green',
  paid: 'green',
  released: 'green',
  resolved: 'green',
  pending: 'amber',
  invited: 'amber',
  open: 'amber',
  held: 'amber',
  under_review: 'purple',
  processing: 'blue',
  sending: 'blue',
  on_delivery: 'blue',
  rejected: 'red',
  suspended: 'red',
  banned: 'red',
  failed: 'red',
  cancelled: 'red',
  hidden: 'red',
  reported: 'red',
  inactive: 'neutral',
  offline: 'neutral',
}

function humanise(value: string): string {
  return value.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())
}

export function orderStatusMeta(status: string): { label: string; tone: PillTone } {
  return (ORDER_STATUS as Record<string, { label: string; tone: PillTone }>)[status] ?? { label: humanise(status), tone: 'neutral' }
}

export function OrderStatusPill({ status, className }: { status: string; className?: string }) {
  const { label, tone } = orderStatusMeta(status)
  return (
    <StatusPill tone={tone} dot className={className}>
      {label}
    </StatusPill>
  )
}

/** Status of anything that is not an order: a user, vendor, product, payout, dispute, review. */
export function RecordStatusPill({ status, label, className }: { status: string; label?: string; className?: string }) {
  return (
    <StatusPill tone={RECORD_TONES[status.toLowerCase()] ?? 'neutral'} dot className={className}>
      {label ?? humanise(status)}
    </StatusPill>
  )
}
