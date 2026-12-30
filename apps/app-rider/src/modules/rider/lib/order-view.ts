import { Linking } from 'react-native'
import { ApiClientError, type DesignTone, type IconName } from '@avdan/mobile'

import type { RiderOrder } from '../types'

/** The customer leg. Outside it no address is rendered, whatever the payload holds. */
const ADDRESS_STATUSES = new Set([
  'OUT_FOR_DELIVERY', 'FAILED_DELIVERY', 'DELIVERED', 'PAYMENT_RELEASE_PENDING',
  'PAYMENT_RELEASED', 'COMPLETED',
])

/** Stages where the drop-off hub is the rider's destination. */
export const HUB_STATUSES = new Set([
  'READY_FOR_PICKUP', 'PICKED_UP', 'IN_TRANSIT_TO_HUB', 'ARRIVED_AT_HUB', 'AT_HUB',
  'QA_IN_PROGRESS', 'QA_PASSED', 'QA_FAILED', 'VENDOR_REMEDIATION',
])

const DELIVERED_STATUSES = new Set(['DELIVERED', 'PAYMENT_RELEASE_PENDING', 'PAYMENT_RELEASED', 'COMPLETED'])

export function revealsAddress(order: RiderOrder): boolean {
  return ADDRESS_STATUSES.has(order.status) && Object.keys(order.delivery_address ?? {}).length > 0
}

export function addressLine(address: RiderOrder['delivery_address']): string {
  return [address.street, address.city, address.lga, address.state].filter(Boolean).join(', ') || 'Delivery address'
}

/** Plain Google Maps link: the customer's pin when shared at checkout, else the written address. */
export function openAddressInMaps(address: RiderOrder['delivery_address']) {
  const { lat, lng } = address
  const query =
    typeof lat === 'number' && typeof lng === 'number' ? `${lat},${lng}` : encodeURIComponent(addressLine(address))
  void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`)
}

export function openPointInMaps(lat: number, lng: number) {
  void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`)
}

/** Colour is never the only signal for a good or bad outcome. */
export function toneIcon(tone: DesignTone): IconName | undefined {
  return tone === 'ok' ? 'check' : tone === 'danger' ? 'alert' : undefined
}

/** What to tell the rider when the stage is someone else's, or the order is finished. */
export function statusNotice(status: string): { title: string; text: string; icon: IconName } | null {
  if (status === 'ARRIVED_AT_HUB' || status === 'AT_HUB' || status === 'QA_IN_PROGRESS') {
    return { title: 'No action needed', text: 'Wait for the hub team to update the order.', icon: 'info' }
  }
  if (status === 'QA_FAILED') return { title: 'Inspection failed', text: 'The hub team will coordinate the next step.', icon: 'info' }
  if (status === 'VENDOR_REMEDIATION') return { title: 'Correction needed', text: 'The hub team will coordinate the next step.', icon: 'info' }
  if (status === 'FAILED_DELIVERY') return { title: 'Delivery failed', text: 'This order is in your history.', icon: 'alert' }
  if (DELIVERED_STATUSES.has(status)) {
    return { title: 'Delivery complete', text: 'Your earnings are released 24 hours after delivery.', icon: 'info' }
  }
  return null
}

const JOURNEY = [
  ['READY_FOR_PICKUP', 'Ready for pickup'],
  ['PICKED_UP', 'Picked up'],
  ['IN_TRANSIT_TO_HUB', 'In transit to hub'],
  ['ARRIVED_AT_HUB', 'Arrived at hub'],
  ['AT_HUB', 'At hub'],
  ['QA_IN_PROGRESS', 'Hub inspection'],
  ['QA_PASSED', 'Passed inspection'],
  ['OUT_FOR_DELIVERY', 'Out for delivery'],
  ['DELIVERED', 'Delivered'],
] as const

export interface JourneyStep {
  label: string
  state: 'done' | 'current' | 'todo' | 'failed'
}

/** The trail for a status, or null when the order has left the delivery path (e.g. cancelled). */
export function journeyFor(status: string): JourneyStep[] | null {
  const branch =
    status === 'QA_FAILED' ? { at: 6, label: 'Failed inspection' }
    : status === 'VENDOR_REMEDIATION' ? { at: 6, label: 'Correction needed' }
    : status === 'FAILED_DELIVERY' ? { at: 8, label: 'Delivery failed' }
    : null
  const current = branch
    ? branch.at
    : DELIVERED_STATUSES.has(status)
      ? JOURNEY.length - 1
      : JOURNEY.findIndex(([key]) => key === status)
  if (current < 0) return null
  const finished = DELIVERED_STATUSES.has(status)
  return JOURNEY.map(([, label], i) => ({
    label: branch && i === branch.at ? branch.label : label,
    state: i < current || (finished && i === current) ? 'done' : i > current ? 'todo' : branch ? 'failed' : 'current',
  }))
}

/** Actionable copy for a failed request, without leaking provider or server internals. */
export function friendlyError(error: unknown): string {
  if (!(error instanceof ApiClientError)) return 'Please check your connection and try again.'
  if (error.status >= 500) return 'Something went wrong on our side. Please try again.'
  if (/transition/i.test(error.message)) return 'This order has changed. Check its latest status.'
  return error.message
}

/** The server locks an order's delivery code after five wrong tries; it says so only in words. */
export function isCodeLocked(error: unknown): boolean {
  return error instanceof ApiClientError && error.message.startsWith('Too many wrong codes')
}
