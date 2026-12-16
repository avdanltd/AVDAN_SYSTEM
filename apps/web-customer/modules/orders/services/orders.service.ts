import { apiClient } from '@/lib/api-client'
import type { PaginatedResponse, OrderStatus } from '@avdan/types'

export interface OrderItem {
  id: string
  product_id: string
  product_name: string
  product_image_url: string | null
  price_kobo: number
  quantity: number
  subtotal_kobo: number
}

export interface OrderEvent {
  id: string
  from_state: string | null
  to_state: string
  actor_role: string | null
  created_at: string
}

export interface Order {
  id: string
  vendor_id: string
  vendor_name?: string
  status: OrderStatus
  total_kobo: number
  delivery_fee_kobo: number
  delivery_address: Record<string, unknown>
  // Handover code; the API sends it only to the customer, only while out for delivery.
  delivery_code?: string | null
  created_at: string
  updated_at: string
  items?: OrderItem[]
  events?: OrderEvent[]
  // Money actually sent back (full or partial refund); only on the single-order response.
  refunded_amount_kobo?: number | null
}

export interface PendingDeliveryCode {
  order_id: string
  vendor_name: string | null
  delivery_code: string
}

export const ordersService = {
  /** Orders on the road whose handover code the customer still has to give the rider. */
  getPendingDeliveryCodes: () => apiClient.get<PendingDeliveryCode[]>('/orders/pending-delivery-codes'),
  getOrders: (params?: Record<string, string>) =>
    apiClient.get<PaginatedResponse<Order>>('/orders', params),
  getOrder: (id: string) => apiClient.get<Order>(`/orders/${id}`),
  cancelOrder: (id: string) =>
    apiClient.post<{ message: string }>(`/orders/${id}/cancel`),
}
