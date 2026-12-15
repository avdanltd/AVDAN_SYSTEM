'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQueries } from '@tanstack/react-query'
import { Button, EmptyState, OrderStatusBadge, Skeleton } from '@avdan/ui'
import { CheckCircle2, KeyRound, Package, ShoppingBag, Store, Truck, XCircle } from 'lucide-react'
import { useInitiateGroupPayment, useInitiatePayment, useVerifyPayment } from '../hooks/use-checkout'
import { ordersService, type Order } from '@/modules/orders/services/orders.service'
import { ROUTES } from '@/config/routes'

function formatPrice(kobo: number): string {
  return (kobo / 100).toLocaleString('en-NG', { style: 'currency', currency: 'NGN' })
}

export function CheckoutSuccessPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const reference = searchParams.get('reference') ?? searchParams.get('trxref')

  const { mutate: verifyPayment, data: verified, isPending: isVerifying, isError: verifyFailed } = useVerifyPayment()
  // Verifying is idempotent on the server, so running it again (React dev mode mounts twice) is safe.
  // A guard that skipped the second run left the page waiting on a result nothing was subscribed to.
  useEffect(() => {
    if (reference) verifyPayment(reference)
  }, [reference, verifyPayment])

  const { mutate: retryPayment, isPending: isRetryingOne } = useInitiatePayment()
  const { mutate: retryGroup, isPending: isRetryingGroup } = useInitiateGroupPayment()
  const isRetrying = isRetryingOne || isRetryingGroup
  const orderIds = verified?.order_ids && verified.order_ids.length > 1 ? verified.order_ids : null

  function handleRetry() {
    if (!verified?.order_id) return
    const go = (p: { payment_url: string }) => {
      window.location.href = p.payment_url
    }
    // A cart that spanned stores is paid for together again, not order by order.
    if (orderIds) retryGroup(orderIds, { onSuccess: go })
    else retryPayment(verified.order_id, { onSuccess: go })
  }

  // No reference in the URL at all — someone navigated here directly rather than via a Paystack
  // redirect. Nothing to verify.
  if (!reference) {
    return (
      <div className="mx-auto max-w-md py-10">
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title="No payment to confirm"
          description="This page confirms a payment after checkout. If you're looking for an order, check your order history."
          action={{ label: 'View orders', onClick: () => router.push(ROUTES.orders) }}
        />
      </div>
    )
  }

  if (isVerifying || (!verified && !verifyFailed)) {
    return (
      <div className="mx-auto max-w-md space-y-4 py-10">
        <Skeleton className="mx-auto h-16 w-16 rounded-full" />
        <Skeleton className="mx-auto h-6 w-56" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    )
  }

  // Never trust the redirect alone — a customer can land back on this URL whether or not they
  // actually paid, so `paid` (from the server-verified reference) decides what's shown, not the
  // mere fact that Paystack sent them here.
  if (verifyFailed || !verified) {
    return (
      <div className="mx-auto max-w-md py-10">
        <EmptyState
          icon={<XCircle className="h-6 w-6" />}
          title="Couldn't confirm this payment"
          description="We couldn't verify this payment reference. If you were charged, it will reflect on your order shortly — check your order history."
          action={{ label: 'View orders', onClick: () => router.push(ROUTES.orders) }}
        />
      </div>
    )
  }

  if (!verified.paid) {
    return (
      <div className="mx-auto max-w-md space-y-6 py-10 text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-destructive/10">
          <XCircle className="h-10 w-10 text-destructive" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-foreground">Payment not completed</h1>
          <p className="mx-auto max-w-sm text-muted-foreground">
            Your order is saved but payment wasn't confirmed. You can try again — nothing has been
            charged twice.
          </p>
        </div>
        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <Button onClick={handleRetry} disabled={isRetrying} size="lg">
            {isRetrying ? 'Redirecting…' : 'Try Again'}
          </Button>
          <Button variant="outline" size="lg" asChild>
            <Link href={ROUTES.order(verified.order_id)}>View Order</Link>
          </Button>
        </div>
      </div>
    )
  }

  // Paid and verified: one order, or one per store when the cart spanned stores.
  return <PaymentConfirmed reference={reference} orderIds={orderIds ?? [verified.order_id]} />
}

const NEXT_STEPS = [
  { icon: Store, title: 'The store prepares', text: 'Each store packs its own order.' },
  { icon: Truck, title: 'A rider collects it', text: 'You can follow every delivery.' },
  { icon: KeyRound, title: 'Share your code', text: 'Give the delivery code only when it arrives.' },
]

