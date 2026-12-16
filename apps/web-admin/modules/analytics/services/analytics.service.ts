import { apiClient } from '@/lib/api-client'
import type {
  PlatformOverview,
  OrderVolumeResponse,
  OnlineRider,
  RiderLive,
  RevenueBreakdown,
  GmvBreakdown,
  VolumeRange,
} from '../types'

export const analyticsService = {
  getOverview: () => apiClient.get<PlatformOverview>('/admin/analytics/overview'),
  getOrderVolume: (range: VolumeRange) =>
    apiClient.get<OrderVolumeResponse>('/admin/analytics/orders', { range }),
  getOnlineRiders: () => apiClient.get<OnlineRider[]>('/admin/riders/online'),
  getRiderLive: (id: string) => apiClient.get<RiderLive>(`/admin/riders/${id}/live`),
  getRevenue: (date?: string) =>
    apiClient.get<RevenueBreakdown>('/admin/analytics/revenue', date ? { date } : undefined),
  getGmv: (params: Record<string, string>) => apiClient.get<GmvBreakdown>('/admin/analytics/gmv', params),
}
