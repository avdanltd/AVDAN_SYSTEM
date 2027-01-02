import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { activityService } from '../services/activity.service'

export function useActivityLog(params: Record<string, string>) {
  return useQuery({
    queryKey: ['admin-audit-log', params],
    queryFn: () => activityService.getLog(params),
    placeholderData: keepPreviousData,
  })
}
