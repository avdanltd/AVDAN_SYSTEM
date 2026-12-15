import { useMemo } from 'react'
import { Share } from 'react-native'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { walletCsv, walletRangeParams, type WalletRangeValue } from '@avdan/types'

import { vendorService, type CreateProductPayload } from '../services/vendor.service'
import type { VendorDetail } from '../types'
import { toast } from '@avdan/mobile'

/* ── Storefront + catalog ─────────────────────────────────────────────────── */

/** `GET /vendors/me` carries both the storefront and its product list. */
export function useVendorProfile() {
  return useQuery({
    queryKey: ['vendor-profile'],
    queryFn: () => vendorService.getProfile(),
    staleTime: 30_000,
  })
}

/** Opens or closes the store; the header pill reads the same `vendor-profile` query. */
export function useSetStoreOpen() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (isOpen: boolean) => vendorService.setStoreOpen(isOpen),
    onSuccess: (updated) => {
      queryClient.setQueryData<VendorDetail>(['vendor-profile'], (old) =>
        old ? { ...old, is_open: updated.is_open } : old,
      )
      if (updated.is_open) toast.success('Store open', 'Customers can order again.')
      else toast.success('Store closed', 'Customers can’t place new orders until you reopen.')
    },
    onError: () => toast.error('Couldn’t change your store status', 'Please try again.'),
  })
}

export function useCategoryCommissions() {
  return useQuery({
    queryKey: ['categories', 'commissions'],
    queryFn: () => vendorService.getCommissions(),
    staleTime: 60_000,
  })
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: () => vendorService.getCategories(),
    staleTime: 10 * 60_000,
  })
}

/** Items waiting on the vendor, for the tab badges: paid orders to accept, rejected products. */
export function useAttention() {
  return useQuery({
    queryKey: ['attention'],
    queryFn: () => vendorService.getAttention(),
    refetchInterval: 30_000,
  })
}

export function useVendorAnalytics() {
  return useQuery({
    queryKey: ['vendor-analytics'],
    queryFn: () => vendorService.getAnalytics(),
    refetchInterval: 60_000,
  })
}

/* ── Daily check ──────────────────────────────────────────────────────────── */

/** Re-asked every few minutes, so a "remind me later" comes back on its own. */
export function useRoutineCheck() {
  return useQuery({
    queryKey: ['routine-check'],
    queryFn: () => vendorService.getRoutineCheck(),
    refetchInterval: 5 * 60_000,
  })
}

export function useRoutineCheckActions() {
  const qc = useQueryClient()
  const onSuccess = (data: Awaited<ReturnType<typeof vendorService.getRoutineCheck>>) =>
    qc.setQueryData(['routine-check'], data)
  return {
    confirm: useMutation({
      mutationFn: (items: string[]) => vendorService.confirmRoutineCheck(items),
      onSuccess,
      onError: (e: Error) => toast.error('Could not save your check', e.message),
    }),
    snooze: useMutation({
      mutationFn: () => vendorService.snoozeRoutineCheck(),
      onSuccess,
      onError: (e: Error) => toast.error('Could not set the reminder', e.message),
    }),
  }
}

/* ── Orders ───────────────────────────────────────────────────────────────── */

export function useVendorOrders() {
  return useQuery({
    queryKey: ['vendor-orders'],
    queryFn: () => vendorService.getOrders(),
    // New paid orders are the vendor's primary alert; poll the same cadence as web-vendor.
    refetchInterval: 30_000,
  })
}

export function useVendorOrder(orderId: string) {
  return useQuery({
    queryKey: ['vendor-order', orderId],
    queryFn: () => vendorService.getOrder(orderId),
    enabled: !!orderId,
  })
}

export function useOrderActions(orderId: string) {
  const qc = useQueryClient()

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['vendor-orders'] })
    qc.invalidateQueries({ queryKey: ['attention'] })
    qc.invalidateQueries({ queryKey: ['vendor-order', orderId] })
    qc.invalidateQueries({ queryKey: ['vendor-analytics'] })
  }

  const accept = useMutation({
    mutationFn: () => vendorService.acceptOrder(orderId),
    onSuccess: () => {
      invalidate()
      toast.success('Order accepted', 'It is now marked as preparing.')
    },
    onError: (e: Error) => toast.error('Could not accept order', e.message),
  })

  const reject = useMutation({
    mutationFn: (reason: string) => vendorService.rejectOrder(orderId, reason),
    onSuccess: () => {
      invalidate()
      toast.info('Order rejected', 'The customer will be refunded automatically.')
    },
    onError: (e: Error) => toast.error('Could not reject order', e.message),
  })

  const markReady = useMutation({
    mutationFn: () => vendorService.markReady(orderId),
    onSuccess: () => {
      invalidate()
      toast.success('Marked ready for pickup', 'Dispatch can now assign a rider.')
    },
    onError: (e: Error) => toast.error('Could not update order', e.message),
  })

  return {
    accept,
    reject,
    markReady,
    isPending: accept.isPending || reject.isPending || markReady.isPending,
  }
}

