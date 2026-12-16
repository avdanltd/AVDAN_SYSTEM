import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { hubService } from '../services/hub.service'

/** Figures for the last `periodDays` Lagos calendar days, today included. */
export function useHubStats(periodDays = 7) {
  return useQuery({
    queryKey: ['hub-stats', periodDays],
    queryFn: () => hubService.getStats(periodDays),
    refetchInterval: 30_000,
    placeholderData: keepPreviousData,
  })
}
