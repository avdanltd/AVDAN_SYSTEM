import type { Category, Product } from '../types'

export type StatusFilter = 'all' | 'available' | 'awaiting' | 'rejected' | 'out_of_stock'

/**
 * Which filter a product falls under. The buckets don't overlap: awaiting approval or rejected
 * wins regardless of stock; an approved product is out of stock at 0 units, otherwise available
 * (when switched on). Mirrors web-vendor.
 */
export function statusOf(p: Product): Exclude<StatusFilter, 'all'> | null {
  if (p.approval_status === 'PENDING') return 'awaiting'
  if (p.approval_status === 'REJECTED') return 'rejected'
  if (p.stock_qty <= 0) return 'out_of_stock'
  return p.available ? 'available' : null
}

export function statusCounts(products: Product[]): Record<StatusFilter, number> {
  const counts: Record<StatusFilter, number> = {
    all: products.length,
    available: 0,
    awaiting: 0,
    rejected: 0,
    out_of_stock: 0,
  }
  for (const p of products) {
    const s = statusOf(p)
    if (s) counts[s] += 1
  }
  return counts
}

/** Categories parent-first with their sub-categories, labelled "Fashion › Men's shoes". */
export function categoryOptions(categories: Category[]): { id: string; label: string }[] {
  const out: { id: string; label: string }[] = []
  for (const top of categories.filter((c) => !c.parent_id)) {
    out.push({ id: top.id, label: top.name })
    for (const sub of categories.filter((c) => c.parent_id === top.id)) {
      out.push({ id: sub.id, label: `${top.name} › ${sub.name}` })
    }
  }
  return out
}

export type ListingTone = 'ok' | 'info' | 'warn' | 'danger' | 'soft'

export interface ListingBadge {
  label: string
  tone: ListingTone
}

/**
 * The one badge a product shows in lists. Approval wins over everything (only APPROVED products
 * are public); an approved one then reads by stock before it reads by the availability switch.
 * Low stock is 1-5 units.
 */
export function listingBadge(p: Product): ListingBadge {
  if (p.approval_status === 'PENDING') return { label: 'Awaiting approval', tone: 'warn' }
  if (p.approval_status === 'REJECTED') return { label: 'Rejected', tone: 'danger' }
  if (p.stock_qty <= 0) return { label: 'Out of stock', tone: 'danger' }
  if (p.stock_qty <= 5) return { label: 'Low stock', tone: 'warn' }
  if (!p.available) return { label: 'Unavailable', tone: 'soft' }
  return { label: 'Available', tone: 'ok' }
}

/** A platform deal: AVDAN has already discounted the price; the old price is shown struck through. */
export const onPlatformDeal = (p: Product): boolean =>
  p.compare_at_price_kobo != null && p.compare_at_price_kobo > p.price_kobo

export const hasSpecialFee = (p: Product): boolean => (p.special_delivery_fee_kobo ?? 0) > 0

/** Priced per size/unit: the headline price is the lowest of them. */
export const pricedBySize = (p: Product): boolean => Object.keys(p.size_prices ?? {}).length > 0

/** Stock is counted per size or per size and colour rather than as one number. */
export const isVariantProduct = (p: Product): boolean =>
  (p.sizes ?? []).length > 0 || (p.colors ?? []).length > 0 || Object.keys(p.size_stock ?? {}).length > 0 || Object.keys(p.variant_stock ?? {}).length > 0
