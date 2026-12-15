import type { Product } from '@/modules/catalog/types'

export const LOW_STOCK = 5

export type StockState = 'in' | 'low' | 'out'
export type InventoryFilter = 'all' | 'in' | 'low' | 'out' | 'hidden'
export type InventorySort = 'name' | 'price' | 'stock' | 'category' | 'best' | 'worst'

export const stockState = (p: Product): StockState =>
  p.stock_qty <= 0 ? 'out' : p.stock_qty <= LOW_STOCK ? 'low' : 'in'

export const FILTERS: { value: InventoryFilter; label: string }[] = [
  { value: 'all', label: 'All products' },
  { value: 'in', label: 'In stock' },
  { value: 'low', label: 'Low stock' },
  { value: 'out', label: 'Out of stock' },
  { value: 'hidden', label: 'Hidden' },
]

export const SORTS: { value: InventorySort; label: string }[] = [
  { value: 'name', label: 'Name' },
  { value: 'price', label: 'Price' },
  { value: 'stock', label: 'Stock' },
  { value: 'category', label: 'Category' },
  { value: 'best', label: 'Best selling' },
  { value: 'worst', label: 'Worst selling' },
]

const COMPARE: Record<InventorySort, (a: Product, b: Product) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  price: (a, b) => a.price_kobo - b.price_kobo,
  stock: (a, b) => a.stock_qty - b.stock_qty,
  category: (a, b) => (a.category_name ?? '').localeCompare(b.category_name ?? ''),
  best: (a, b) => (b.units_sold ?? 0) - (a.units_sold ?? 0),
  worst: (a, b) => (a.units_sold ?? 0) - (b.units_sold ?? 0),
}

export function matches(p: Product, filter: InventoryFilter) {
  if (filter === 'all') return true
  if (filter === 'hidden') return !p.available
  // "In stock" includes the ones running low: they can still be bought.
  if (filter === 'in') return p.stock_qty > 0
  return stockState(p) === filter
}

/** Sold-out products always come first: they are the ones that need attention. */
export function arrange(products: Product[], search: string, filter: InventoryFilter, sort: InventorySort) {
  const needle = search.trim().toLowerCase()
  return products
    .filter((p) => matches(p, filter) && (!needle || p.name.toLowerCase().includes(needle)))
    .sort(
      (a, b) =>
        Number(stockState(b) === 'out') - Number(stockState(a) === 'out') || COMPARE[sort](a, b) || a.name.localeCompare(b.name),
    )
}

export function inventoryCounts(products: Product[]): Record<InventoryFilter, number> {
  return Object.fromEntries(FILTERS.map((f) => [f.value, products.filter((p) => matches(p, f.value)).length])) as Record<InventoryFilter, number>
}

export interface StockField {
  key: string
  label: string
  value: number
}

export interface StockLayout {
  kind: 'single' | 'sizes' | 'matrix'
  /** Matrix only: the colours across and the sizes down. Cells use the server's own "size|colour" keys. */
  colours: string[]
  sizes: string[]
  fields: StockField[]
}

/**
 * How a product's stock is counted. Keys are the server's, case and all, so a save never
 * invents or renames a combination: one entry per existing key.
 */
export function stockLayout(p: Product): StockLayout {
  const variant = p.variant_stock ?? {}
  if ((p.colors?.length ?? 0) > 0 && Object.keys(variant).length > 0) {
    const sizes = [...new Set(Object.keys(variant).map((k) => k.split('|')[0] ?? ''))]
    return {
      kind: 'matrix',
      colours: p.colors ?? [],
      sizes,
      fields: Object.entries(variant).map(([key, value]) => ({ key, label: key.split('|').filter(Boolean).join(' · '), value })),
    }
  }
  const sizeStock = p.size_stock ?? {}
  if (Object.keys(sizeStock).length > 0) {
    const order = (p.sizes ?? []).filter((s) => s in sizeStock)
    const sizes = [...order, ...Object.keys(sizeStock).filter((s) => !order.includes(s))]
    return { kind: 'sizes', colours: [], sizes, fields: sizes.map((s) => ({ key: s, label: s, value: sizeStock[s] ?? 0 })) }
  }
  return { kind: 'single', colours: [], sizes: [], fields: [{ key: 'total', label: 'Units in stock', value: p.stock_qty }] }
}
