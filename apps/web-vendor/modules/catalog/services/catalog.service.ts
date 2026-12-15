import { apiClient } from '@/lib/api-client'
import type { CategoryCommission, Product, VendorProfile } from '../types'

// Mirrors CreateProductRequest/UpdateProductRequest in services/vendor/schemas.py — both accept
// category_id and image_urls; category_id is required by the form (product-form.tsx) and was
// missing here even though it's already sent in the actual request payload.
export interface CreateProductPayload {
  name: string
  description?: string
  price_kobo: number
  stock_qty: number
  available: boolean
  category_id?: string
  pricing_model?: 'MARKUP' | 'COMMISSION'
  image_urls?: string[]
  size_stock?: Record<string, number>
  colors?: string[]
  variant_stock?: Record<string, number>
  size_prices?: Record<string, number>
}

export interface UpdateProductPayload {
  name?: string
  description?: string
  price_kobo?: number
  stock_qty?: number
  available?: boolean
  category_id?: string
  pricing_model?: 'MARKUP' | 'COMMISSION'
  image_urls?: string[]
  size_stock?: Record<string, number>
  colors?: string[]
  variant_stock?: Record<string, number>
  size_prices?: Record<string, number>
}

export interface UpdateStockPayload {
  stock_qty?: number
  size_stock?: Record<string, number>
  variant_stock?: Record<string, number>
}

export const catalogService = {
  updateStock: (id: string, stock: UpdateStockPayload) =>
    apiClient.patch<Product>(`/vendors/me/products/${id}/stock`, stock),

  getCommissions: () => apiClient.get<CategoryCommission[]>('/categories/commissions'),

  getVendorProfile: () => apiClient.get<VendorProfile>('/vendors/me'),

  createProduct: (data: CreateProductPayload) =>
    apiClient.post<Product>('/vendors/me/products', data),

  updateProduct: (id: string, data: UpdateProductPayload) =>
    apiClient.patch<Product>(`/vendors/me/products/${id}`, data),

  toggleAvailability: (id: string, available: boolean) =>
    apiClient.patch<Product>(`/vendors/me/products/${id}/availability`, { available }),

  deleteProduct: (id: string) =>
    apiClient.delete<{ message: string }>(`/vendors/me/products/${id}`),
}