/** The payment result card (Handoff 03 .result): reference and total, a row per store order, what happens next. */
function PaymentConfirmed({ reference, orderIds }: { reference: string; orderIds: string[] }) {
  const orders = useQueries({
    queries: orderIds.map((id) => ({
      queryKey: ['order', id],
      queryFn: () => ordersService.getOrder(id),
      staleTime: 15_000,
    })),
  })
  const loaded = orders.every((o) => o.data)
  const totalKobo = orders.reduce((sum, o) => sum + (o.data ? o.data.total_kobo + o.data.delivery_fee_kobo : 0), 0)
  const many = orderIds.length > 1

  return (
    <div className="mx-auto my-[6vh] max-w-[560px] space-y-5 text-center max-sm:my-6">
      <section className="rounded-[20px] border border-border bg-background p-8 max-sm:p-5">
        <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
          <div className="avdan-animate-celebrate-ring absolute inset-0 rounded-full bg-success/25" />
          <div className="avdan-animate-celebrate relative flex h-24 w-24 items-center justify-center rounded-full bg-success/15">
            <CheckCircle2 className="h-12 w-12 text-success" strokeWidth={2.25} />
          </div>
        </div>
        <h1 className="mt-5 text-[clamp(1.7rem,3vw,2.2rem)] font-bold tracking-[-0.03em]">Payment confirmed</h1>
        <p className="mx-auto mt-2 max-w-sm text-muted-foreground">
          {many
            ? `Your payment covers ${orderIds.length} orders. Each store prepares and delivers its own.`
            : 'Your store has been told and is getting your order ready.'}
        </p>

        <dl className="mx-auto mt-6 grid max-w-sm grid-cols-2 gap-y-1 rounded-xl bg-secondary px-4 py-3 text-left text-[0.92rem]">
          <dt className="text-muted-foreground">Total paid</dt>
          <dd className="text-right text-[1.05rem] font-bold">{loaded ? formatPrice(totalKobo) : '…'}</dd>
          <dt className="text-muted-foreground">Reference</dt>
          <dd className="truncate text-right font-mono text-[0.8rem]" title={reference}>{reference.replace(/^avdan-/, '').slice(0, 14).toUpperCase()}</dd>
        </dl>

        <ul className="mt-6 space-y-3 text-left">
          {orderIds.map((id, i) => (
            <StoreOrderRow key={id} order={orders[i]?.data} />
          ))}
        </ul>

        <div className="mt-7 flex flex-col items-center gap-2">
          <Button size="lg" className="h-[54px] w-full rounded-xl text-[1.03rem] font-bold" asChild>
            <Link href={many ? ROUTES.orders : ROUTES.orderTrack(orderIds[0] as string)}>
              <Truck className="mr-2 h-[18px] w-[18px]" aria-hidden />
              {many ? 'View my orders' : 'Track my order'}
            </Link>
          </Button>
          <Link href={ROUTES.products} className="inline-flex min-h-11 items-center gap-2 font-bold text-info hover:underline hover:underline-offset-4">
            <ShoppingBag className="h-4 w-4" aria-hidden />
            Continue shopping
          </Link>
        </div>
      </section>

      <section aria-label="What happens next" className="rounded-[20px] border border-border bg-background p-6 text-left max-sm:p-5">
        <h2 className="mb-3 text-[1.05rem] font-bold">What happens next</h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {NEXT_STEPS.map((st, i) => (
            <li key={st.title} className="flex gap-3 sm:flex-col sm:gap-2">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-info">
                <st.icon className="h-5 w-5" aria-hidden />
              </span>
              <span>
                <b className="block text-[0.95rem]">{i + 1}. {st.title}</b>
                <span className="text-[0.85rem] text-muted-foreground">{st.text}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}

function StoreOrderRow({ order }: { order: Order | undefined }) {
  if (!order) return <Skeleton className="h-24 w-full rounded-xl" />
  const items = order.items ?? []
  return (
    <li className="rounded-xl border border-border p-4">
      <div className="flex items-center justify-between gap-2">
        <b className="inline-flex min-w-0 items-center gap-2 text-info">
          <Store className="h-[18px] w-[18px] shrink-0" aria-hidden />
          <span className="truncate">{order.vendor_name ?? 'Store'}</span>
        </b>
        <OrderStatusBadge status={order.status} />
      </div>
      <p className="mt-2 line-clamp-2 text-[0.9rem] text-muted-foreground">
        {items.map((i) => `${i.product_name} ×${i.quantity}`).join(', ')}
      </p>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <span className="font-mono text-[0.78rem] text-muted-foreground">#{order.id.slice(0, 8).toUpperCase()}</span>
        <b>{formatPrice(order.total_kobo + order.delivery_fee_kobo)}</b>
      </div>
      <Link href={ROUTES.orderTrack(order.id)} className="mt-1 inline-flex min-h-11 items-center font-bold text-info hover:underline hover:underline-offset-4">
        Track this order
      </Link>
    </li>
  )
}
