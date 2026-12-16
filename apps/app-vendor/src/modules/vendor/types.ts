/** Mirrors VendorDetailResponse — `GET /vendors/me` embeds the vendor's products and payout
 *  state, so there is no separate list-my-products endpoint to call. */
export interface VendorDetail extends VendorProfile {
  products: Product[]
  has_payout_account: boolean
  payout_bank_name: string | null
  payout_account_name: string | null
}

/** Mirrors VendorResponse in services/vendor/schemas.py. */
export interface VendorProfile {
  id: string
  name: string
  slug: string
  description: string | null
  logo_url: string | null
  status: string
  is_open: boolean
  zone_id: string | null
  address: string | null
  street: string | null
  city: string | null
  state: string | null
  lga: string | null
  landmark: string | null
  lat: number | null
  lng: number | null
  rating: number
  created_at: string
}

export interface Product {
  id: string
  vendor_id: string
  category_id: string | null
  category_name: string | null
  name: string
  description: string | null
  price_kobo: number
  /** Original price while a platform deal is on (struck through beside the discounted price_kobo). */
  compare_at_price_kobo?: number | null
  /** Per unit, paid by the customer. Read-only for vendors. */
  special_delivery_fee_kobo?: number
  pricing_model?: 'MARKUP' | 'COMMISSION'
  commission_percent?: number | null
  /** What the vendor is paid per unit. */
  vendor_earning_kobo?: number | null
  // PENDING until an admin approves it and sets the price customers see.
  approval_status?: 'PENDING' | 'APPROVED' | 'REJECTED'
  rejection_reason?: string | null
  available: boolean
  stock_qty: number
  /** Units on paid orders that were not called off. */
  units_sold?: number
  image_urls: string[]
  sizes?: string[]
  size_stock?: Record<string, number>
  colors?: string[]
  /** Units per "size|colour"; used instead of size_stock when the product has colours. */
  variant_stock?: Record<string, number>
  /** The vendor's own price per size or unit, in kobo. */
  size_prices?: Record<string, number>
}

export interface Category {
  id: string
  name: string
  slug: string
  icon: string | null
  parent_id: string | null
  sort_order: number
  /** Footwear or clothing: stock is entered per size. */
  size_type?: 'shoe' | 'clothing' | null
}

export interface OrderItem {
  id: string
  product_id: string
  product_name: string
  /** Snapshot of the product's primary image at order time (migration 0015). */
  product_image_url: string | null
  price_kobo: number
  quantity: number
  subtotal_kobo: number
  /** Selected size or unit. */
  size?: string | null
  /** Selected colour. */
  color?: string | null
}

/** One step in an order's history. `metadata` is always null for vendors. */
export interface OrderEvent {
  id: string
  from_state: string | null
  to_state: string
  created_at: string
}

export interface VendorOrder {
  id: string
  // The customer's name only. The API withholds their address, phone, email and id from vendors
  // on purpose, so vendors don't deal with customers outside AVDAN.
  customer_name?: string | null
  vendor_id: string
  status: string
  total_kobo: number
  items: OrderItem[]
  created_at: string
  updated_at: string
  /** The customer's optional note to the seller (max 300 characters). */
  customer_note?: string | null
  /** Present on the single-order response only. */
  events?: OrderEvent[]
}

export interface PaginatedOrders {
  items: VendorOrder[]
  total: number
  page: number
  page_size: number
}

export interface VendorAnalytics {
  vendor_id: string
  total_orders: number
  active_orders: number
  completed_orders: number
  total_revenue_kobo: number
  pending_release_kobo: number
  commission_rate: number
  rejection_count: number
  rejection_rate_pct: number
}

export type VendorOrderAction = 'accept' | 'reject' | 'ready'

/**
 * What the vendor can do from each status. `PAID` is the only state that offers a choice —
 * accepting advances two states in one request (PAID → VENDOR_ACCEPTED → PREPARING, see
 * `OrderService.accept_order`), which is why there is no separate "start preparing" action.
 */
export const ORDER_ACTIONS: Record<
  string,
  { action: VendorOrderAction; label: string; variant: 'default' | 'destructive' }[]
> = {
  PAID: [
    { action: 'accept', label: 'Accept order', variant: 'default' },
    { action: 'reject', label: 'Reject order', variant: 'destructive' },
  ],
  PREPARING: [{ action: 'ready', label: 'Mark ready for pickup', variant: 'default' }],
}

/**
 * Orders the vendor still has to act on or is still responsible for.
 * PENDING is included deliberately: `/orders/vendor/incoming` returns unpaid orders too, and
 * filing those under "Completed" would be plainly wrong — the customer simply has not paid yet.
 */
export const ACTIVE_STATUSES = new Set([
  'PENDING',
  'PAID',
  'VENDOR_ACCEPTED',
  'PREPARING',
  'READY_FOR_PICKUP',
  // Everything from here on is out of the vendor's hands but still mid-delivery, not
  // "Completed" — omitting these mislabeled every order past pickup as done the moment a rider
  // took it, hours or days before it actually reached the customer.
  'PICKED_UP',
  'IN_TRANSIT_TO_HUB',
  'ARRIVED_AT_HUB',
  'AT_HUB',
  'QA_IN_PROGRESS',
  'QA_PASSED',
  'QA_FAILED',
  'VENDOR_REMEDIATION',
  'OUT_FOR_DELIVERY',
])

/* ── Payout ───────────────────────────────────────────────────────────────── */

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

/** One message between this store and the AVDAN team (GET /vendors/me/messages). */
export interface VendorMessage {
  id: string
  sender_role: 'admin' | 'vendor'
  body: string
  created_at: string
  read: boolean
}

export type { BusinessSuggestion, MyBusinessStatus } from '@avdan/types'

export interface CategoryCommission {
  category_id: string
  percent: number
}
