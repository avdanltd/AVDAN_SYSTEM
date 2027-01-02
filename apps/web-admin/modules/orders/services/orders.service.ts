import { apiClient } from '@/lib/api-client'
import type { OrderStats, PaginatedResponse } from '@avdan/types'
import type { AdminOrder } from '../types'

export const ordersService = {
  getOrders: (params?: Record<string, string>) =>
    apiClient.get<PaginatedResponse<AdminOrder>>('/admin/orders', params),

  getStatusCounts: (params: Record<string, string>) =>
    apiClient.get<Record<string, number>>('/admin/orders/status-counts', params),

  getOrderStats: (params: Record<string, string>) =>
    apiClient.get<OrderStats>('/admin/orders/stats', params),

  getOrder: (id: string) => apiClient.get<AdminOrder>(`/admin/orders/${id}`),

  overrideStatus: (id: string, status: string, reason: string, proof?: { delivery_code?: string; proof_url?: string }) =>
    apiClient.patch<AdminOrder>(`/admin/orders/${id}/status`, { status, reason, ...proof }),
}
