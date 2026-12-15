import { useMutation, useQueries, useQuery } from '@tanstack/react-query'
import { checkoutService, type CreateOrderPayload, type CreateOrdersPayload } from '../services/checkout.service'

export function useCreateOrder() {
  return useMutation({
    mutationFn: (payload: CreateOrderPayload) => checkoutService.createOrder(payload),
  })
}

export function useInitiatePayment() {
  return useMutation({
    mutationFn: (order_id: string) => checkoutService.initiatePayment(order_id),
  })
}

export function useVerifyPayment() {
  return useMutation({
    mutationFn: (reference: string) => checkoutService.verifyPayment(reference),
  })
}

export function useDeliveryQuote(
  vendorId: string | null,
  lat: number | undefined,
  lng: number | undefined,
  cart: { product_id: string; quantity: number }[],
) {
  const items = cart.map((i) => `${i.product_id}:${i.quantity}`).join(',')
  return useQuery({
    queryKey: ['delivery-quote', vendorId, lat, lng, items],
    queryFn: () => checkoutService.getDeliveryQuote(vendorId as string, lat as number, lng as number, items),
    enabled: vendorId !== null && lat !== undefined && lng !== undefined,
    staleTime: 60_000,
  })
}

export function useCreateOrders() {
  return useMutation({
    mutationFn: (payload: CreateOrdersPayload) => checkoutService.createOrders(payload),
  })
}

export function useInitiateGroupPayment() {
  return useMutation({
    mutationFn: (order_ids: string[]) => checkoutService.initiateGroupPayment(order_ids),
  })
}

/** A delivery quote per store in the cart (each store is its own pickup, so its own fee). */
export function useDeliveryQuotes(
  groups: { vendorId: string; items: { product_id: string; quantity: number }[] }[],
  lat: number | undefined,
  lng: number | undefined,
) {
  return useQueries({
    queries: groups.map((g) => {
      const items = g.items.map((i) => `${i.product_id}:${i.quantity}`).join(',')
      return {
        queryKey: ['delivery-quote', g.vendorId, lat, lng, items],
        queryFn: () => checkoutService.getDeliveryQuote(g.vendorId, lat as number, lng as number, items),
        enabled: lat !== undefined && lng !== undefined,
        staleTime: 60_000,
      }
    }),
  })
}
