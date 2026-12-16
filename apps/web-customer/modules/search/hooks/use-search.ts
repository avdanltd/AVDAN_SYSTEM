'use client'

import { useQuery } from '@tanstack/react-query'
import { useDeferredValue } from 'react'
import { searchService } from '../services/search.service'

export function useSearch(q: string, type: 'products' | 'vendors' | 'all' = 'all', submitted = false) {
  const deferredQ = useDeferredValue(q)
  return useQuery({
    queryKey: ['search', deferredQ, type, submitted],
    queryFn: () => searchService.search(deferredQ, type, submitted),
    enabled: deferredQ.trim().length >= 2,
    staleTime: 30_000,
  })
}
