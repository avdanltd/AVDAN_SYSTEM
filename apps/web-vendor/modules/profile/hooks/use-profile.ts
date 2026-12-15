import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@avdan/ui'

import { profileService, type UpdateUserPayload, type UpdateVendorPayload } from '../services/profile.service'

// Shared with other parts of the app (payout nudge, wallet, daily check), so the keys are stable.
export const PROFILE_KEYS = {
  me: ['auth-me'] as const,
  vendor: ['vendor-catalog'] as const,
  payout: ['payout-account'] as const,
  banks: ['vendor-banks'] as const,
}

export function useAccount() {
  return useQuery({ queryKey: PROFILE_KEYS.me, queryFn: profileService.getMe })
}

export function useUpdateAccount() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: UpdateUserPayload) => profileService.updateMe(data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: PROFILE_KEYS.me })
      toast.success('Your changes are saved.')
    },
  })
}

export function useVendorProfile() {
  return useQuery({ queryKey: PROFILE_KEYS.vendor, queryFn: profileService.getVendorProfile })
}

/** Saves any subset of the store profile. The pickup pin and the logo save on their own through this too. */
export function useUpdateVendor({ quiet = false }: { quiet?: boolean } = {}) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: UpdateVendorPayload) => profileService.updateVendorProfile(data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: PROFILE_KEYS.vendor })
      if (!quiet) toast.success('Your changes are saved.')
    },
  })
}

export function usePayoutAccount() {
  return useQuery({ queryKey: PROFILE_KEYS.payout, queryFn: profileService.getPayoutAccount })
}

export function useBanks() {
  return useQuery({
    queryKey: PROFILE_KEYS.banks,
    queryFn: async () => {
      const list = await profileService.getBanks()
      // The provider's list occasionally repeats a code; two options sharing a value are ambiguous.
      const seen = new Set<string>()
      return list.filter((b) => (seen.has(b.code) ? false : (seen.add(b.code), true)))
    },
    staleTime: 60 * 60 * 1000,
  })
}

export function useVerifyAccount() {
  return useMutation({
    mutationFn: (data: { account_number: string; bank_code: string }) => profileService.verifyAccount(data),
  })
}

export function useSavePayoutAccount() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: profileService.savePayoutAccount,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: PROFILE_KEYS.payout })
      void qc.invalidateQueries({ queryKey: PROFILE_KEYS.vendor })
      // The wallet panel and withdrawal button depend on has_payout_account.
      void qc.invalidateQueries({ queryKey: ['vendor-wallet'] })
      toast.success('Payout account saved.')
    },
  })
}
