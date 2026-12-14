import { useQuery } from '@tanstack/react-query'
import { catalogService } from '../services/catalog.service'
import { categoriesService } from '../services/categories.service'

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: categoriesService.list,
    staleTime: 5 * 60_000,
  })
}

export function useCategoryCommissions() {
  return useQuery({
    queryKey: ['categories', 'commissions'],
    queryFn: catalogService.getCommissions,
    staleTime: 60_000,
  })
}
