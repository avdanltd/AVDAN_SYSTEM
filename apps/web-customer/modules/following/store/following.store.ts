import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface FollowingState {
  ids: string[]
  toggle: (vendorId: string) => boolean
}

/** Followed stores, held on this device until the follow endpoint exists (then synced to the account). */
export const useFollowingStore = create<FollowingState>()(
  persist(
    (set, get) => ({
      ids: [],
      toggle: (vendorId) => {
        const following = get().ids.includes(vendorId)
        set({ ids: following ? get().ids.filter((x) => x !== vendorId) : [vendorId, ...get().ids] })
        return !following
      },
    }),
    { name: 'avdan_following' },
  ),
)
