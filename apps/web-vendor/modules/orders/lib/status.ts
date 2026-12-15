import type { OrderStatus } from '@avdan/types'

export type TabKey = 'new' | 'preparing' | 'ready' | 'in-transit' | 'history'
export type Tone = 'info' | 'warning' | 'success' | 'danger' | 'neutral'

interface StatusInfo {
  /** Vendor wording (Order-status.csv). */
  label: string
  tab: TabKey
  tone: Tone
  /** One line on who moves the order next. */
  note: string
}

/** All 24 platform statuses: wording, queue and meaning for a vendor. */
export const STATUS: Record<OrderStatus, StatusInfo> = {
  PENDING: { label: 'Awaiting payment', tab: 'history', tone: 'neutral', note: 'The customer has not paid yet. Nothing to do.' },
  PAID: { label: 'Paid', tab: 'new', tone: 'info', note: 'Accept or reject this order.' },
  VENDOR_ACCEPTED: { label: 'Accepted', tab: 'preparing', tone: 'warning', note: 'Prepare the items, then mark the order ready.' },
  VENDOR_REJECTED: { label: 'Rejected', tab: 'history', tone: 'danger', note: 'You declined this order.' },
  PREPARING: { label: 'Preparing', tab: 'preparing', tone: 'warning', note: 'Mark the order ready once it is packed.' },
  READY_FOR_PICKUP: { label: 'Ready for pickup', tab: 'ready', tone: 'success', note: 'Waiting for a rider to collect it.' },
  PICKED_UP: { label: 'Picked up', tab: 'in-transit', tone: 'info', note: 'A rider has collected the order.' },
  IN_TRANSIT_TO_HUB: { label: 'On the way to hub', tab: 'in-transit', tone: 'info', note: 'Heading to the agent hub for a quality check.' },
  ARRIVED_AT_HUB: { label: 'Arrived at hub', tab: 'in-transit', tone: 'info', note: 'At the agent hub, waiting for its check.' },
  AT_HUB: { label: 'At hub', tab: 'in-transit', tone: 'info', note: 'At the agent hub.' },
  QA_IN_PROGRESS: { label: 'Quality check', tab: 'in-transit', tone: 'warning', note: 'The hub is checking the items.' },
  QA_PASSED: { label: 'Quality check passed', tab: 'in-transit', tone: 'success', note: 'The items passed. Delivery comes next.' },
  QA_FAILED: { label: 'Quality check failed', tab: 'in-transit', tone: 'danger', note: 'The hub found a problem. AVDAN will be in touch.' },
  VENDOR_REMEDIATION: { label: 'Correction needed', tab: 'in-transit', tone: 'danger', note: 'A correction is needed. AVDAN will contact you.' },
  OUT_FOR_DELIVERY: { label: 'Out for delivery', tab: 'in-transit', tone: 'info', note: 'On its way to the customer.' },
  DELIVERED: { label: 'Delivered', tab: 'history', tone: 'success', note: 'Delivered. Your payout clears after the review window.' },
  FAILED_DELIVERY: { label: 'Delivery failed', tab: 'history', tone: 'danger', note: 'The delivery did not complete. AVDAN is handling it.' },
  PAYMENT_RELEASE_PENDING: { label: 'Payout pending', tab: 'history', tone: 'warning', note: 'Your earnings are being released.' },
  PAYMENT_RELEASED: { label: 'Payment released', tab: 'history', tone: 'success', note: 'Your earnings were released to your wallet.' },
  COMPLETED: { label: 'Completed', tab: 'history', tone: 'success', note: 'This order is complete.' },
  DISPUTED: { label: 'In dispute', tab: 'history', tone: 'danger', note: 'AVDAN is reviewing a dispute. No action is needed from you here.' },
  DISPUTE_RESOLVED: { label: 'Dispute resolved', tab: 'history', tone: 'neutral', note: 'AVDAN resolved the dispute.' },
  REFUND_INITIATED: { label: 'Refund initiated', tab: 'history', tone: 'neutral', note: 'AVDAN started a refund to the customer.' },
  CANCELLED: { label: 'Cancelled', tab: 'history', tone: 'neutral', note: 'This order was cancelled.' },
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