/* ── Product mutations ────────────────────────────────────────────────────── */

function useCatalogInvalidation() {
  const qc = useQueryClient()
  // Products live inside the vendor-profile payload, so that is the cache to refresh.
  return () => qc.invalidateQueries({ queryKey: ['vendor-profile'] })
}

export function useCreateProduct(onDone?: () => void) {
  const invalidate = useCatalogInvalidation()
  return useMutation({
    mutationFn: (payload: CreateProductPayload) => vendorService.createProduct(payload),
    onSuccess: () => {
      invalidate()
      toast.success('Product added')
      onDone?.()
    },
    onError: (e: Error) => toast.error('Could not add product', e.message),
  })
}

export function useUpdateProduct(productId: string, onDone?: () => void) {
  const invalidate = useCatalogInvalidation()
  return useMutation({
    mutationFn: (payload: Partial<CreateProductPayload>) =>
      vendorService.updateProduct(productId, payload),
    onSuccess: () => {
      invalidate()
      toast.success('Product updated')
      onDone?.()
    },
    onError: (e: Error) => toast.error('Could not save product', e.message),
  })
}

export function useUpdateStock() {
  const invalidate = useCatalogInvalidation()
  return useMutation({
    mutationFn: ({
      productId,
      ...stock
    }: {
      productId: string
      stock_qty?: number
      size_stock?: Record<string, number>
      variant_stock?: Record<string, number>
    }) =>
      vendorService.updateStock(productId, stock),
    onSuccess: async () => {
      await invalidate()
      toast.success('Stock updated')
    },
    onError: (e: Error) => toast.error('Could not update stock', e.message),
  })
}

export function useUpdatePrice() {
  const invalidate = useCatalogInvalidation()
  return useMutation({
    mutationFn: ({ productId, price_kobo }: { productId: string; price_kobo: number }) =>
      vendorService.updateProduct(productId, { price_kobo }),
    onSuccess: async () => {
      await invalidate()
      toast.success('Price sent to AVDAN for review')
    },
    onError: (e: Error) => toast.error('Could not update price', e.message),
  })
}

export function useDeleteProduct(onDone?: () => void) {
  const invalidate = useCatalogInvalidation()
  return useMutation({
    mutationFn: (productId: string) => vendorService.deleteProduct(productId),
    onSuccess: () => {
      invalidate()
      toast.success('Product removed')
      onDone?.()
    },
    onError: (e: Error) => toast.error('Could not remove product', e.message),
  })
}

export function useSetAvailability() {
  const invalidate = useCatalogInvalidation()
  return useMutation({
    mutationFn: ({ productId, available }: { productId: string; available: boolean }) =>
      vendorService.setAvailability(productId, available),
    onSuccess: (product) => {
      invalidate()
      toast.success(product.available ? 'Product is now visible' : 'Product hidden from customers')
    },
    onError: (e: Error) => toast.error('Could not update availability', e.message),
  })
}

export function useUpdateStorefront(onDone?: () => void) {
  const invalidate = useCatalogInvalidation()
  return useMutation({
    mutationFn: (payload: { name?: string; description?: string | null; street?: string; city?: string; state?: string; lga?: string; landmark?: string; lat?: number; lng?: number }) =>
      vendorService.updateProfile(payload),
    onSuccess: () => {
      invalidate()
      toast.success('Storefront updated')
      onDone?.()
    },
    onError: (e: Error) => toast.error('Could not save storefront', e.message),
  })
}

/* ── Payout ───────────────────────────────────────────────────────────────── */

export function useBanks() {
  return useQuery({
    queryKey: ['banks'],
    queryFn: () => vendorService.getBanks(),
    // Paystack's bank list changes rarely; refetching it on every screen visit is waste.
    staleTime: 24 * 60 * 60_000,
    // Paystack's list occasionally repeats the same `code` under more than one entry — dedupe
    // once here so nothing downstream (a FlatList key, a picker's selected-value lookup) has to
    // handle it.
    select: (banks) => {
      const seen = new Set<string>()
      return banks.filter((b) => (seen.has(b.code) ? false : (seen.add(b.code), true)))
    },
  })
}

export function usePayoutAccount() {
  return useQuery({
    queryKey: ['payout-account'],
    queryFn: () => vendorService.getPayoutAccount(),
  })
}

