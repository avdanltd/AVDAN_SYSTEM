export interface Category {
  id: string
  name: string
  slug: string
  description: string | null
  icon: string | null
  /** Set on a sub-category: the top-level category it sits under. */
  parent_id: string | null
  sort_order: number
}

/** Mirrors PublicProductResponse — the shape `GET /products` returns. */
export interface Product {
  id: string
  vendor_id: string
  vendor_name: string
  vendor_slug: string
  vendor_city?: string | null
  vendor_state?: string | null
  /** False when the vendor has switched their store off (browse only, no orders). */
  vendor_is_open?: boolean
  /** Average of visible reviews; review_count 0 = none yet. */
  rating?: number
  review_count?: number
  category_id: string | null
  category_name: string | null
  name: string
  description: string | null
  price_kobo: number
  // Pre-discount price, shown struck through, when the platform has discounted this product.
  compare_at_price_kobo?: number | null
  available: boolean
  stock_qty: number
  image_urls: string[]
  /** Footwear sizes on offer; empty or absent = no size choice. */
  sizes?: string[]
  size_stock?: Record<string, number>
  /** Colours on offer; empty or absent = no colour choice. */
  colors?: string[]
  /** Units left per "size|colour" when the product has colours. */
  variant_stock?: Record<string, number>
  /** A price per size or unit; empty or absent = one price for all. */
  size_prices?: Record<string, { price_kobo: number; compare_at_price_kobo?: number | null }>
  created_at: string
}

export interface PaginatedProducts {
  items: Product[]
  total: number
  page: number
  page_size: number
}

export interface Vendor {
  id: string
  name: string
  slug: string
  description: string | null
  logo_url: string | null
  status: string
  city?: string | null
  state?: string | null
  /** The vendor's own on/off switch; undefined on older responses means open. */
  is_open?: boolean
  /** Straight-line km from the customer; only present when listed nearest-first. */
  distance_km?: number | null
  rating: number
  /** 0 = nobody has reviewed this vendor yet (then `rating` is meaningless). */
  review_count?: number
  created_at: string
  /** Set when this store is one branch of a business: show one brand row with N branches. */
  business_slug?: string | null
  business_name?: string | null
  branch_count?: number
  branch_places?: string[]
}

export interface VendorDetail extends Vendor {
  products: Array<{
    id: string
    name: string
    description: string | null
    price_kobo: number
    available: boolean
    stock_qty: number
    image_urls: string[]
    category_name: string | null
  }>
}

export interface OrderItem {
  id: string
  product_id: string
  product_name: string
  product_image_url: string | null
  price_kobo: number
  quantity: number
  subtotal_kobo: number
}

export interface OrderEvent {
  from_state: string | null
  to_state: string
  actor_role: string | null
  created_at: string
}

export interface DeliveryAddress {
  street: string
  city: string
  state: string
  country?: string
  // Local government area and a nearby landmark, to help the rider find the door.
  lga?: string | null
  landmark?: string | null
  notes?: string | null
  // Who the rider calls on arrival.
  phone?: string | null
  // Where to deliver — drives the distance-based delivery fee.
  lat: number
  lng: number
}

export interface CustomerOrder {
  id: string
  customer_id: string
  vendor_id: string
  vendor_name?: string | null
  status: string
  total_kobo: number
  delivery_fee_kobo: number
  delivery_address: DeliveryAddress
  // Handover code; the API sends it only to the customer, only while out for delivery.
  delivery_code?: string | null
  items: OrderItem[]
  created_at: string
  updated_at: string
  events?: OrderEvent[]
}

export interface PaginatedOrders {
  items: CustomerOrder[]
  total: number
  page: number
  page_size: number
}

export interface InitiatePaymentResult {
  payment_url: string
  reference: string
  escrow_id: string
}

export interface VerifyPaymentResult {
  paid: boolean
  order_id: string
  status: string
}

export type ProductSort = 'newest' | 'price_asc' | 'price_desc' | 'popular' | 'nearest'

/**
 * A line in the cart.
 *
 * The vendor is captured per item because `POST /orders` accepts a single `vendor_id` — the
 * backend has no concept of a basket spanning vendors. The cart therefore groups by vendor and
 * checks out one vendor at a time; see `cart.store.ts`.
 */
export interface CartLine {
  productId: string
  name: string
  priceKobo: number
  quantity: number
  imageUrl: string | null
  stockQty: number
  vendorId: string
  vendorName: string
  /** Footwear: the chosen size. The same shoe in two sizes is two lines. */
  size?: string | null
  /** The chosen colour. The same item in two colours is two lines. */
  color?: string | null
  /** True when stockQty is this size's own stock rather than shared by the product. */
  perSize?: boolean
}

/** Mirrors PendingDeliveryCode in services/orders/schemas.py. */
export interface PendingDeliveryCode {
  order_id: string
  vendor_name: string | null
  delivery_code: string
}
