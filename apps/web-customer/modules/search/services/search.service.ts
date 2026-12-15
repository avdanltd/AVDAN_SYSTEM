import { apiClient } from '@/lib/api-client'
import type { SearchResults } from '../types'

export const searchService = {
  /** Popular searches; the endpoint arrives with the backend phase, callers fall back until then. */
  popular: () => apiClient.get<{ terms: string[] }>('/search/popular'),
  search: (q: string, type: 'products' | 'vendors' | 'all' = 'all', limit = 20) =>
    apiClient.get<SearchResults>('/search', { q, type, limit: String(limit) }),
}
