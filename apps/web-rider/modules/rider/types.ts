import type { OrderStatus } from '@avdan/types'

export interface RiderProfile {
  id: string
  user_id: string
  zone_id: string | null
  online: boolean
  vehicle_type: string | null
  lat: number | null
  lng: number | null
  /** Average customer rating (0 = none yet) and how many ratings it is based on. */
  rating?: number
  review_count?: number
}

export interface OrderItem {
  id: string
  product_id: string
  product_name: string
  price_kobo: number
  quantity: number
  subtotal_kobo: number
}

export interface RiderOrder {
  id: string
  customer_id: string
  /** Customer's name, so the rider can tell orders apart. Address and phone stay hidden until hub handoff. */
  customer_name?: string | null
  vendor_id: string
  status: OrderStatus
  total_kobo: number
  /** What this rider is paid for this delivery — the rider's 80% share of the
   * delivery fee (AVDAN keeps 20%; `delivery_commission_percent`, see `PaymentService.release_rider_payout`). Never the order total. */
  delivery_fee_kobo: number
  delivery_address: {
    street?: string
    city?: string
    state?: string
    lga?: string
    /** A nearby landmark the customer gave, to find the door. */
    landmark?: string
    /** Customer's contact number, for calling on arrival. */
    phone?: string | null
    [key: string]: unknown
  }
  hub_id: string | null
  hub_name: string | null
  hub_address?: string | null
  hub_description?: string | null
  hub_lat: number | null
  hub_lng: number | null
  items: OrderItem[]
  created_at: string
  updated_at: string
}

export type RiderOrderAction = 'pickup' | 'transit' | 'arrived-at-hub' | 'confirm-pickup' | 'deliver' | 'fail'

// Statuses where the hub leg is still ahead of (or in progress for) the rider — mirrors
// app-rider's HUB_RELEVANT_STATUSES. Hidden once OUT_FOR_DELIVERY: the hub stop is behind the
// rider by then and the delivery address is what matters.
export const HUB_RELEVANT_STATUSES = new Set([
  'READY_FOR_PICKUP', 'PICKED_UP', 'IN_TRANSIT_TO_HUB', 'ARRIVED_AT_HUB', 'AT_HUB',
  'QA_IN_PROGRESS', 'QA_PASSED', 'QA_FAILED', 'VENDOR_REMEDIATION',
])

export interface Bank {
  name: string
  code: string
}

export interface VerifiedAccount {
  account_name: string
  account_number: string
}

export interface PayoutAccount {
  has_payout_account: boolean
  account_number: string | null
  bank_name: string | null
  account_name: string | null
}

export const ORDER_ACTIONS: Record<string, { action: RiderOrderAction; label: string; variant: 'default' | 'destructive' }[]> = {
  READY_FOR_PICKUP: [{ action: 'pickup', label: 'Confirm Pickup', variant: 'default' }],
  PICKED_UP: [{ action: 'transit', label: 'Mark In Transit to Hub', variant: 'default' }],
  IN_TRANSIT_TO_HUB: [{ action: 'arrived-at-hub', label: 'Mark Arrived at Hub', variant: 'default' }],
  // The hub agent's QA-pass action stops at QA_PASSED (services/qa/service.py) rather than
  // auto-chaining to OUT_FOR_DELIVERY, so the rider must independently confirm they've collected
  // the parcel back from the hub. This used to call 'deliver' (→ DELIVERED), a transition the
  // state machine has never allowed directly from QA_PASSED — it would fail every time.
  QA_PASSED: [{ action: 'confirm-pickup', label: 'Confirm Pickup from Hub', variant: 'default' }],
  OUT_FOR_DELIVERY: [
    { action: 'deliver', label: 'Confirm Delivered', variant: 'default' },
    { action: 'fail', label: 'Report Failed Delivery', variant: 'destructive' },
  ],
}
