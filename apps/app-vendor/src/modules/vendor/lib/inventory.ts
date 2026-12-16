import type { Product } from '../types'

export const LOW_STOCK = 5

export type StockState = 'in' | 'low' | 'out'
export type InventoryFilter = 'all' | 'in' | 'low' | 'out' | 'hidden'
export type InventorySort = 'name' | 'price' | 'stock' | 'category' | 'best' | 'worst'

export const stockState = (p: Product): StockState =>
  p.stock_qty <= 0 ? 'out' : p.stock_qty <= LOW_STOCK ? 'low' : 'in'

export const FILTERS: { value: InventoryFilter; label: string }[] = [
  { value: 'all', label: 'All' },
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
  const counts: Record<InventoryFilter, number> = { all: products.length, in: 0, low: 0, out: 0, hidden: 0 }
  for (const p of products) {
    for (const f of ['in', 'low', 'out', 'hidden'] as const) if (matches(p, f)) counts[f] += 1
  }
  return counts
}

export const isInventoryFilter = (v: unknown): v is InventoryFilter =>
  typeof v === 'string' && FILTERS.some((f) => f.value === v)

/** "1 out of stock (hidden from customers until restocked). 2 running low." or null when all is well. */
export function inventorySummary(counts: Record<InventoryFilter, number>): { title: string; text: string } | null {
  if (counts.out === 0 && counts.low === 0) return null
  const parts: string[] = []
  if (counts.out > 0) parts.push(`${counts.out} out of stock`)
  if (counts.low > 0) parts.push(`${counts.low} running low`)
  return {
    title: parts.join(' · '),
    text:
      counts.out > 0
        ? 'Out-of-stock products are hidden from customers until restocked.'
        : 'Restock soon so customers can keep ordering.',
  }
}
