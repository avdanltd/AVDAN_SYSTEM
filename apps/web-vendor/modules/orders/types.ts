import type { OrderStatus } from '@avdan/types'

export interface OrderItem {
  id: string
  product_id: string
  /** Snapshot of the product's name at order time (migration 0015). */
  product_name: string
  /** Snapshot of the product's primary image at order time (migration 0015). */
  product_image_url: string | null
  /** The vendor's own price per unit. The API swaps in vendor_price_kobo for vendors. */
  price_kobo: number
  quantity: number
  /** price_kobo x quantity, on the vendor's price. */
  subtotal_kobo: number
  /** Selected size or unit. */
  size?: string | null
  /** Selected colour. The schema declares it; the vendor serialiser does not fill it yet. */
  color?: string | null
}

export interface OrderEvent {
  id: string
  from_state: string | null
  to_state: string
  actor_role: string | null
  /** Always null for vendors. */
  metadata: Record<string, unknown> | null
  created_at: string
}

export interface VendorOrder {
  id: string
  /** The customer's name. Show the first name only. The API withholds address, phone, email and
   * id from vendors on purpose. */
  customer_name?: string | null
  status: OrderStatus
  /** vendor_total_kobo: the vendor's own total, never what the customer paid. */
  total_kobo: number
  created_at: string
  updated_at: string
  items?: OrderItem[]
  /** The customer's optional note to the seller (max 300 characters). */
  customer_note?: string | null
}

export interface VendorOrderDetail extends VendorOrder {
  events?: OrderEvent[]
}
