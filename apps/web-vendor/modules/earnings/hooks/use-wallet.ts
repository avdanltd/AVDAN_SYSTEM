import { useMemo, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast, downloadCsv } from '@avdan/ui'
import { DEFAULT_WALLET_RANGE, walletCsv, walletRangeParams, type WalletRangeValue } from '@avdan/types'

import { useSession } from '@/modules/auth/hooks/use-session'
import { PAGE_SIZE } from '../constants'
import { earningsService } from '../services/earnings.service'

const WALLET_KEYS = ['vendor-wallet', 'vendor-wallet-entries', 'vendor-wallet-requests'] as const

/**
 * Wallet summary plus the two history lists, each with its own page. Queries are keyed by the
 * signed-in user so one vendor's cached money is never shown to another, and the previous page stays
 * on screen while the next one loads.
 */
export function useWallet() {
  const { user } = useSession()
  const owner = user?.id ?? 'anon'
  const [range, setRangeState] = useState<WalletRangeValue>(DEFAULT_WALLET_RANGE)
  const [requestPage, setRequestPage] = useState(1)
  const [entryPage, setEntryPage] = useState(1)

  // "Last 24 hours" etc. are measured from now, so the params are fixed per preset/date change
  // (not per render) — otherwise the query key would change every render.
  const params = useMemo(() => walletRangeParams(range), [range])

  const summary = useQuery({
    queryKey: ['vendor-wallet', owner, params],
    queryFn: () => earningsService.getWallet(params),
    placeholderData: keepPreviousData,
  })
  const entries = useQuery({
    queryKey: ['vendor-wallet-entries', owner, params, entryPage],
    queryFn: () => earningsService.getEntries(params, PAGE_SIZE, entryPage),
    placeholderData: keepPreviousData,
  })
  const requests = useQuery({
    queryKey: ['vendor-wallet-requests', owner, params, requestPage],
    queryFn: () => earningsService.getRequests(params, PAGE_SIZE, requestPage),
    placeholderData: keepPreviousData,
  })

  return {
    range,
    params,
    setRange: (next: WalletRangeValue) => {
      setRangeState(next)
      setRequestPage(1)
      setEntryPage(1)
    },
    requestPage,
    setRequestPage,
    entryPage,
    setEntryPage,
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
    mutationFn: (amountKobo: number) => earningsService.requestWithdrawal(amountKobo),
    onSuccess: () => {
      toast.success('Withdrawal requested. An admin will review it shortly.')
    },
    // Success or failure, the server is the authority: re-read balances and requests so a request
    // whose answer was lost shows up (or does not) before the vendor can try again.
    onSettled: () => {
      WALLET_KEYS.forEach((key) => void queryClient.invalidateQueries({ queryKey: [key] }))
    },
  })
}

export type ExportOutcome = 'idle' | 'busy' | 'empty' | 'failed'

export function useWalletExport(params: { date_from?: string; date_to?: string }) {
  const [outcome, setOutcome] = useState<ExportOutcome>('idle')
  const run = async () => {
    if (outcome === 'busy') return
    setOutcome('busy')
    try {
      const { requests, entries, truncated } = await earningsService.exportAll(params)
      if (requests.length === 0 && entries.length === 0) {
        setOutcome('empty')
        return
      }
      downloadCsv(`avdan-wallet-${new Date().toISOString().slice(0, 10)}`, walletCsv(requests, entries))
      setOutcome('idle')
      if (truncated) toast.warning('The export was cut at 5,000 rows. Choose a shorter period for the rest.')
      else toast.success('Your wallet export is ready.')
    } catch {
      setOutcome('failed')
    }
  }
  return { outcome, run, reset: () => setOutcome('idle') }
}
