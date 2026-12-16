import type { BusinessSuggestion, MyBusinessStatus, OrderStats, PaginatedResponse, PayoutRequest, WalletEntry, WalletSummary } from '@avdan/types'
import type {
  Bank,
  Category,
  CategoryCommission,
  PaginatedOrders,
  Product,
  VendorAnalytics,
  VendorDetail,
  VendorMessage,
  PayoutAccount,
  VendorOrder,
  VerifiedAccount,
} from '../types'
import { apiClient } from '@avdan/mobile'

export interface CreateProductPayload {
  name: string
  description?: string | null
  price_kobo: number
  stock_qty: number
  image_urls: string[]
  category_id?: string | null
  size_stock?: Record<string, number>
  colors?: string[]
  variant_stock?: Record<string, number>
  size_prices?: Record<string, number>
  pricing_model?: 'MARKUP' | 'COMMISSION'
}

export interface VendorNotification {
  id: string
  type: string
  content: { title?: string; body?: string; order_id?: string; product_id?: string }
  read_at: string | null
  created_at: string
}

export interface VendorNotificationsPage {
  items: VendorNotification[]
  unread_count: number
}

export interface RoutineCheck {
  due: boolean
  confirmed_at: string | null
  slow_orders: { id: string; ref: string; minutes_waiting: number; total_kobo: number }[]
}

