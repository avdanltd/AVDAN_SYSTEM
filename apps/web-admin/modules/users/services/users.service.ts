import { apiClient } from '@/lib/api-client'
import type { NewUserStats, PaginatedResponse } from '@avdan/types'
import type { AdminUser, CreateAdminPayload, Hub, CreateHubPayload } from '../types'

export const usersService = {
  getUsers: (params?: Record<string, string>) =>
    apiClient.get<PaginatedResponse<AdminUser>>('/admin/users', params),

  getCounts: () =>
    apiClient.get<{ total: number; by_role: Record<string, number>; by_status: Record<string, number> }>('/admin/users/counts'),

  getNewUserStats: (params: Record<string, string>) =>
    apiClient.get<NewUserStats>('/admin/users/stats', params),

  updateStatus: (id: string, status: string) =>
    apiClient.patch<AdminUser>(`/admin/users/${id}/status`, { status }),

  changeRole: (id: string, role: string) =>
    apiClient.patch<AdminUser>(`/admin/users/${id}/role`, { role }),

  createAdmin: (payload: CreateAdminPayload) =>
    apiClient.post<AdminUser>('/admin/users', payload),

  resendInvite: (id: string) =>
    apiClient.post<AdminUser>(`/admin/users/${id}/resend-invite`),

  revokeInvite: (id: string) =>
    apiClient.delete<void>(`/admin/users/${id}/invite`),

  listHubs: () =>
    apiClient.get<Hub[]>('/admin/hubs'),

  createHub: (payload: CreateHubPayload) =>
    apiClient.post<Hub>('/admin/hubs', payload),

  assignHub: (userId: string, hubId: string | null) =>
    apiClient.patch<AdminUser>(`/admin/users/${userId}/hub`, { hub_id: hubId }),
}
