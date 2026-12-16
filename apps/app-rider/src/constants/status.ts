import { createStatusLabel, type DesignTone } from '@avdan/mobile'

/**
 * Rider-facing wording for statuses whose raw name describes back-office bookkeeping rather than
 * anything the rider did. Once a rider marks a delivery done the order immediately moves to
 * PAYMENT_RELEASE_PENDING (escrow hold begins) and later to PAYMENT_RELEASED / COMPLETED — none
 * of which mean anything to the person who dropped off the parcel. To them it is delivered.
 */
const RIDER_STATUS_LABELS: Record<string, string> = {
  PAYMENT_RELEASE_PENDING: 'Delivered',
  PAYMENT_RELEASED: 'Delivered',
  COMPLETED: 'Delivered',
  IN_TRANSIT_TO_HUB: 'In transit to hub',
  QA_IN_PROGRESS: 'Hub inspection',
  QA_PASSED: 'Passed inspection',
  QA_FAILED: 'Failed inspection',
  VENDOR_REMEDIATION: 'Correction needed',
  FAILED_DELIVERY: 'Delivery failed',
  READY_FOR_PICKUP: 'Ready for pickup',
  OUT_FOR_DELIVERY: 'Out for delivery',
  ARRIVED_AT_HUB: 'Arrived at hub',
  AT_HUB: 'At hub',
  PICKED_UP: 'Picked up',
}

export const statusLabel = createStatusLabel(RIDER_STATUS_LABELS)

const STATUS_TONES: Record<string, DesignTone> = {
  READY_FOR_PICKUP: 'info',
  PICKED_UP: 'info',
  IN_TRANSIT_TO_HUB: 'warn',
  ARRIVED_AT_HUB: 'info',
  AT_HUB: 'info',
  QA_IN_PROGRESS: 'other',
  QA_PASSED: 'ok',
  QA_FAILED: 'danger',
  VENDOR_REMEDIATION: 'warn',
  OUT_FOR_DELIVERY: 'info',
  FAILED_DELIVERY: 'danger',
  CANCELLED: 'danger',
  DELIVERED: 'ok',
  PAYMENT_RELEASE_PENDING: 'ok',
  PAYMENT_RELEASED: 'ok',
  COMPLETED: 'ok',
}

/** Pill tone for a status; unknown states read as neutral information. */
export const statusTone = (status: string): DesignTone => STATUS_TONES[status] ?? 'info'
