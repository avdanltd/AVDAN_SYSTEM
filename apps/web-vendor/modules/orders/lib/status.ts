import type { OrderStatus } from '@avdan/types'
import { ORDER_STATUS } from '@avdan/ui'

export type TabKey = 'new' | 'preparing' | 'ready' | 'in-transit' | 'history'
export type Tone = 'info' | 'warning' | 'success' | 'danger' | 'neutral'

interface StatusInfo {
  /** Shared order wording. */
  label: string
  tab: TabKey
  tone: Tone
  /** One line on who moves the order next. */
  note: string
}

/** All 24 platform statuses: wording, queue and meaning for a vendor. */
export const STATUS: Record<OrderStatus, StatusInfo> = {
  PENDING: { label: ORDER_STATUS.PENDING.label, tab: 'history', tone: 'neutral', note: 'The customer has not paid yet. Nothing to do.' },
  PAID: { label: ORDER_STATUS.PAID.label, tab: 'new', tone: 'info', note: 'Accept or reject this order.' },
  VENDOR_ACCEPTED: { label: ORDER_STATUS.VENDOR_ACCEPTED.label, tab: 'preparing', tone: 'warning', note: 'Prepare the items, then mark the order ready.' },
  VENDOR_REJECTED: { label: ORDER_STATUS.VENDOR_REJECTED.label, tab: 'history', tone: 'danger', note: 'You declined this order.' },
  PREPARING: { label: ORDER_STATUS.PREPARING.label, tab: 'preparing', tone: 'warning', note: 'Mark the order ready once it is packed.' },
  READY_FOR_PICKUP: { label: ORDER_STATUS.READY_FOR_PICKUP.label, tab: 'ready', tone: 'success', note: 'Waiting for a rider to collect it.' },
  PICKED_UP: { label: ORDER_STATUS.PICKED_UP.label, tab: 'in-transit', tone: 'info', note: 'A rider has collected the order.' },
  IN_TRANSIT_TO_HUB: { label: ORDER_STATUS.IN_TRANSIT_TO_HUB.label, tab: 'in-transit', tone: 'info', note: 'Heading to the agent hub for a quality check.' },
  ARRIVED_AT_HUB: { label: ORDER_STATUS.ARRIVED_AT_HUB.label, tab: 'in-transit', tone: 'info', note: 'At the agent hub, waiting for its check.' },
  AT_HUB: { label: ORDER_STATUS.AT_HUB.label, tab: 'in-transit', tone: 'info', note: 'At the agent hub.' },
  QA_IN_PROGRESS: { label: ORDER_STATUS.QA_IN_PROGRESS.label, tab: 'in-transit', tone: 'warning', note: 'The hub is checking the items.' },
  QA_PASSED: { label: ORDER_STATUS.QA_PASSED.label, tab: 'in-transit', tone: 'success', note: 'The items passed. Delivery comes next.' },
  QA_FAILED: { label: ORDER_STATUS.QA_FAILED.label, tab: 'in-transit', tone: 'danger', note: 'The hub found a problem. AVDAN will be in touch.' },
  VENDOR_REMEDIATION: { label: ORDER_STATUS.VENDOR_REMEDIATION.label, tab: 'in-transit', tone: 'danger', note: 'A correction is needed. AVDAN will contact you.' },
  OUT_FOR_DELIVERY: { label: ORDER_STATUS.OUT_FOR_DELIVERY.label, tab: 'in-transit', tone: 'info', note: 'On its way to the customer.' },
  DELIVERED: { label: ORDER_STATUS.DELIVERED.label, tab: 'history', tone: 'success', note: 'Delivered. Your payout clears after the review window.' },
  FAILED_DELIVERY: { label: ORDER_STATUS.FAILED_DELIVERY.label, tab: 'history', tone: 'danger', note: 'The delivery did not complete. AVDAN is handling it.' },
  RESCHEDULED: { label: ORDER_STATUS.RESCHEDULED.label, tab: 'in-transit', tone: 'warning', note: 'The delivery was moved to another time. AVDAN will try again.' },
  RETURNED: { label: ORDER_STATUS.RETURNED.label, tab: 'history', tone: 'danger', note: 'The parcel is coming back to you. AVDAN will be in touch.' },
  PAYMENT_RELEASE_PENDING: { label: ORDER_STATUS.PAYMENT_RELEASE_PENDING.label, tab: 'history', tone: 'warning', note: 'Your earnings are being released.' },
  PAYMENT_RELEASED: { label: ORDER_STATUS.PAYMENT_RELEASED.label, tab: 'history', tone: 'success', note: 'Your earnings were released to your wallet.' },
  COMPLETED: { label: ORDER_STATUS.COMPLETED.label, tab: 'history', tone: 'success', note: 'This order is complete.' },
  DISPUTED: { label: ORDER_STATUS.DISPUTED.label, tab: 'history', tone: 'danger', note: 'AVDAN is reviewing a dispute. No action is needed from you here.' },
  DISPUTE_RESOLVED: { label: ORDER_STATUS.DISPUTE_RESOLVED.label, tab: 'history', tone: 'neutral', note: 'AVDAN resolved the dispute.' },
  REFUND_INITIATED: { label: ORDER_STATUS.REFUND_INITIATED.label, tab: 'history', tone: 'neutral', note: 'AVDAN started a refund to the customer.' },
  CANCELLED: { label: ORDER_STATUS.CANCELLED.label, tab: 'history', tone: 'neutral', note: 'This order was cancelled.' },
}

export function statusInfo(status: string): StatusInfo {
  return (
    (STATUS as Record<string, StatusInfo>)[status] ?? {
      label: status.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()),
      tab: 'history',
      tone: 'neutral',
      note: 'AVDAN is handling the next step.',
    }
  )
}

export interface TabDef {
  key: TabKey
  label: string
  statuses: OrderStatus[]
  emptyTitle: string
  emptyText: string
}

const byTab = (tab: TabKey) => (Object.keys(STATUS) as OrderStatus[]).filter((s) => STATUS[s].tab === tab)

export const TABS: TabDef[] = [
  { key: 'new', label: 'New', statuses: byTab('new'), emptyTitle: 'No new orders', emptyText: 'Paid orders will appear here.' },
  { key: 'preparing', label: 'Preparing', statuses: byTab('preparing'), emptyTitle: 'Nothing in preparation', emptyText: 'Accepted orders move here.' },
  { key: 'ready', label: 'Ready', statuses: byTab('ready'), emptyTitle: 'Nothing ready for pickup', emptyText: 'Mark an order ready when it is packed.' },
  { key: 'in-transit', label: 'In transit', statuses: byTab('in-transit'), emptyTitle: 'No orders in transit', emptyText: 'Rider pickups will appear here.' },
  { key: 'history', label: 'History', statuses: byTab('history'), emptyTitle: 'No order history', emptyText: 'Completed, unpaid and inactive orders will appear here.' },
]

export const canAcceptReject = (s: string) => s === 'PAID'
export const canMarkReady = (s: string) => s === 'VENDOR_ACCEPTED' || s === 'PREPARING'

/** Customers are shown by first name only. */
export function firstName(name?: string | null): string {
  const first = (name ?? '').trim().split(/\s+/)[0]
  return first || 'Customer'
}

export function shortId(id: string): string {
  return id.slice(0, 8).toUpperCase()
}
