import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useFollowingStore } from '@/modules/following/store/following.store'
import { useWishlistStore } from '@/modules/wishlist/store/wishlist.store'

import { savedService, type SavedKind } from './services/saved.service'

/** Mirror one toggle to the account. The device list changes first, so a failure never blocks the heart. */
export function mirrorToggle(kind: SavedKind, id: string, nowSaved: boolean): void {
  const { isAuthenticated, user } = useAuthStore.getState()
  if (!isAuthenticated || user?.role !== 'customer') return
  const call = nowSaved ? savedService.save(kind, id) : savedService.unsave(kind, id)
  call.catch(() => {})
}

/** On sign-in: add what this browser held to the account, then show the account's lists. */
export async function syncSavedLists(): Promise<void> {
  const merged = await savedService.merge({
    products: useWishlistStore.getState().ids,
    vendors: useFollowingStore.getState().ids,
  })
  useWishlistStore.getState().replace(merged.products)
  useFollowingStore.getState().replace(merged.vendors)
}

/** On sign-out: the next person on this browser must not see the lists. */
export function clearSavedLists(): void {
  useWishlistStore.getState().replace([])
  useFollowingStore.getState().replace([])
}
