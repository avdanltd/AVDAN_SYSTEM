import { apiClient } from '@/lib/api-client'
import type { IncomingDelivery, PaginatedResponse } from '@avdan/types'
import type { HubOrder, HubStats } from '../types'

export const hubService = {
  getIncoming: () => apiClient.get<IncomingDelivery[]>('/hub/incoming'),

  getStats: (periodDays: number) =>
    apiClient.get<HubStats>('/hub/analytics', { period_days: String(periodDays) }),

  getInboundOrders: (params?: Record<string, string>) =>
    apiClient.get<PaginatedResponse<HubOrder>>('/hub/orders/inbound', params),

  getOrder: (id: string) => apiClient.get<HubOrder>(`/hub/orders/${id}`),

  // These three all return the updated OrderResponse (see `apps/api/services/qa/router.py`), not
  // a `{ message }` envelope — typed as HubOrder so callers can actually use the fresh order.
  receiveOrder: (orderId: string) => apiClient.post<HubOrder>(`/hub/orders/${orderId}/receive`),

  qaPass: (orderId: string, notes: string) =>
    apiClient.post<HubOrder>(`/hub/orders/${orderId}/qa/pass`, { notes: notes.trim() || null }),

  qaFail: (orderId: string, notes: string, evidence_urls: string[]) =>
    apiClient.post<HubOrder>(`/hub/orders/${orderId}/qa/fail`, { notes, evidence_urls }),

  sendBackToVendor: (orderId: string) =>
    apiClient.post<HubOrder>(`/hub/orders/${orderId}/qa/send-back`),

  replacementReceived: (orderId: string) =>
    apiClient.post<HubOrder>(`/hub/orders/${orderId}/qa/replacement-received`),

  removeEvidence: (orderId: string, url: string) =>
    apiClient.delete<void>(
      `/hub/orders/${orderId}/qa/evidence?filename=${encodeURIComponent(url.split('/').pop() ?? '')}`,
    ),

  uploadEvidence: (orderId: string, file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return apiClient.postMultipart<{ url: string }>(`/hub/orders/${orderId}/qa/evidence`, formData)
  },
}
