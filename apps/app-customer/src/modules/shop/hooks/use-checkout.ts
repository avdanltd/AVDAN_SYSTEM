import { useCallback, useRef, useState } from 'react'
import * as WebBrowser from 'expo-web-browser'
import { keepPreviousData, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@avdan/mobile'

import { checkoutService, type BatchOrder } from '../services/checkout.service'
import { shopService } from '../services/shop.service'
import { useCartStore, type VendorGroup } from '../store/cart.store'
import type { DeliveryAddress } from '../types'

/** The deep link Paystack redirects to. Must match `scheme` in app.config.ts. */
const RETURN_URL = 'avdancustomer://checkout/callback'

/**
 * Where a payment stands, as the Payment screen shows it.
 *
 * `idle` is the checkout form itself (before anything is placed, or after a payment never
 * started). Everything else is a Payment-screen state from the design.
 */
export type PaymentPhase =
  | 'idle'
  | 'creating'
  | 'opening'
  | 'returned'
  | 'success'
  | 'pending'
  | 'failed'
  | 'cancelled'

export interface CheckoutOutcome {
  orderId: string
  paid: boolean
  /** True when the customer closed the browser without us being able to confirm payment. */
  unconfirmed: boolean
}

/**
 * Create the orders, take one payment, confirm it.
 *
 * Payment opens in `openAuthSessionAsync`, which uses the OS's own hardened browser
 * (SFSafariViewController / Chrome Custom Tab) rather than an in-app WebView. Card details never
 * touch our JavaScript, and it is the pattern Apple and Google expect.
 *
 * On return we always call `POST /payment/verify/{reference}` rather than trusting the redirect.
 * The webhook remains the source of truth, but it may not have arrived yet, or at all on a flaky
 * connection. Verifying here answers "did that work?" immediately, and both paths funnel into the
 * same idempotent server handler.
 *
 * A basket across several stores becomes one order per store (`POST /orders/batch`, atomic) and
 * one Paystack charge (`POST /payment/initiate-group`). One store keeps the single-order path.
 */
export function useCheckout() {
  const [phase, setPhase] = useState<PaymentPhase>('idle')
  const [orders, setOrders] = useState<BatchOrder[]>([])
  const [reference, setReference] = useState<string | null>(null)
  const [paidOrderIds, setPaidOrderIds] = useState<string[]>([])
  // Guards a second tap while a request is already in flight (state updates are async).
  const inFlight = useRef(false)
  const clearVendor = useCartStore((s) => s.clearVendor)
  const qc = useQueryClient()

  const refreshOrders = useCallback(
    (ids: string[]) => {
      void qc.invalidateQueries({ queryKey: ['customer-orders'] })
      for (const id of ids) void qc.invalidateQueries({ queryKey: ['customer-order', id] })
    },
    [qc],
  )

  /**
   * Creates the orders only: nothing is charged. The delivery fees are worked out server side, so
   * the caller compares the real totals with what the customer saw before paying.
   */
  const place = async (groups: VendorGroup[], address: DeliveryAddress, customerNote?: string): Promise<BatchOrder[] | null> => {
    if (inFlight.current) return null
    inFlight.current = true
    try {
      setPhase('creating')
      const created = await checkoutService.createOrders({
        stores: groups.map((g) => ({
          vendor_id: g.vendorId,
          items: g.lines.map((l) => ({
            product_id: l.productId,
            quantity: l.quantity,
            size: l.size ?? null,
            color: l.color ?? null,
          })),
          customer_note: customerNote?.trim() || undefined,
        })),
        delivery_address: address,
      })
      // The orders exist from here on. Clearing those stores' lines now means a customer who
      // abandons payment cannot create a second identical set on retry: they resume from the
      // unpaid orders instead (here, or from the Orders tab).
      for (const g of groups) clearVendor(g.vendorId)
      setOrders(created)
      refreshOrders(created.map((o) => o.id))
      return created
    } catch (e) {
      toast.error('Could not place your order', e instanceof Error ? e.message : 'Please try again.')
      return null
    } finally {
      inFlight.current = false
      setPhase((p) => (p === 'creating' ? 'idle' : p))
    }
  }

  /** Asks Paystack whether `ref` was paid and moves the screen to the matching state. */
  const settle = useCallback(
    async (ref: string, ids: string[], browser?: WebBrowser.WebBrowserAuthSessionResult) => {
      setPhase('returned')
      try {
        const verified = await checkoutService.verifyPayment(ref)
        const covered = verified.order_ids?.length ? verified.order_ids : [verified.order_id]
        refreshOrders([...ids, ...covered])
        if (verified.paid) {
          setPaidOrderIds(covered)
          setPhase('success')
          return
        }
        // Not paid. Leaving the browser ourselves is a cancellation; coming back through the
        // redirect without a confirmed charge is a failure.
        setPhase(browser && (browser.type === 'cancel' || browser.type === 'dismiss') ? 'cancelled' : 'failed')
      } catch {
        // We could not ask. Never say "failed" for money that may have left the account.
        setPhase('pending')
      }
    },
    [refreshOrders],
  )

  /** Charge the given (already created, unpaid) orders. Safe to call again to retry. */
  const pay = async (toPay: BatchOrder[]): Promise<void> => {
    if (inFlight.current || toPay.length === 0) return
    inFlight.current = true
    const ids = toPay.map((o) => o.id)
    try {
      setPhase('opening')
      const payment =
        ids.length === 1
          ? await shopService.initiatePayment(ids[0])
          : await checkoutService.initiateGroupPayment(ids)
      setReference(payment.reference)
      const result = await WebBrowser.openAuthSessionAsync(payment.payment_url, RETURN_URL)
      await settle(payment.reference, ids, result)
    } catch (e) {
      toast.error('Could not start payment', e instanceof Error ? e.message : 'Please try again.')
      setPhase('idle')
    } finally {
      inFlight.current = false
    }
  }

  /** "Check payment status": verify the last reference again without opening Paystack. */
  const recheck = async (): Promise<void> => {
    if (!reference || inFlight.current) return
    inFlight.current = true
    try {
      await settle(
        reference,
        orders.map((o) => o.id),
      )
    } finally {
      inFlight.current = false
    }
  }

  /**
   * Retry payment for one order that already exists but was never paid (used by Order detail's
   * "Pay now"). Same secure browser and verify-on-return as above; the caller decides where to go.
   */
  const payExistingOrder = async (orderId: string): Promise<CheckoutOutcome | null> => {
    if (inFlight.current) return null
    inFlight.current = true
    try {
      setPhase('opening')
      const payment = await shopService.initiatePayment(orderId)
      const result = await WebBrowser.openAuthSessionAsync(payment.payment_url, RETURN_URL)
      setPhase('returned')
      const verified = await shopService.verifyPayment(payment.reference)
      refreshOrders([orderId])
      if (verified.paid) {
        toast.success('Payment confirmed')
        return { orderId, paid: true, unconfirmed: false }
      }
      if (result.type === 'cancel' || result.type === 'dismiss') toast.info('Payment not completed')
      return { orderId, paid: false, unconfirmed: true }
    } catch (e) {
      toast.error('Could not start payment', e instanceof Error ? e.message : 'Please try again.')
      return null
    } finally {
      inFlight.current = false
      setPhase('idle')
    }
  }

  /** Back to the form (orders stay placed, so paying again reuses them). */
  const backToForm = () => setPhase('idle')

  return {
    phase,
    orders,
    reference,
    paidOrderIds,
    isBusy: phase === 'creating' || phase === 'opening' || phase === 'returned',
    place,
    pay,
    payExistingOrder,
    recheck,
    backToForm,
  }
}

interface QuoteInput {
  vendorId: string
  lines: { productId: string; quantity: number }[]
}

/** One delivery quote per store in the basket, once the customer's location is known. */
export function useDeliveryQuotes(groups: QuoteInput[], coords: { lat: number; lng: number } | null) {
  return useQueries({
    queries: groups.map((g) => {
      const items = g.lines.map((i) => `${i.productId}:${i.quantity}`).join(',')
      return {
        queryKey: ['delivery-quote', g.vendorId, coords?.lat, coords?.lng, items],
        queryFn: () => shopService.getDeliveryQuote(g.vendorId, coords?.lat ?? 0, coords?.lng ?? 0, items),
        enabled: coords !== null,
        staleTime: 60_000,
      }
    }),
  })
}

/** Fresh copies of products, for stock, price and open/closed checks on cart and wishlist. */
export function useProductsByIds(ids: string[]) {
  const key = [...ids].sort().join(',')
  return useQuery({
    queryKey: ['products-by-ids', key],
    queryFn: () => checkoutService.getProductsByIds(ids),
    enabled: ids.length > 0,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  })
}
