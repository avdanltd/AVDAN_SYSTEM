import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface WishlistState {
  ids: string[]
  has: (id: string) => boolean
  toggle: (id: string) => boolean
}

/**
 * Saved products. Held on this device until the wishlist endpoint exists; the service layer will
 * then sync it to the account and this store becomes the local cache.
 */
export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      ids: [],
      has: (id) => get().ids.includes(id),
      toggle: (id) => {
        const saved = get().ids.includes(id)
        set({ ids: saved ? get().ids.filter((x) => x !== id) : [id, ...get().ids] })
        return !saved
      },
    }),
    { name: 'avdan_wishlist' },
  ),
)
