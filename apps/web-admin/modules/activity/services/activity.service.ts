import { apiClient } from '@/lib/api-client'
import type { PaginatedResponse } from '@avdan/types'
import type { ActivityEntry } from '../types'

export const activityService = {
  getLog: (params: Record<string, string>) =>
    apiClient.get<PaginatedResponse<ActivityEntry>>('/admin/audit-log', params),
}
