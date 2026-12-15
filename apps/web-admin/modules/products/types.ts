/** vendor: paid to the vendor; shown: before any discount; price: what customers pay. */
export interface OptionPrice {
  vendor: number
  shown: number
  price: number
}

export interface AdminProduct {
  id: string
  vendor_id: string
  vendor_name: string
  category_id: string | null
  category_name: string | null
  name: string
  description: string | null
  image_urls: string[]
  sizes?: string[]
  size_stock?: Record<string, number>
  colors?: string[]
  /** Units per "size|colour" (either part may be empty) when the product has colours. */
  variant_stock?: Record<string, number>
  /** Each size or unit with its own price (kobo); empty or missing = one price for all. */
  size_prices?: Record<string, OptionPrice>
  stock_qty: number
  approval_status: 'PENDING' | 'APPROVED' | 'REJECTED'
  rejection_reason: string | null
  vendor_price_kobo: number
  price_kobo: number
  compare_at_price_kobo: number | null
  discount_type: 'FIXED' | 'PERCENT' | null
  discount_value: number | null
  markup_kobo: number
  pricing_model?: 'MARKUP' | 'COMMISSION'
  commission_percent?: number | null
  /** Extra delivery charge per unit, on top of the normal delivery fee (0 = none). */
  special_delivery_fee_kobo: number
  created_at: string
}

/** One vendor on the Products landing page, with how much of their catalogue is in each state. */
export interface ProductVendorSummary {
  vendor_id: string
  name: string
  status: string
  logo_url: string | null
  total: number
  live: number
  pending: number
  rejected: number
}
