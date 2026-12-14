/** The order as a customer thinks of it: four steps, each with the time it was reached. The
 * app and the website keep the same copy of this so both show the same thing. */
export const JOURNEY = [
  { label: 'Order placed', states: ['PAID'] },
  { label: 'Being prepared', states: ['VENDOR_ACCEPTED', 'PREPARING'] },
  { label: 'Out for delivery', states: ['OUT_FOR_DELIVERY', 'PICKED_UP'] },
  { label: 'Delivered', states: ['DELIVERED'] },
] as const

const STEP: Record<string, number> = {
  PAID: 0,
  VENDOR_ACCEPTED: 1,
  PREPARING: 1,
  READY_FOR_PICKUP: 2,
  PICKED_UP: 2,
  IN_TRANSIT_TO_HUB: 2,
  ARRIVED_AT_HUB: 2,
  AT_HUB: 2,
  QA_IN_PROGRESS: 2,
  QA_PASSED: 2,
  QA_FAILED: 2,
  VENDOR_REMEDIATION: 2,
  OUT_FOR_DELIVERY: 2,
  DELIVERED: 3,
  PAYMENT_RELEASE_PENDING: 3,
  PAYMENT_RELEASED: 3,
  COMPLETED: 3,
}

const HALTED: Record<string, string> = {
  CANCELLED: 'This order was cancelled.',
  VENDOR_REJECTED: 'The store could not take this order.',
  FAILED_DELIVERY: 'Delivery of this order was not successful.',
  REFUND_INITIATED: 'This order will not continue. Your refund is on the way.',
}

interface JourneyEvent {
  to_state: string
  created_at: string
}

export function journey(status: string, events: JourneyEvent[] = []) {
  // Disputes can open at different points, so they keep the furthest step already reached.
  const current = STEP[status] ?? Math.max(-1, ...events.map((e) => STEP[e.to_state] ?? -1))
  return {
    halted: HALTED[status] ?? null,
    current,
    steps: JOURNEY.map((step, i) => {
      // In order of preference: "out for delivery" is timed from leaving, else from pick-up.
      const reached = step.states.map((s) => events.find((e) => e.to_state === s)).find(Boolean)
      return { label: step.label, done: i <= current, at: i <= current ? (reached?.created_at ?? null) : null }
    }),
  }
}
