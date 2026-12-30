import { useEffect, useRef } from 'react'
import { useAuthStore } from '@avdan/mobile'

import { savedService } from '../services/saved.service'
import { useFollowingStore } from '../store/following.store'
import { useWishlistStore } from '../store/wishlist.store'

/**
 * Keeps the wishlist and followed stores in step with the account. When a customer signs in (or the
 * app opens already signed in) this device's lists are added to the account's and the combined
 * lists are shown; when they sign out the lists are cleared so the next person doesn't see them.
 */
export function useSyncSavedLists(): void {
  const customerId = useAuthStore((s) => (s.user?.role === 'customer' ? s.user.id : null))
  const hadCustomer = useRef(false)

  useEffect(() => {
    if (!customerId) {
      if (hadCustomer.current) {
        hadCustomer.current = false
        useWishlistStore.getState().replace([])
        useFollowingStore.getState().replace([])
      }
      return
    }
    hadCustomer.current = true
    let cancelled = false
    savedService
      .merge({ products: useWishlistStore.getState().ids, vendors: useFollowingStore.getState().ids })
      .then((merged) => {
        if (cancelled) return
        useWishlistStore.getState().replace(merged.products)
        useFollowingStore.getState().replace(merged.vendors)
      })
      .catch(() => {}) // offline: keep the device lists, merge on the next open
    return () => {
      cancelled = true
    }
  }, [customerId])
}
