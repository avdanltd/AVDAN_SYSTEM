import { useQuery } from '@tanstack/react-query'
import { analyticsService } from '../services/analytics.service'
import type { VolumeRange } from '../types'

export function useOrderVolume(range: VolumeRange) {
  return useQuery({
    queryKey: ['admin-analytics-order-volume', range],
    queryFn: () => analyticsService.getOrderVolume(range),
  })
}
