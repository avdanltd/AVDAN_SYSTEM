import { apiClient } from '@avdan/mobile'

import type { DeliveryAddress, PaginatedProducts } from '../types'

export interface BatchOrderPayload {
  stores: {
    vendor_id: string
    items: { product_id: string; quantity: number; size?: string | null; color?: string | null }[]
    customer_note?: string
  }[]
  delivery_address: DeliveryAddress
}

/** One order per store, as `POST /orders/batch` returns them. */
export interface BatchOrder {
  id: string
  vendor_id: string
  vendor_name?: string | null
  total_kobo: number
  delivery_fee_kobo: number
  status: string
}

export interface GroupPayment {
  payment_url: string
  reference: string
  order_ids: string[]
}

export interface VerifiedPayment {
  paid: boolean
  order_id: string
  /** Every order the payment covered; several when the cart spanned stores. */
  order_ids?: string[]
  status: string
}

/**
 * Multi-store checkout and the product refresh the cart and wishlist need.
 *
 * Kept apart from `shop.service.ts` so the shared catalogue service stays untouched: a basket
 * spanning stores becomes one order per store, created atomically, and is paid with one charge.
 */
export const checkoutService = {
  /** All or nothing: either every store's order exists afterwards, or none does. */
  createOrders: (payload: BatchOrderPayload) => apiClient.post<BatchOrder[]>('/orders/batch', payload),

  /** One Paystack charge covering several orders. */
  initiateGroupPayment: (orderIds: string[]) =>
    apiClient.post<GroupPayment>('/payment/initiate-group', { order_ids: orderIds }),

  verifyPayment: (reference: string) => apiClient.post<VerifiedPayment>(`/payment/verify/${reference}`, {}),

  /** Fresh copies of specific products (cart stock/price checks, saved items). */
  getProductsByIds: (ids: string[]) =>
    apiClient.get<PaginatedProducts>('/products', { ids: ids.join(','), page: '1', page_size: '100' }),
}
