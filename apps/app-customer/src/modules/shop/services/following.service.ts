import { apiClient } from '@avdan/mobile'

import type { Vendor } from '../types'

/** Stores for the ids the customer follows (`GET /vendors?ids=`, no brand grouping: each id is a branch). */
export const followingService = {
  getVendorsByIds: (ids: string[]) =>
    apiClient.get<{ items: Vendor[]; total: number }>('/vendors', {
      ids: ids.slice(0, 100).join(','),
      group: 'false',
      page_size: '100',
    }),
}
