import type { PayoutRequest, PaginatedResponse, WalletEntry, WalletSummary } from '@avdan/types'

import { apiClient } from '@/lib/api-client'

export interface EarningsSummary {
  vendor_id: string
  total_orders: number
  active_orders: number
  completed_orders: number
  total_revenue_kobo: number
  pending_release_kobo: number
  commission_rate: number
  rejection_count: number
  rejection_rate_pct: number
}

type WalletRangeParams = { date_from?: string; date_to?: string }

const EXPORT_PAGE_SIZE = 100
/** Safety stop for the CSV export (50 x 100 = 5,000 rows per list). Reaching it is reported, never hidden. */
const EXPORT_MAX_PAGES = 50

export interface WalletExport {
  requests: PayoutRequest[]
  entries: WalletEntry[]
  /** True when a list was cut at the safety stop, so the file is incomplete. */
  truncated: boolean
}

export const earningsService = {
  getSummary: () => apiClient.get<EarningsSummary>('/analytics/vendor'),
  getWallet: (range: WalletRangeParams = {}) => apiClient.get<WalletSummary>('/wallet/me', range),
  getEntries: (range: WalletRangeParams = {}, pageSize = 20, page = 1) =>
    apiClient.get<PaginatedResponse<WalletEntry>>('/wallet/me/entries', {
      ...range,
      page: String(page),
      page_size: String(pageSize),
    }),
  getRequests: (range: WalletRangeParams = {}, pageSize = 20, page = 1) =>
    apiClient.get<PaginatedResponse<PayoutRequest>>('/wallet/me/payout-requests', {
      ...range,
      page: String(page),
      page_size: String(pageSize),
    }),
  /** Every row in the range (for the CSV), fetched 100 at a time across all pages. */
  async exportAll(range: WalletRangeParams): Promise<WalletExport> {
    const requests: PayoutRequest[] = []
    const entries: WalletEntry[] = []
    let truncated = false
    for (let page = 1; ; page += 1) {
      if (page > EXPORT_MAX_PAGES) {
        truncated = true
        break
      }
      const res = await earningsService.getRequests(range, EXPORT_PAGE_SIZE, page)
      requests.push(...res.items)
      if (requests.length >= res.total || res.items.length === 0) break
    }
    for (let page = 1; ; page += 1) {
      if (page > EXPORT_MAX_PAGES) {
        truncated = true
        break
      }
      const res = await earningsService.getEntries(range, EXPORT_PAGE_SIZE, page)
      entries.push(...res.items)
      if (entries.length >= res.total || res.items.length === 0) break
    }
    return { requests, entries, truncated }
  },
  requestWithdrawal: (amountKobo: number) =>
    apiClient.post<PayoutRequest>('/wallet/me/payout-requests', { amount_kobo: amountKobo }),
}