/**
 * Resolve an account number to its real account name. Deliberately a mutation, not a query:
 * it is an explicit action the vendor takes, and it must not re-run on focus or retry silently.
 */
export function useVerifyAccount() {
  return useMutation({
    mutationFn: ({ accountNumber, bankCode }: { accountNumber: string; bankCode: string }) =>
      vendorService.verifyAccount(accountNumber, bankCode),
    onError: (e: Error) =>
      toast.error('Could not verify that account', e.message),
  })
}

export function useSavePayoutAccount(onDone?: () => void) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: vendorService.savePayoutAccount,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payout-account'] })
      // The vendor-profile payload carries has_payout_account, so the warning card clears too.
      qc.invalidateQueries({ queryKey: ['vendor-profile'] })
      toast.success('Payout account saved', 'Escrow releases will now reach this account.')
      onDone?.()
    },
    onError: (e: Error) => toast.error('Could not save payout account', e.message),
  })
}

/* ── Wallet ───────────────────────────────────────────────────────────────── */

const WALLET_KEYS = ['vendor-wallet', 'vendor-wallet-entries', 'vendor-wallet-requests'] as const

export function useWallet(range: WalletRangeValue) {
  const params = useMemo(() => walletRangeParams(range), [range])
  const summary = useQuery({
    queryKey: ['vendor-wallet', params],
    queryFn: () => vendorService.getWallet(params),
  })
  const entries = useQuery({
    queryKey: ['vendor-wallet-entries', params],
    queryFn: () => vendorService.getWalletEntries(params),
  })
  const requests = useQuery({
    queryKey: ['vendor-wallet-requests', params],
    queryFn: () => vendorService.getPayoutRequests(params),
  })
  return {
    summary,
    entries,
    requests,
    refetchAll: () => Promise.all([summary.refetch(), entries.refetch(), requests.refetch()]),
  }
}

export function useRequestWithdrawal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (amountKobo: number) => vendorService.requestWithdrawal(amountKobo),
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
      const { requests, entries } = await vendorService.exportWallet(walletRangeParams(range))
      if (requests.length === 0 && entries.length === 0) {
        toast.error('Nothing to download', 'There is no wallet activity in that period.')
        return
      }
      await Share.share({ title: 'AVDAN wallet.csv', message: walletCsv(requests, entries) })
    },
    onError: () => toast.error('Could not prepare the file', 'Please try again.'),
  })
}

/** The conversation with AVDAN staff. Polled every 10 s; opening it marks their messages read. */
export function useMessages() {
  const qc = useQueryClient()
  return useQuery({
    queryKey: ['vendor-messages'],
    queryFn: async () => {
      const rows = await vendorService.getMessages()
      void qc.invalidateQueries({ queryKey: ['attention'] })
      return rows
    },
    refetchInterval: 10_000,
  })
}

export function useSendMessage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: string) => vendorService.sendMessage(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['vendor-messages'] })
    },
  })
}

/** Order counts by status group and a day/week/month series for the dashboard histogram. */
export function useOrderStats(params: Record<string, string>) {
  return useQuery({
    queryKey: ['vendor-order-stats', params],
    queryFn: () => vendorService.getOrderStats(params),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  })
}

/* ── Branches ─────────────────────────────────────────────────────────────── */
export function useMyBusiness() {
  return useQuery({ queryKey: ['my-business'], queryFn: () => vendorService.getMyBusiness(), refetchInterval: 60_000 })
}

export function useBusinessSuggestions(q: string) {
  return useQuery({
    queryKey: ['business-suggest', q],
    queryFn: () => vendorService.suggestBusiness(q),
    enabled: q.trim().length >= 2,
    staleTime: 30_000,
  })
}

export function useBranchActions() {
  const qc = useQueryClient()
  const done = () => void qc.invalidateQueries({ queryKey: ['my-business'] })
  return {
    request: useMutation({
      mutationFn: (p: { business_id?: string; vendor_id?: string; brand_name?: string; note?: string }) =>
        vendorService.requestBranchLink(p),
      onSettled: done,
    }),
    cancel: useMutation({ mutationFn: () => vendorService.cancelBranchRequest(), onSettled: done }),
    leave: useMutation({ mutationFn: () => vendorService.leaveBusiness(), onSettled: done }),
  }
}

/** Save (or remove, with '') the store logo straight away, without leaving the screen. */
export function useUpdateLogo() {
  const invalidate = useCatalogInvalidation()
  return useMutation({
    mutationFn: (logoUrl: string) => vendorService.updateProfile({ logo_url: logoUrl }),
    onSuccess: () => {
      invalidate()
      toast.success('Logo updated')
    },
    onError: (e: Error) => toast.error('Could not save the logo', e.message),
  })
}
