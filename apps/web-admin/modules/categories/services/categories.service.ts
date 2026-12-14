import { apiClient } from '@/lib/api-client'
import type { Category, CategoryCommission, CategoryCreate, CategoryUpdate } from '../types'

export const categoriesService = {
  list: () => apiClient.get<Category[]>('/categories'),
  commissions: () => apiClient.get<CategoryCommission[]>('/categories/commissions'),
  create: (data: CategoryCreate) => apiClient.post<Category>('/categories', data),
  update: (id: string, data: CategoryUpdate) => apiClient.patch<Category>(`/categories/${id}`, data),
  deactivate: (id: string) => apiClient.delete<void>(`/categories/${id}`),
}
