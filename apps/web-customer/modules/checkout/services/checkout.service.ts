import type { DeliveryQuote } from '@avdan/types'

import { apiClient } from '@/lib/api-client'

export interface CreateOrderPayload {
  vendor_id: string
  items: { product_id: string; quantity: number; size?: string | null; color?: string | null }[]
  delivery_address: {
    street: string
    city: string
    state: string
    notes?: string
    // Who the rider calls on arrival.
    phone: string
    lat: number
    lng: number
  }
  customer_note?: string
}

export interface CreateOrdersPayload {
  stores: { vendor_id: string; items: CreateOrderPayload['items']; customer_note?: string }[]
  delivery_address: CreateOrderPayload['delivery_address']
}

export interface OrderCreated {
  id: string
  vendor_id: string
  vendor_name?: string | null
  total_kobo: number
  delivery_fee_kobo: number
  status: string
}

export interface PaymentInitiated {
  payment_url: string
  reference: string
}

export interface PaymentVerified {
  paid: boolean
  order_id: string
  /** Every order the payment covered; several when the cart spanned stores. */
  order_ids?: string[]
  status: string
}

export const checkoutService = {
  getDeliveryQuote: (vendorId: string, lat: number, lng: number, items: string) =>
    apiClient.get<DeliveryQuote>('/orders/delivery-quote', {
      vendor_id: vendorId,
      lat: String(lat),
      lng: String(lng),
      // The cart as "product_id:qty,…", so products with a special delivery fee are priced in.
      items,
    }),
  createOrder: (payload: CreateOrderPayload) =>
    apiClient.post<OrderCreated>('/orders', payload),
  /** One order per store, all or nothing. */
  createOrders: (payload: CreateOrdersPayload) => apiClient.post<OrderCreated[]>('/orders/batch', payload),
  /** One payment for the orders of a multi-store cart. */
  initiateGroupPayment: (order_ids: string[]) =>
    apiClient.post<{ payment_url: string; reference: string; order_ids: string[] }>('/payment/initiate-group', { order_ids }),
  initiatePayment: (order_id: string) =>
    apiClient.post<PaymentInitiated>(`/payment/initiate/${order_id}`),
  verifyPayment: (reference: string) =>
    apiClient.post<PaymentVerified>(`/payment/verify/${reference}`),
}
