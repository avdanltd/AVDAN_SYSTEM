import { useQuery } from '@tanstack/react-query'
import { analyticsService } from '../services/analytics.service'

export function useOnlineRiders() {
  return useQuery({
    queryKey: ['admin-online-riders'],
    queryFn: () => analyticsService.getOnlineRiders(),
    refetchInterval: 15_000,
  })
}

export function useRiderLive(id: string) {
  return useQuery({
    queryKey: ['admin-rider-live', id],
    queryFn: () => analyticsService.getRiderLive(id),
    refetchInterval: 15_000,
  })
}

export function useRevenueBreakdown(date: string) {
  return useQuery({
    queryKey: ['admin-revenue', date],
    queryFn: () => analyticsService.getRevenue(date || undefined),
  })
}

export function useGmvBreakdown(params: Record<string, string>) {
  return useQuery({
    queryKey: ['admin-gmv', params],
    queryFn: () => analyticsService.getGmv(params),
  })
}
