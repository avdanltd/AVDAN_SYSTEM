import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface CartItem {
  product_id: string
  vendor_id: string
  /** The store's name, for grouping the cart by store. */
  vendorName: string
  /** For the store link; carts saved before this field fall back to the store list. */
  vendorSlug?: string
  name: string
  price_kobo: number
  quantity: number
  image_url: string | null
  /** Footwear: the chosen size. The same shoe in two sizes is two lines. */
  size?: string | null
  /** The chosen colour. The same item in two colours is two lines. */
  color?: string | null
  /** The most that can be bought of this line (stock of the product, or of the size). */
  max?: number
}

/** Identifies a cart line: the product, with its size and colour when it has them. */
export function lineKey(item: Pick<CartItem, 'product_id' | 'size' | 'color'>): string {
  return [item.product_id, item.size, item.color].filter(Boolean).join('|')
}

/** The cart's lines for one store. A cart can hold several stores; each becomes its own order. */
export interface CartGroup {
  vendorId: string
  vendorName: string
  vendorSlug?: string
  items: CartItem[]
  subtotalKobo: number
}

export function groupByStore(items: CartItem[]): CartGroup[] {
  const groups = new Map<string, CartGroup>()
  for (const item of items) {
    const g = groups.get(item.vendor_id) ?? { vendorId: item.vendor_id, vendorName: item.vendorName, vendorSlug: item.vendorSlug, items: [], subtotalKobo: 0 }
    g.items.push(item)
    g.subtotalKobo += item.price_kobo * item.quantity
    groups.set(item.vendor_id, g)
  }
  return [...groups.values()]
}

interface CartStore {
  items: CartItem[]
  /** False when nothing was added: all available are already in the cart. */
  addItem: (item: CartItem) => boolean
  removeItem: (key: string) => void
  updateQuantity: (key: string, quantity: number) => void
  clearCart: () => void
  totalKobo: () => number
  itemCount: () => number
}

/** Lines are identified by store as well as product, so the same key in two stores can't clash. */
export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (item) => {
        const max = item.max ?? Number.POSITIVE_INFINITY
        const held = get().items.find((i) => lineKey(i) === lineKey(item))?.quantity ?? 0
        const quantity = Math.min(held + item.quantity, max)
        if (quantity <= held) return false
        set((s) => {
          const existing = s.items.find((i) => lineKey(i) === lineKey(item))
          return existing
            ? { items: s.items.map((i) => (lineKey(i) === lineKey(item) ? { ...i, quantity, max: item.max } : i)) }
            : { items: [...s.items, { ...item, quantity }] }
        })
        return true
      },

      removeItem: (key) => set((s) => ({ items: s.items.filter((i) => lineKey(i) !== key) })),

      updateQuantity: (key, quantity) =>
        set((s) => ({
          items:
            quantity <= 0
              ? s.items.filter((i) => lineKey(i) !== key)
              : s.items.map((i) => (lineKey(i) === key ? { ...i, quantity: Math.min(quantity, i.max ?? quantity) } : i)),
        })),

      clearCart: () => set({ items: [] }),

      totalKobo: () => get().items.reduce((sum, i) => sum + i.price_kobo * i.quantity, 0),

      itemCount: () => get().items.reduce((sum, i) => sum + i.quantity, 0),
    }),
    {
      name: 'avdan-cart',
      version: 1,
      // Carts saved before multi-store held one store, named once at the top: move the name onto each line.
      migrate: (persisted) => {
        const old = persisted as { items?: CartItem[]; vendorName?: string | null }
        return { items: (old.items ?? []).map((i) => ({ ...i, vendorName: i.vendorName ?? old.vendorName ?? 'Store' })) } as CartStore
      },
    },
  ),
)
