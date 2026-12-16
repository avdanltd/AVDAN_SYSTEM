import { apiClient } from '@/lib/api-client'
import type { SearchResults } from '../types'

export const searchService = {
  /** Popular searches; empty until enough different people have searched the same thing. */
  popular: () => apiClient.get<{ terms: string[] }>('/search/popular'),
  // `submitted` marks a search the person made (not a keystroke), which is what popular searches count.
  search: (q: string, type: 'products' | 'vendors' | 'all' = 'all', submitted = false, limit = 20) =>
    apiClient.get<SearchResults>('/search', {
      q,
      type,
      limit: String(limit),
      ...(submitted ? { submitted: 'true' } : {}),
    }),
}
