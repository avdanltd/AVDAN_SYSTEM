'use client'

import { OrderReviewCard } from '@/modules/reviews/components/order-review-card'
import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Button,
  ConfirmDialog,
  OrderStatusBadge,
  Skeleton,
  EmptyState,
  cn,
  toast,
} from '@avdan/ui'
import { Check, KeyRound, MapPin, Package, Truck } from 'lucide-react'
import { useOrder } from '../hooks/use-order'
import { useCancelOrder } from '../hooks/use-cancel-order'
import { useInitiatePayment } from '@/modules/checkout/hooks/use-checkout'
import { ROUTES } from '@/config/routes'
import { Crumbs, PageHead } from '@/components/common/page-head'
import { journey } from '../lib/order-journey'

function formatPrice(kobo: number): string {
  return (kobo / 100).toLocaleString('en-NG', { style: 'currency', currency: 'NGN' })
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('en-NG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** "15 Dec" over "14:43": a delivery can span days, so the date always shows. */
function formatStepTime(iso: string): React.ReactNode {
  const d = new Date(iso)
  return (
    <>
      <span className="block">{d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</span>
      <span className="block">{d.toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit', hour12: false })}</span>
    </>
  )
}

/** One plain sentence per status, in the customer's words. */
const STATUS_MESSAGE: Record<string, string> = {
  PENDING: 'Payment is needed before this store can prepare your order.',
  PAID: 'Payment received. The store has your order.',
  VENDOR_ACCEPTED: 'The store accepted your order and will pack it soon.',
  PREPARING: 'The store is packing your items.',
  READY_FOR_PICKUP: 'Your order is ready for pickup by a rider.',
  PICKED_UP: 'A rider has collected your order.',
  IN_TRANSIT_TO_HUB: 'Your order is on its way to the agent hub.',
  ARRIVED_AT_HUB: 'Your order has reached the agent hub.',
  AT_HUB: 'Your order is at the agent hub for a quality check.',
  QA_IN_PROGRESS: 'Your order is being checked before delivery.',
  QA_PASSED: 'Your order passed its check and is about to set off.',
  OUT_FOR_DELIVERY: 'Your rider is on the way.',
  DELIVERED: 'Your order has been delivered.',
  PAYMENT_RELEASE_PENDING: 'Your order has been delivered.',
  PAYMENT_RELEASED: 'Your order has been delivered.',
  COMPLETED: 'Your order has been delivered.',
  DISPUTED: 'Your payment was received. Our team is reviewing the issue.',
  DISPUTE_RESOLVED: 'The issue was reviewed and resolved.',
}

const IN_TRANSIT_STATUSES = new Set([
  'PICKED_UP',
  'IN_TRANSIT_TO_HUB',
  'ARRIVED_AT_HUB',
  'AT_HUB',
  'OUT_FOR_DELIVERY',
])

export function OrderDetailPage({ id }: { id: string }) {
  const router = useRouter()
  const { data: order, isLoading, error } = useOrder(id)
  const { mutate: cancelOrder, isPending: isCancelling } = useCancelOrder(id)
  const [cancelOpen, setCancelOpen] = useState(false)
  const { mutate: startPayment, isPending: isStartingPayment } = useInitiatePayment()

  function handlePayAgain() {
    startPayment(id, {
      onSuccess: (payment) => window.location.assign(payment.payment_url),
      onError: (err) => toast.error(err instanceof Error ? err.message : 'Could not start payment. Please try again.'),
    })
  }

  function handleCancel() {
    cancelOrder(undefined, {
      onSuccess: () => {
        toast.success('Order cancelled successfully')
        setCancelOpen(false)
      },
      onError: (err) => {
        toast.error(err instanceof Error ? err.message : 'Failed to cancel order')
        setCancelOpen(false)
      },
    })
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    )
  }

  if (error || !order) {
    return (
      <EmptyState
        title="Order not found"
        description="This order may no longer be available."
        action={{ label: 'Back to orders', onClick: () => router.push(ROUTES.orders) }}
        icon={<Package className="h-6 w-6" />}
      />
    )
  }

  const canCancel = order.status === 'PENDING'
  const canTrack = IN_TRANSIT_STATUSES.has(order.status)
  const address = order.delivery_address as Record<string, string>
  const { steps, current, halted } = journey(order.status, order.events)
  const ref = order.id.slice(0, 8).toUpperCase()
  const itemsKobo = order.items?.reduce((sum, i) => sum + i.subtotal_kobo, 0) ?? order.total_kobo
  const message = STATUS_MESSAGE[order.status] ?? 'We will keep this page up to date as your order moves.'
  const box = 'rounded-[20px] border border-border bg-background p-6 max-sm:p-5'
  const line = (label: string, value: string, strong = false) => (
    <div className={`flex items-baseline justify-between gap-3 ${strong ? 'border-t border-border pt-3 text-[1.1rem] font-bold' : 'text-[0.95rem]'}`}>
      <span className={strong ? '' : 'text-muted-foreground'}>{label}</span>
      <b>{value}</b>
    </div>
  )

  return (
    <>
      <Crumbs items={[{ label: 'Home', href: ROUTES.home }, { label: 'My orders', href: ROUTES.orders }, { label: `Order #${ref}` }]} />
      <PageHead title={`Order #${ref}`} intro={`${formatDate(order.created_at)}${order.vendor_name ? ` · ${order.vendor_name}` : ''}`} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
        <div className="space-y-6">
          <section className={`${box} space-y-4`}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[1.3rem] font-bold tracking-[-0.02em]">Order status</h2>
              <OrderStatusBadge status={order.status} />
            </div>
            <p className={halted ? 'font-bold text-destructive' : 'text-muted-foreground'}>{halted ?? message}</p>

            {!halted && current >= 0 && (
              <ol className="grid grid-cols-4" aria-label="Progress">
                {steps.map((step, i) => {
                  const next = steps[i + 1]
                  return (
                    <li key={step.label} className="relative flex flex-col items-center gap-2 text-center">
                      {next && (
                        <span aria-hidden className="absolute left-1/2 top-[19px] -z-0 h-1 w-full bg-border">
                          <span className="block h-full bg-info" style={{ width: next.done ? '100%' : step.done ? '40%' : '0%' }} />
                        </span>
                      )}
                      <span
                        className={cn(
                          'relative z-10 grid h-10 w-10 place-items-center rounded-full border-2 text-[0.95rem] font-bold',
                          step.done ? 'border-info bg-info text-white' : 'border-border bg-secondary text-muted-foreground',
                        )}
                      >
                        {step.done ? <Check className="h-5 w-5" aria-hidden /> : i + 1}
                      </span>
                      <b className={cn('px-1 text-[0.9rem] leading-tight max-sm:text-[0.78rem]', !step.done && 'text-muted-foreground')}>{step.label}</b>
                      <small className="min-h-8 text-[0.8rem] leading-tight text-muted-foreground max-sm:text-[0.72rem]">
                        {step.at ? formatStepTime(step.at) : ''}
                      </small>
                    </li>
                  )
                })}
              </ol>
            )}

            <div className="flex flex-wrap items-center gap-3">
              {canCancel && (
                <Button className="h-12 rounded-xl px-6 font-bold" onClick={handlePayAgain} disabled={isStartingPayment || isCancelling}>
                  {isStartingPayment ? 'Opening payment…' : 'Complete payment'}
                </Button>
              )}
              {canCancel && (
                <Button variant="outline" className="h-12 rounded-xl px-6 font-bold" onClick={() => setCancelOpen(true)}>
                  Cancel order
                </Button>
              )}
              {canTrack && (
                <Button className="h-12 rounded-xl px-6 font-bold" asChild>
                  <Link href={ROUTES.orderTrack(order.id)}>
                    <Truck className="mr-2 h-[18px] w-[18px]" aria-hidden />
                    Track order
                  </Link>
                </Button>
              )}
              {(halted || order.status === 'DISPUTED') && (
                <Link href={ROUTES.help} className="inline-flex min-h-11 items-center font-bold text-info hover:underline hover:underline-offset-4">
                  Contact support
                </Link>
              )}
            </div>
          </section>

          <section className={`${box} space-y-3`}>
            <h2 className="text-[1.3rem] font-bold tracking-[-0.02em]">{order.vendor_name ?? 'Your order'}</h2>
            {order.items && order.items.length > 0 ? (
              <ul className="divide-y divide-border">
                {order.items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3.5 py-3">
                    <span className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-secondary text-muted-foreground/50">
                      {item.product_image_url ? <Image src={item.product_image_url} alt="" fill sizes="56px" className="object-cover" /> : <Package className="h-5 w-5" aria-hidden />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <Link href={ROUTES.product(item.product_id)} className="line-clamp-2 font-bold hover:text-info">
                        {item.product_name}
                      </Link>
                      <small className="text-muted-foreground">
                        {formatPrice(item.price_kobo)} × {item.quantity}
                      </small>
                    </span>
                    <b className="shrink-0">{formatPrice(item.subtotal_kobo)}</b>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No item details available.</p>
            )}
            <div className="space-y-2 pt-1">
              {line('Items', formatPrice(itemsKobo))}
              {line('Delivery', formatPrice(order.delivery_fee_kobo))}
              {line('Total', formatPrice(order.total_kobo + order.delivery_fee_kobo), true)}
              {order.refunded_amount_kobo ? line('Refunded', formatPrice(order.refunded_amount_kobo)) : null}
            </div>
          </section>

          <OrderReviewCard orderId={order.id} />
        </div>

        <aside className="space-y-6">
          {order.delivery_code && (
            <section className="rounded-[20px] border-2 border-info bg-accent p-6 text-center max-sm:p-5">
              <b className="flex items-center justify-center gap-2 text-info">
                <KeyRound className="h-[18px] w-[18px]" aria-hidden />
                Delivery code
              </b>
              <p className="my-2 font-display text-[2.6rem] font-bold leading-none tracking-[0.3em] text-foreground">{order.delivery_code}</p>
              <p className="text-[0.88rem] text-muted-foreground">Give this code to the rider only after you have received this order.</p>
            </section>
          )}

          <section className={`${box} space-y-2`}>
            <h2 className="flex items-center gap-2 text-[1.3rem] font-bold tracking-[-0.02em]">
              <MapPin className="h-5 w-5" aria-hidden />
              Delivery address
            </h2>
            {address.street && <p className="font-bold">{address.street}</p>}
            {(address.city || address.state) && <p className="text-muted-foreground">{[address.city, address.lga, address.state].filter(Boolean).join(', ')}</p>}
            {address.landmark && <p className="text-muted-foreground">Near {address.landmark}</p>}
            {address.phone && <p className="text-muted-foreground">{address.phone}</p>}
            {address.notes && (
              <>
                <b className="block pt-1">Delivery notes</b>
                <p className="text-muted-foreground">{address.notes}</p>
              </>
            )}
          </section>
        </aside>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Cancel this order?"
        description="Are you sure you want to cancel this order? This action cannot be undone."
        confirmLabel="Yes, cancel order"
        cancelLabel="Keep order"
        destructive
        loading={isCancelling}
        onConfirm={handleCancel}
      />
    </>
  )
}
