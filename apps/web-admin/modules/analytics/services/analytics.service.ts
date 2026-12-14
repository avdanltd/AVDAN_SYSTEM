import { apiClient } from '@/lib/api-client'
import type {
  PlatformOverview,
  OrderVolumeResponse,
  OnlineRider,
  RiderLive,
  RevenueBreakdown,
  GmvBreakdown,
} from '../types'

export const analyticsService = {
  getOverview: () => apiClient.get<PlatformOverview>('/admin/analytics/overview'),
  getOrderVolume: (period: 'day' | 'week' | 'month' = 'month') =>
    apiClient.get<OrderVolumeResponse>('/admin/analytics/orders', { period }),
  getOnlineRiders: () => apiClient.get<OnlineRider[]>('/admin/riders/online'),
  getRiderLive: (id: string) => apiClient.get<RiderLive>(`/admin/riders/${id}/live`),
  getRevenue: (date?: string) =>
    apiClient.get<RevenueBreakdown>('/admin/analytics/revenue', date ? { date } : undefined),
  getGmv: (params: Record<string, string>) => apiClient.get<GmvBreakdown>('/admin/analytics/gmv', params),
}
