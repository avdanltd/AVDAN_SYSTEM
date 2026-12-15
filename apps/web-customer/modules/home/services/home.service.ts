import { apiClient } from '@/lib/api-client'
import type { HomeContent } from '../types'

export const homeService = {
  /** Admin-managed campaign content. The endpoint arrives with the admin backend phase. */
  getContent: () => apiClient.get<Partial<HomeContent>>('/home/content'),
}
