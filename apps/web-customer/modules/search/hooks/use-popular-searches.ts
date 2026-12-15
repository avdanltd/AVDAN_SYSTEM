'use client'

import { useQuery } from '@tanstack/react-query'

import { useCategories } from '@/modules/categories/hooks/use-categories'
import { nestCategories } from '@/modules/categories/lib/nest'
import { searchService } from '../services/search.service'

/**
 * Popular searches for the empty search box. Uses the API's list when it exists; until then it
 * falls back to our own top-level category names so the box is never blank and never invented.
 */
export function usePopularSearches(): string[] {
  const { data } = useQuery({
    queryKey: ['search', 'popular'],
    queryFn: searchService.popular,
    retry: false,
    staleTime: 10 * 60_000,
  })
  const { data: categories } = useCategories()

  if (data?.terms?.length) return data.terms.slice(0, 5)
  return categories ? nestCategories(categories).slice(0, 5).map(({ category }) => category.name) : []
}
