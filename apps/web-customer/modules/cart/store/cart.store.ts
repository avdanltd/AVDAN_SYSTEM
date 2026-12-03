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
}

/** Identifies a cart line: the product, and its size when it has one. */
export function lineKey(item: Pick<CartItem, 'product_id' | 'size'>): string {
  return item.size ? `${item.product_id}|${item.size}` : item.product_id
}

interface CartStore {
  items: CartItem[]
  vendorId: string | null
  vendorName: string | null
  addItem: (item: CartItem & { vendorName: string }) => void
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
        if (state.vendorId && state.vendorId !== item.vendor_id) return
        set((s) => {
          const existing = s.items.find((i) => lineKey(i) === lineKey(item))
          if (existing) {
            return {
              items: s.items.map((i) =>
                lineKey(i) === lineKey(item)
                  ? { ...i, quantity: i.quantity + item.quantity }
                  : i,
              ),
            }
          }
          return {
            items: [...s.items, item],
            vendorId: item.vendor_id,
            vendorName,
          }
        })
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
                  lineKey(i) === key ? { ...i, quantity } : i,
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
