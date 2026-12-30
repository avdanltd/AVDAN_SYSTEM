import { apiClient } from '@/lib/api-client'

export interface InboxConversation {
  id: string
  user_id: string
  user_name: string | null
  user_role: string | null
  status: 'open' | 'waiting' | 'resolved'
  assignee_id: string | null
  last_message_at: string | null
  last_message_preview: string | null
  unread: number
}

export const supportService = {
  inbox: (scope: string, status?: string) =>
    apiClient.get<{ items: InboxConversation[] }>(
      `/admin/support/conversations?scope=${scope}${status ? `&status=${status}` : ''}`,
    ),
  claim: (id: string) => apiClient.post<InboxConversation>(`/admin/support/conversations/${id}/claim`, {}),
  setStatus: (id: string, status: string) =>
    apiClient.post<InboxConversation>(`/admin/support/conversations/${id}/status`, { status }),
  setAvailability: (available: boolean) => apiClient.put('/admin/support/availability', { available }),
}
