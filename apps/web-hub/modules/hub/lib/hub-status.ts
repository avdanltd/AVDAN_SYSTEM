import type { HubOrder } from '../types'

/** Status groups, as the comma-separated filter the API takes. */
export const INCOMING_STATUSES = 'READY_FOR_PICKUP,PICKED_UP,IN_TRANSIT_TO_HUB'
/** What the attention count counts: here and waiting for a person. */
export const ATTENTION_STATUSES = 'ARRIVED_AT_HUB,AT_HUB,QA_IN_PROGRESS'
export const AT_HUB_STATUSES = 'ARRIVED_AT_HUB,AT_HUB,QA_IN_PROGRESS,QA_PASSED,QA_FAILED,VENDOR_REMEDIATION'
/** Everything that has left the hub, including while the vendor's payment is waiting for release. */
export const DISPATCHED_STATUSES =
  'OUT_FOR_DELIVERY,FAILED_DELIVERY,DELIVERED,PAYMENT_RELEASE_PENDING,PAYMENT_RELEASED,COMPLETED,DISPUTED,DISPUTE_RESOLVED,REFUND_INITIATED'

/** Payment steps after delivery are not the hub's business: they all read "Delivered". */
export function displayStatus(status: string): string {
  return ['PAYMENT_RELEASE_PENDING', 'PAYMENT_RELEASED', 'COMPLETED'].includes(status) ? 'DELIVERED' : status
}

export function shortId(id: string): string {
  return id.slice(0, 8).toUpperCase()
}

export function itemCount(order: HubOrder): number {
  return (order.items ?? []).reduce((sum, item) => sum + item.quantity, 0)
}

export function itemCountLabel(n: number): string {
  return `${n} ${n === 1 ? 'item' : 'items'}`
}
