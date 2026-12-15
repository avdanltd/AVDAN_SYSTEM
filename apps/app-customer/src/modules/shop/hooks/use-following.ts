import { useQuery } from '@tanstack/react-query'

import { followingService } from '../services/following.service'

export function useFollowedVendors(ids: string[]) {
  return useQuery({
    queryKey: ['vendors', 'followed', ids],
    queryFn: () => followingService.getVendorsByIds(ids),
    enabled: ids.length > 0,
  })
}
