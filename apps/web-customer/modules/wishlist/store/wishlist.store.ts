import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import { mirrorToggle } from '@/modules/saved/sync'

interface WishlistState {
  ids: string[]
  has: (id: string) => boolean
  toggle: (id: string) => boolean
  replace: (ids: string[]) => void
}

/**
 * Saved products: the local copy, mirrored to the account while signed in (see modules/saved).
 */
export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      ids: [],
      has: (id) => get().ids.includes(id),
      toggle: (id) => {
        const saved = get().ids.includes(id)
        set({ ids: saved ? get().ids.filter((x) => x !== id) : [id, ...get().ids] })
        mirrorToggle('product', id, !saved)
        return !saved
      },
      replace: (ids) => set({ ids }),
    }),
    { name: 'avdan_wishlist' },
  ),
)
