'use client'

import { useQuery } from '@tanstack/react-query'

import { profileService, type VendorMeResponse } from '@/modules/profile/services/profile.service'

/** Vendor account states the server can return on GET /vendors/me (`status`). */
export type VendorAccountStatus = 'pending' | 'active' | 'rejected' | 'suspended'

/** GET /vendors/me also returns `status`; the shared profile type predates it, so widen it here. */
export type VendorWithStatus = VendorMeResponse & { status?: string }

/** Routes a pending or rejected vendor may still use (correct details, talk to AVDAN). */
export const PRE_APPROVAL_ROUTES = ['/profile', '/messages', '/notifications'] as const

function normalise(raw: string | undefined): VendorAccountStatus | null {
  if (raw === 'pending' || raw === 'active' || raw === 'rejected' || raw === 'suspended') return raw
  return null
}

/**
 * The signed-in vendor's server-side account state. Shares the ['vendor-catalog'] query with the
 * profile page, the store toggle and the payout nudge, so there is one fetch. The server decides
 * what is allowed; this only mirrors it in the UI. An unknown status is treated as NOT sellable.
 */
export function useVendorAccount() {
  const query = useQuery({
    queryKey: ['vendor-catalog'],
    queryFn: profileService.getVendorProfile,
  })
  const vendor = query.data as VendorWithStatus | undefined
  const status = normalise(vendor?.status)
  return {
    vendor,
    status,
    isLoading: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
    /** Active stores can sell. */
    isActive: status === 'active',
    /** Suspended stores see their records but cannot change anything. */
    isReadOnly: status === 'suspended',
    /** Pending or rejected: only profile, messages and notifications are open. */
    isPreApproval: status === 'pending' || status === 'rejected',
  }
}
