import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface CartItem {
  product_id: string
  vendor_id: string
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

interface CartStore {
  items: CartItem[]
  vendorId: string | null
  vendorName: string | null
  /** False when nothing was added: another vendor's cart, or all available are already in it. */
  addItem: (item: CartItem & { vendorName: string }) => boolean
  removeItem: (key: string) => void
  updateQuantity: (key: string, quantity: number) => void
  clearCart: () => void
  totalKobo: () => number
  itemCount: () => number
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      vendorId: null,
      vendorName: null,

      addItem: ({ vendorName, ...item }) => {
        const state = get()
        // If different vendor, the component must handle the confirmation before calling addItem
        if (state.vendorId && state.vendorId !== item.vendor_id) return false
        const max = item.max ?? Number.POSITIVE_INFINITY
        const held = state.items.find((i) => lineKey(i) === lineKey(item))?.quantity ?? 0
        const quantity = Math.min(held + item.quantity, max)
        if (quantity <= held) return false
        set((s) => {
          const existing = s.items.find((i) => lineKey(i) === lineKey(item))
          if (existing) {
            return {
              items: s.items.map((i) =>
                lineKey(i) === lineKey(item)
                  ? { ...i, quantity, max: item.max }
                  : i,
              ),
            }
          }
          return {
            items: [...s.items, { ...item, quantity }],
            vendorId: item.vendor_id,
            vendorName,
          }
        })
        return true
      },

      removeItem: (key) =>
        set((s) => {
          const items = s.items.filter((i) => lineKey(i) !== key)
          return {
            items,
            vendorId: items.length > 0 ? s.vendorId : null,
            vendorName: items.length > 0 ? s.vendorName : null,
          }
        }),

      updateQuantity: (key, quantity) =>
        set((s) => {
          const items =
            quantity <= 0
              ? s.items.filter((i) => lineKey(i) !== key)
              : s.items.map((i) =>
                  lineKey(i) === key ? { ...i, quantity: Math.min(quantity, i.max ?? quantity) } : i,
                )
          return {
            items,
            vendorId: items.length > 0 ? s.vendorId : null,
            vendorName: items.length > 0 ? s.vendorName : null,
          }
        }),

      clearCart: () => set({ items: [], vendorId: null, vendorName: null }),

      totalKobo: () =>
        get().items.reduce((sum, i) => sum + i.price_kobo * i.quantity, 0),

      itemCount: () => get().items.reduce((sum, i) => sum + i.quantity, 0),
    }),
    { name: 'avdan-cart' },
  ),
)
