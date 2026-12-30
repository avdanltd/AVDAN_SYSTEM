import { apiClient } from '@/lib/api-client'

export type SavedKind = 'product' | 'vendor'

export interface SavedLists {
  products: string[]
  vendors: string[]
}

/** The customer's wishlist and followed stores, held on the account (same lists as the apps). */
export const savedService = {
  get: () => apiClient.get<SavedLists>('/saved'),
  merge: (lists: SavedLists) => apiClient.post<SavedLists>('/saved/merge', lists),
  save: (kind: SavedKind, id: string) => apiClient.put<void>(`/saved/${kind}/${id}`),
  unsave: (kind: SavedKind, id: string) => apiClient.delete<void>(`/saved/${kind}/${id}`),
}
