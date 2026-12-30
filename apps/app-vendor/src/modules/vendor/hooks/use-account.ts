import { useMemo, useSyncExternalStore } from 'react'
import { onlineManager, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { walletRangeParams, type WalletRangeValue } from '@avdan/types'
import { authService, secureStorage, useAuthStore, type DeleteProof } from '@avdan/mobile'

import { vendorService } from '../services/vendor.service'

/**
 * Hooks for the profile area (earnings pages, notifications, account deletion, connectivity).
 * Kept beside, not inside, use-vendor.ts so the parallel redesign work does not collide there.
 */

/** Live connectivity, as TanStack Query's online manager sees it (NetInfo is wired in by the app root). */
export function useOnline(): boolean {
  return useSyncExternalStore(
    (cb) => onlineManager.subscribe(cb),
    () => onlineManager.isOnline(),
    () => true,
  )
}

/* ── Earnings ─────────────────────────────────────────────────────────────── */

const PAGE_SIZE = 20

/** Same key as use-vendor's useWallet summary, so the two share one cached request. */
export function useWalletSummary(range: WalletRangeValue) {
  const params = useMemo(() => walletRangeParams(range), [range])
  return useQuery({
    queryKey: ['vendor-wallet', params],
    queryFn: () => vendorService.getWallet(params),
  })
}

/** Withdrawal requests and ledger entries, every page on demand (server-side pagination). */
export function useWalletActivity(range: WalletRangeValue) {
  const params = useMemo(() => walletRangeParams(range), [range])
  const requests = useInfiniteQuery({
    queryKey: ['vendor-wallet-requests', 'pages', params],
    queryFn: ({ pageParam }) => vendorService.getPayoutRequests(params, PAGE_SIZE, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last, all) => {
      const loaded = all.reduce((n, p) => n + p.items.length, 0)
      return last.items.length > 0 && loaded < last.total ? all.length + 1 : undefined
    },
  })
  const entries = useInfiniteQuery({
    queryKey: ['vendor-wallet-entries', 'pages', params],
    queryFn: ({ pageParam }) => vendorService.getWalletEntries(params, PAGE_SIZE, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last, all) => {
      const loaded = all.reduce((n, p) => n + p.items.length, 0)
      return last.items.length > 0 && loaded < last.total ? all.length + 1 : undefined
    },
  })
  return { requests, entries }
}

/* ── Notifications ────────────────────────────────────────────────────────── */

// Same prefix the shared unread-count hook uses, so the profile badge follows this list.
const NOTIFICATIONS_KEY = ['notifications'] as const

export function useNotificationList() {
  return useQuery({
    queryKey: [...NOTIFICATIONS_KEY, 'list'],
    queryFn: () => vendorService.getNotifications(1, 50),
    refetchInterval: 30_000,
  })
}

export function useNotificationActions() {
  const qc = useQueryClient()
  const refresh = () => void qc.invalidateQueries({ queryKey: NOTIFICATIONS_KEY })
  return {
    markRead: useMutation({ mutationFn: (id: string) => vendorService.markNotificationRead(id), onSettled: refresh }),
    markAll: useMutation({ mutationFn: () => vendorService.markAllNotificationsRead(), onSettled: refresh }),
  }
}

/* ── Account ──────────────────────────────────────────────────────────────── */

/**
 * Permanently deletes the signed-in account. Session state is only cleared once the server has
 * confirmed; a refusal (open orders, money in the wallet) rejects and the caller shows why.
 */
export function useDeleteAccount(onDeleted: () => void) {
  const qc = useQueryClient()
  const clearUser = useAuthStore((s) => s.clearUser)
  return useMutation({
    mutationFn: (proof: DeleteProof) => authService.deleteAccount(proof),
    onSuccess: async () => {
      await secureStorage.clear()
      clearUser()
      qc.clear()
      onDeleted()
    },
  })
}
