export interface ProductListing {
  id: string
  vendor_id: string
  vendor_name: string
  vendor_slug: string
  vendor_city?: string | null
  vendor_state?: string | null
  /** False when the vendor has switched their store off (browse only, no orders). */
  vendor_is_open?: boolean
  /** Average of visible reviews; 0 with review_count 0 means "no reviews yet". */
  rating?: number
  review_count?: number
  category_id: string | null
  category_name: string | null
  name: string
  description: string | null
  price_kobo: number
  // Pre-discount price, shown struck through, when the platform has discounted this product.
  compare_at_price_kobo?: number | null
  // Extra delivery charge per unit for bulky products, on top of the normal delivery fee.
  special_delivery_fee_kobo?: number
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

export interface ProductDetail extends ProductListing {
  related_products: ProductListing[]
  /** Other stores' products in the same category (topped up), for "You may also like". */
  similar_products?: ProductListing[]
}

export interface ProductsParams {
  page?: number
  limit?: number
  category_id?: string
  vendor_id?: string
  /** Every branch's products for one business. */
  business_slug?: string
  search?: string
  min_price_kobo?: number
  max_price_kobo?: number
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'popular' | 'nearest'
  state?: string
  lga?: string
  near_lat?: string
  near_lng?: string
  /** Only platform-discounted products. */
  deal?: boolean
  /** Only these products (the wishlist). */
  ids?: string[]
}
