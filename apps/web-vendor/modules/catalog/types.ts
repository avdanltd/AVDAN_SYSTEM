export interface Product {
  id: string
  vendor_id: string
  category_id: string | null
  category_name: string | null
  name: string
  description: string | null
  price_kobo: number
  /** Original price while a platform deal is on: struck through beside the already-discounted price_kobo. */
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

export interface VendorProfile {
  id: string
  name: string
  slug: string
  description: string | null
  logo_url: string | null
  status: string
  zone_id: string | null
  rating: number
  products: Product[]
}

export interface CategoryCommission {
  category_id: string
  percent: number
}
