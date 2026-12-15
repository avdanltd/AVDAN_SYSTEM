import type { DesignTone } from '@avdan/mobile'

/** Pill colour for an order state. The label is always rendered too; colour never carries meaning alone. */
export function statusTone(status: string): DesignTone | 'soft' {
  switch (status) {
    case 'PENDING':
    case 'DISPUTED':
      return 'warn'
    case 'PAID':
    case 'DELIVERED':
    case 'PAYMENT_RELEASE_PENDING':
    case 'PAYMENT_RELEASED':
    case 'COMPLETED':
      return 'ok'
    case 'READY_FOR_PICKUP':
    case 'REFUND_INITIATED':
    case 'DISPUTE_RESOLVED':
      return 'other'
    case 'CANCELLED':
    case 'VENDOR_REJECTED':
    case 'FAILED_DELIVERY':
    case 'QA_FAILED':
      return 'danger'
    default:
      return 'info'
  }
}

export type OrderTab = 'active' | 'completed' | 'cancelled'

const COMPLETED = new Set(['DELIVERED', 'PAYMENT_RELEASE_PENDING', 'PAYMENT_RELEASED', 'COMPLETED', 'DISPUTE_RESOLVED'])
const CANCELLED = new Set(['CANCELLED', 'VENDOR_REJECTED', 'FAILED_DELIVERY', 'REFUND_INITIATED'])

/** Active holds everything still in motion, including a dispute under review. */
export function orderTab(status: string): OrderTab {
  if (COMPLETED.has(status)) return 'completed'
  if (CANCELLED.has(status)) return 'cancelled'
  return 'active'
}

/** What the order screen says under the store name, in plain customer words. */
export function statusNote(status: string): { text: string; tone: DesignTone | 'soft' } {
  switch (status) {
    case 'PENDING':
      return { text: 'Complete your payment to start this order.', tone: 'warn' }
    case 'PAID':
      return { text: 'The store has received your payment.', tone: 'ok' }
    case 'VENDOR_ACCEPTED':
    case 'PREPARING':
      return { text: 'Your items are being prepared.', tone: 'info' }
    case 'READY_FOR_PICKUP':
      return { text: 'Your order is packed and ready for collection.', tone: 'info' }
    case 'PICKED_UP':
    case 'IN_TRANSIT_TO_HUB':
    case 'ARRIVED_AT_HUB':
    case 'OUT_FOR_DELIVERY':
      return { text: 'Your rider is on the way.', tone: 'info' }
    case 'AT_HUB':
    case 'QA_IN_PROGRESS':
    case 'QA_PASSED':
      return { text: 'Your order is being quality checked before delivery.', tone: 'info' }
    case 'QA_FAILED':
    case 'VENDOR_REMEDIATION':
      return { text: 'The seller is resolving an issue with your order.', tone: 'warn' }
    case 'DELIVERED':
    case 'PAYMENT_RELEASE_PENDING':
    case 'PAYMENT_RELEASED':
    case 'COMPLETED':
      return { text: 'Your order was delivered.', tone: 'ok' }
    case 'FAILED_DELIVERY':
      return { text: 'Delivery of this order was not successful.', tone: 'danger' }
    case 'CANCELLED':
      return { text: 'This order was cancelled.', tone: 'danger' }
    case 'VENDOR_REJECTED':
      return { text: 'The store could not take this order.', tone: 'danger' }
    case 'REFUND_INITIATED':
      return { text: 'This order will not continue. Your refund is on the way.', tone: 'other' }
    case 'DISPUTED':
      return { text: 'We are reviewing your dispute. You will receive an update here.', tone: 'warn' }
    case 'DISPUTE_RESOLVED':
      return { text: 'The issue was reviewed and resolved.', tone: 'ok' }
    default:
      return { text: '', tone: 'soft' }
  }
}

/** Statuses where a rider is actually en route and worth opening a live connection for. */
export const TRACKABLE_STATUSES = new Set([
  'READY_FOR_PICKUP', 'PICKED_UP', 'IN_TRANSIT_TO_HUB', 'ARRIVED_AT_HUB', 'AT_HUB',
  'QA_IN_PROGRESS', 'QA_PASSED', 'QA_FAILED', 'VENDOR_REMEDIATION', 'OUT_FOR_DELIVERY',
])

/** The server only accepts a dispute on an order that is exactly DELIVERED. */
export const canDispute = (status: string) => status === 'DELIVERED'
