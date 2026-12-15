import type { Category, Product } from '../types'
import { onDeal } from './staged-changes'

export const LOW_STOCK_MAX = 5

/** Filter values double as the `?show=` URL values the alerts link to. */
export type StatusFilter = 'all' | 'available' | 'low' | 'out_of_stock' | 'unavailable' | 'awaiting' | 'rejected' | 'deal'

/** The one badge a product wears. Approval first, then stock, then the vendor's own switch. */
export type ProductBadge = 'awaiting' | 'rejected' | 'out_of_stock' | 'low' | 'unavailable' | 'available'

export function badgeOf(p: Product): ProductBadge {
  if (p.approval_status === 'PENDING') return 'awaiting'
  if (p.approval_status === 'REJECTED') return 'rejected'
  if (p.stock_qty <= 0) return 'out_of_stock'
  if (!p.available) return 'unavailable'
  return p.stock_qty <= LOW_STOCK_MAX ? 'low' : 'available'
}

export const BADGE_LABEL: Record<ProductBadge, string> = {
  awaiting: 'Awaiting approval',
  rejected: 'Rejected',
  out_of_stock: 'Out of stock',
  low: 'Low stock',
  unavailable: 'Unavailable',
  available: 'Available',
}

export const FILTERS: { value: StatusFilter; label: string; alert?: boolean }[] = [
  { value: 'all', label: 'All' },
  { value: 'available', label: 'Available' },
  { value: 'low', label: 'Low stock', alert: true },
  { value: 'out_of_stock', label: 'Out of stock', alert: true },
  { value: 'unavailable', label: 'Unavailable' },
  { value: 'awaiting', label: 'Awaiting approval', alert: true },
  { value: 'rejected', label: 'Rejected', alert: true },
  { value: 'deal', label: 'On deal' },
]

export function matchesFilter(p: Product, filter: StatusFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'deal') return onDeal(p)
  const badge = badgeOf(p)
  // Low-stock products can still be bought, so they count as available too.
  if (filter === 'available') return badge === 'available' || badge === 'low'
  return badge === filter
}

export function statusCounts(products: Product[]): Record<StatusFilter, number> {
  return Object.fromEntries(FILTERS.map((f) => [f.value, products.filter((p) => matchesFilter(p, f.value)).length])) as Record<StatusFilter, number>
}

export const isStatusFilter = (v: string | undefined): v is StatusFilter => FILTERS.some((f) => f.value === v)

export type CatalogSort = 'name' | 'price' | 'stock'
export function sortProducts(products: Product[], sort: CatalogSort, descending: boolean): Product[] {
  const dir = descending ? -1 : 1
  const cmp = {
    name: (a: Product, b: Product) => a.name.localeCompare(b.name),
    price: (a: Product, b: Product) => a.price_kobo - b.price_kobo,
    stock: (a: Product, b: Product) => a.stock_qty - b.stock_qty,
  }[sort]
  return [...products].sort((a, b) => dir * cmp(a, b) || a.name.localeCompare(b.name))
}

/** Categories ordered parent-first with their sub-categories, labelled "Fashion › Men's shoes". */
export function categoryOptions(categories: Category[]): { id: string; label: string }[] {
  const tops = categories.filter((c) => !c.parent_id)
  const out: { id: string; label: string }[] = []
  for (const top of tops) {
    out.push({ id: top.id, label: top.name })
    for (const sub of categories.filter((c) => c.parent_id === top.id)) {
      out.push({ id: sub.id, label: `${top.name} › ${sub.name}` })
    }
  }
  return out
}

export const parentCategories = (cats: Category[]) => cats.filter((c) => !c.parent_id)
export const childCategories = (cats: Category[], parentId: string) => cats.filter((c) => c.parent_id === parentId)
/** Split a saved category_id into the parent and child pickers. */
export function splitCategory(cats: Category[], id: string | null | undefined): { parentId: string; childId: string } {
  const c = cats.find((x) => x.id === id)
  if (!c) return { parentId: '', childId: '' }
  return c.parent_id ? { parentId: c.parent_id, childId: c.id } : { parentId: c.id, childId: '' }
}
