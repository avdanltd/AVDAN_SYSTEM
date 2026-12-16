import { useCallback } from 'react'
import { toast } from '@avdan/mobile'

import { useVendorProfile } from '@/modules/vendor/hooks/use-vendor'
import { SUSPENDED_MESSAGE, useGateStore } from '../store/gate.store'

/** What the server can say about a store on `GET /vendors/me` (`status`). */
export type AccountStatus = 'pending' | 'active' | 'rejected' | 'suspended'

function normalise(raw: string | undefined): AccountStatus | null {
  const s = raw?.toLowerCase()
  return s === 'pending' || s === 'active' || s === 'rejected' || s === 'suspended' ? s : null
}

/**
 * The signed-in store's account state. It shares the `vendor-profile` query with every other
 * screen, so there is one request. An unknown or missing status is never treated as "may sell".
 * The server decides what is allowed; this only mirrors it.
 */
export function useAccountGate() {
  const query = useVendorProfile()
  const vendor = query.data
  const status = normalise(vendor?.status)
  return {
    vendor,
    status,
    /** First load in flight (a load paused for lack of a network is not "loading": it is offline). */
    isLoading: query.isPending && query.fetchStatus !== 'paused',
    isError: query.isError,
    refetch: query.refetch,
    isRefetching: query.isRefetching,
    /** When the store data last really arrived (ms); 0 if never. */
    dataUpdatedAt: query.dataUpdatedAt,
    isActive: status === 'active',
    /** Pending or rejected: only Profile, Messages and Notifications are open. */
    isPreApproval: status === 'pending' || status === 'rejected',
    /** Suspended: everything is visible, nothing can be saved. */
    isSuspended: status === 'suspended',
  }
}

/**
 * For controls that save something. Wrap the handler: `onPress={guard(save)}`. When the store is
 * suspended it explains why and does not run the handler. (Mutations are also stopped centrally
 * by the query client, so this is the friendly front door, not the only lock.)
 */
export function useWriteGuard() {
  const readOnly = useGateStore((s) => s.readOnly)
  const guard = useCallback(
    <A extends unknown[]>(fn: (...args: A) => void) =>
      (...args: A) => {
        if (readOnly) {
          toast.info('Store suspended', SUSPENDED_MESSAGE)
          return
        }
        fn(...args)
      },
    [readOnly],
  )
  return { readOnly, guard }
}
