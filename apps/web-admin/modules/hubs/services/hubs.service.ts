import { apiClient } from '@/lib/api-client'
import type { Hub } from '@/modules/users/types'

export const hubsService = {
  update: (id: string, data: { name: string; capacity: number }) => apiClient.patch<Hub>(`/admin/hubs/${id}`, data),
  remove: (id: string) => apiClient.delete<void>(`/admin/hubs/${id}`),
}
