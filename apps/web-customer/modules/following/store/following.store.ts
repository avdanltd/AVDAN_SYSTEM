import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import { mirrorToggle } from '@/modules/saved/sync'

interface FollowingState {
  ids: string[]
  toggle: (vendorId: string) => boolean
  replace: (ids: string[]) => void
}

/** Followed stores: kept here as the local copy, and mirrored to the account while signed in. */
export const useFollowingStore = create<FollowingState>()(
  persist(
    (set, get) => ({
      ids: [],
      toggle: (vendorId) => {
        const following = get().ids.includes(vendorId)
        set({ ids: following ? get().ids.filter((x) => x !== vendorId) : [vendorId, ...get().ids] })
        mirrorToggle('vendor', vendorId, !following)
        return !following
      },
      replace: (ids) => set({ ids }),
    }),
    { name: 'avdan_following' },
  ),
)