export const vendorService = {
  getRoutineCheck: () => apiClient.get<RoutineCheck>('/vendors/me/routine-check'),
  confirmRoutineCheck: (items: string[]) =>
    apiClient.post<RoutineCheck>('/vendors/me/routine-check/confirm', { items }),
  snoozeRoutineCheck: () => apiClient.post<RoutineCheck>('/vendors/me/routine-check/snooze', {}),

  /* ── Storefront ─────────────────────────────────────────────────────────── */
  /** Returns the storefront AND its products — there is no GET /vendors/me/products. */
  getProfile: () => apiClient.get<VendorDetail>('/vendors/me'),

  updateProfile: (
    payload: { name?: string; description?: string | null; logo_url?: string | null; street?: string; city?: string; state?: string; lga?: string; landmark?: string; lat?: number; lng?: number },
  ) => apiClient.patch<VendorDetail>('/vendors/me', payload),

  setStoreOpen: (isOpen: boolean) =>
    apiClient.patch<VendorDetail>('/vendors/me/open', { is_open: isOpen }),

  /* ── Orders ─────────────────────────────────────────────────────────────── */
  // The backend's status filter takes a single value, so the app pulls a page and splits it
  // into active/completed client-side rather than firing one request per status.
  getOrders: (page = 1, pageSize = 100) =>
    apiClient.get<PaginatedOrders>('/orders/vendor/incoming', {
      page: String(page),
      page_size: String(pageSize),
    }),

  /** One queue (a comma-separated status list) at a time, newest first. */
  getOrdersByStatus: (status: string, page: number, pageSize = 20) =>
    apiClient.get<PaginatedOrders>('/orders/vendor/incoming', {
      status,
      page: String(page),
      page_size: String(pageSize),
    }),

  getOrder: (orderId: string) => apiClient.get<VendorOrder>(`/orders/vendor/${orderId}`),

  /** PAID → VENDOR_ACCEPTED → PREPARING, in one request. */
  acceptOrder: (orderId: string) =>
    apiClient.post<VendorOrder>(`/orders/vendor/${orderId}/accept`, {}),

  rejectOrder: (orderId: string, reason: string) =>
    apiClient.post<VendorOrder>(`/orders/vendor/${orderId}/reject`, { reason }),

  markReady: (orderId: string) =>
    apiClient.post<VendorOrder>(`/orders/vendor/${orderId}/ready`, {}),

  /* ── Catalog ────────────────────────────────────────────────────────────── */
  // Product listing comes from getProfile() above; the API has no list-my-products route.
  createProduct: (payload: CreateProductPayload) =>
    apiClient.post<Product>('/vendors/me/products', payload),

  updateProduct: (productId: string, payload: Partial<CreateProductPayload>) =>
    apiClient.patch<Product>(`/vendors/me/products/${productId}`, payload),

  updateStock: (
    productId: string,
    stock: { stock_qty?: number; size_stock?: Record<string, number>; variant_stock?: Record<string, number> },
  ) =>
    apiClient.patch<Product>(`/vendors/me/products/${productId}/stock`, stock),

  deleteProduct: (productId: string) => apiClient.delete<void>(`/vendors/me/products/${productId}`),

  setAvailability: (productId: string, available: boolean) =>
    apiClient.patch<Product>(`/vendors/me/products/${productId}/availability`, { available }),

  getOrderStats: (params: Record<string, string>) =>
    apiClient.get<OrderStats>('/orders/vendor/stats', params),

  /* ── Branches ───────────────────────────────────────────────────────────── */
  getMyBusiness: () => apiClient.get<MyBusinessStatus>('/vendors/me/business'),
  suggestBusiness: (q: string) => apiClient.get<BusinessSuggestion[]>('/vendors/me/business/suggest', { q }),
  requestBranchLink: (payload: { business_id?: string; vendor_id?: string; brand_name?: string; note?: string }) =>
    apiClient.post<MyBusinessStatus>('/vendors/me/business/request', payload),
  cancelBranchRequest: () => apiClient.delete<MyBusinessStatus>('/vendors/me/business/request'),
  leaveBusiness: () => apiClient.post<MyBusinessStatus>('/vendors/me/business/leave', {}),

  getAttention: () =>
    apiClient.get<{ orders: number; products: number; messages: number }>('/vendors/me/attention'),

  /* ── Messages with AVDAN staff ──────────────────────────────────────────── */
  getMessages: () => apiClient.get<VendorMessage[]>('/vendors/me/messages'),
  sendMessage: (body: string) => apiClient.post<VendorMessage>('/vendors/me/messages', { body }),
  getCategories: () => apiClient.get<Category[]>('/categories'),
  getCommissions: () => apiClient.get<CategoryCommission[]>('/categories/commissions'),

  /* ── Earnings ───────────────────────────────────────────────────────────── */
  getAnalytics: () => apiClient.get<VendorAnalytics>('/analytics/vendor'),

  /* ── Payout ─────────────────────────────────────────────────────────────── */
  getBanks: () => apiClient.get<Bank[]>('/vendors/me/banks'),

  /** Resolve an account number to the real account name, before anything is saved. */
  verifyAccount: (accountNumber: string, bankCode: string) =>
    apiClient.post<VerifiedAccount>('/vendors/me/payout-account/verify', {
      account_number: accountNumber,
      bank_code: bankCode,
    }),

  savePayoutAccount: (payload: {
    account_number: string
    bank_code: string
    bank_name: string
    account_name: string
  }) => apiClient.post<PayoutAccount>('/vendors/me/payout-account', payload),

  getPayoutAccount: () => apiClient.get<PayoutAccount>('/vendors/me/payout-account'),

  getWallet: (range: { date_from?: string; date_to?: string } = {}) =>
    apiClient.get<WalletSummary>('/wallet/me', range as Record<string, string>),

  getWalletEntries: (range: { date_from?: string; date_to?: string } = {}, pageSize = 20, page = 1) =>
    apiClient.get<PaginatedResponse<WalletEntry>>('/wallet/me/entries', {
      ...range,
      page: String(page),
      page_size: String(pageSize),
    }),

  getPayoutRequests: (range: { date_from?: string; date_to?: string } = {}, pageSize = 20, page = 1) =>
    apiClient.get<PaginatedResponse<PayoutRequest>>('/wallet/me/payout-requests', {
      ...range,
      page: String(page),
      page_size: String(pageSize),
    }),

  /** Every row in the range (for the CSV), fetched 100 at a time. */
  async exportWallet(range: { date_from?: string; date_to?: string }) {
    const requests: PayoutRequest[] = []
    const entries: WalletEntry[] = []
    for (let page = 1; page <= 50; page += 1) {
      const res = await vendorService.getPayoutRequests(range, 100, page)
      requests.push(...res.items)
      if (requests.length >= res.total || res.items.length === 0) break
    }
    for (let page = 1; page <= 50; page += 1) {
      const res = await vendorService.getWalletEntries(range, 100, page)
      entries.push(...res.items)
      if (entries.length >= res.total || res.items.length === 0) break
    }
    return { requests, entries }
  },

  requestWithdrawal: (amountKobo: number) =>
    apiClient.post<PayoutRequest>('/wallet/me/payout-requests', { amount_kobo: amountKobo }),

  /* ── Notifications (profile) ────────────────────────────────────────────── */
  getNotifications: (page = 1, pageSize = 50) =>
    apiClient.get<VendorNotificationsPage>('/notifications', { page: String(page), page_size: String(pageSize) }),
  markNotificationRead: (id: string) => apiClient.post<unknown>(`/notifications/${id}/read`, {}),
  markAllNotificationsRead: () => apiClient.post<unknown>('/notifications/read-all', {}),
}
