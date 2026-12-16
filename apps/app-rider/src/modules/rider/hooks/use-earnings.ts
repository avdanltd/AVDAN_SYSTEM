import { useMemo } from 'react'
import { Share } from 'react-native'
import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@avdan/mobile'
import { walletCsv, walletRangeParams, type PaginatedResponse, type WalletRangeValue } from '@avdan/types'

import { riderService } from '../services/rider.service'

const WALLET_KEYS = ['rider-wallet', 'rider-wallet-entries', 'rider-wallet-requests'] as const
const PAGE_SIZE = 20

const nextPage = <T,>(last: PaginatedResponse<T>, all: PaginatedResponse<T>[]) =>
  all.reduce((n, p) => n + p.items.length, 0) < last.total && last.items.length > 0 ? all.length + 1 : undefined

export function useWallet(range: WalletRangeValue) {
  const params = useMemo(() => walletRangeParams(range), [range])
  const summary = useQuery({
    queryKey: ['rider-wallet', params],
    queryFn: () => riderService.getWallet(params),
    // A new period must not blank the screen while it loads: that unmounts the date fields.
    placeholderData: keepPreviousData,
  })
  const entries = useInfiniteQuery({
    queryKey: ['rider-wallet-entries', params],
    queryFn: ({ pageParam }) => riderService.getWalletEntries(params, PAGE_SIZE, pageParam),
    initialPageParam: 1,
    getNextPageParam: nextPage,
    placeholderData: keepPreviousData,
  })
  const requests = useInfiniteQuery({
    queryKey: ['rider-wallet-requests', params],
    queryFn: ({ pageParam }) => riderService.getPayoutRequests(params, PAGE_SIZE, pageParam),
    initialPageParam: 1,
    getNextPageParam: nextPage,
    placeholderData: keepPreviousData,
  })
  return {
    summary,
    entries,
    requests,
    refetchAll: () => {
      void summary.refetch()
      void entries.refetch()
      void requests.refetch()
    },
  }
}

export function useRequestWithdrawal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (amountKobo: number) => riderService.requestWithdrawal(amountKobo),
    networkMode: 'always',
    onSuccess: () => {
      WALLET_KEYS.forEach((key) => void queryClient.invalidateQueries({ queryKey: [key] }))
      toast.success('Withdrawal requested', 'An admin will review it shortly.')
    },
  })
}

/** Shares the filtered wallet history as CSV text (opens the system share sheet). */
export function useWalletExport(range: WalletRangeValue) {
  return useMutation({
    mutationFn: async () => {
      const { requests, entries } = await riderService.exportWallet(walletRangeParams(range))
      if (requests.length === 0 && entries.length === 0) {
        toast.error('Nothing to download', 'There is no wallet activity in that period.')
        return
      }
      await Share.share({ title: 'AVDAN wallet.csv', message: walletCsv(requests, entries) })
    },
    networkMode: 'always',
    onError: () => toast.error('Could not prepare the file', 'Please try again.'),
  })
}
