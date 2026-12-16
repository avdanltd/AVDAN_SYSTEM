import { createStatusLabel, type DesignTone } from '@avdan/mobile'

/**
 * Vendor-facing wording: the 24 order statuses exactly as the approved reference
 * (handoff `reference/Order-status.csv`, same as the approved web redesign). The same state reads
 * differently to a rider or a customer, which is why this map stays per app.
 */
const VENDOR_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Awaiting payment',
  PAID: 'Paid',
  VENDOR_ACCEPTED: 'Accepted',
  VENDOR_REJECTED: 'Rejected',
  PREPARING: 'Preparing',
  READY_FOR_PICKUP: 'Ready for pickup',
  PICKED_UP: 'Picked up',
  IN_TRANSIT_TO_HUB: 'On the way to hub',
  ARRIVED_AT_HUB: 'Arrived at hub',
  AT_HUB: 'At hub',
  QA_IN_PROGRESS: 'Quality check',
  QA_PASSED: 'Quality check passed',
  QA_FAILED: 'Quality check failed',
  VENDOR_REMEDIATION: 'Correction needed',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  FAILED_DELIVERY: 'Delivery failed',
  PAYMENT_RELEASE_PENDING: 'Payout pending',
  PAYMENT_RELEASED: 'Payment released',
  COMPLETED: 'Completed',
  DISPUTED: 'In dispute',
  DISPUTE_RESOLVED: 'Dispute resolved',
  REFUND_INITIATED: 'Refund initiated',
  CANCELLED: 'Cancelled',
}

export const statusLabel = createStatusLabel(VENDOR_STATUS_LABELS)

/** The five order queues of the redesign. */
export type VendorQueue = 'New' | 'Preparing' | 'Ready' | 'In transit' | 'History'

const QUEUE_STATUSES: Record<VendorQueue, string[]> = {
  New: ['PAID'],
  Preparing: ['VENDOR_ACCEPTED', 'PREPARING'],
  Ready: ['READY_FOR_PICKUP'],
  'In transit': [
    'PICKED_UP', 'IN_TRANSIT_TO_HUB', 'ARRIVED_AT_HUB', 'AT_HUB', 'QA_IN_PROGRESS', 'QA_PASSED',
    'QA_FAILED', 'VENDOR_REMEDIATION', 'OUT_FOR_DELIVERY',
  ],
  History: [
    'PENDING', 'VENDOR_REJECTED', 'DELIVERED', 'FAILED_DELIVERY', 'PAYMENT_RELEASE_PENDING',
    'PAYMENT_RELEASED', 'COMPLETED', 'DISPUTED', 'DISPUTE_RESOLVED', 'REFUND_INITIATED', 'CANCELLED',
  ],
}

/** Which queue an order status files under (unknown statuses fall to History, read-only). */
export function statusQueue(status: string): VendorQueue {
  for (const queue of Object.keys(QUEUE_STATUSES) as VendorQueue[]) {
    if (QUEUE_STATUSES[queue].includes(status)) return queue
  }
  return 'History'
}

const WARN = ['PAID', 'PENDING', 'PAYMENT_RELEASE_PENDING', 'VENDOR_REMEDIATION']
const DANGER = ['VENDOR_REJECTED', 'QA_FAILED', 'FAILED_DELIVERY', 'DISPUTED', 'REFUND_INITIATED', 'CANCELLED']
const OK = ['PAYMENT_RELEASED', 'COMPLETED', 'DELIVERED', 'QA_PASSED', 'DISPUTE_RESOLVED']
const OTHER = ['QA_IN_PROGRESS', 'ARRIVED_AT_HUB', 'AT_HUB']

/** Pill colour for a status. The label always carries the meaning; colour is never the only signal. */
export function statusTone(status: string): DesignTone {
  if (WARN.includes(status)) return 'warn'
  if (DANGER.includes(status)) return 'danger'
  if (OK.includes(status)) return 'ok'
  if (OTHER.includes(status)) return 'other'
  return 'info'
}

const ACCOUNT_STATUS_LABELS: Record<string, string> = {
  active: 'Active',
  pending: 'Under review',
  rejected: 'Not approved',
  suspended: 'Suspended',
}

/** Vendor account status (lowercase on the wire) as the cased wording the design shows. */
export function accountStatusLabel(status: string): string {
  const key = status.toLowerCase()
  return ACCOUNT_STATUS_LABELS[key] ?? key.charAt(0).toUpperCase() + key.slice(1)
}
