'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { Badge, Button, OrderStatusBadge, Skeleton, EmptyState } from '@avdan/ui'
import { Clock, KeyRound, MapPin, Phone, Truck } from 'lucide-react'
import { Crumbs, PageHead } from '@/components/common/page-head'
import { useOrder } from '@/modules/orders/hooks/use-order'
import { useOrderTracking } from '../hooks/use-order-tracking'
import { ROUTES } from '@/config/routes'

// Dynamic import with ssr:false — Leaflet requires browser APIs
const TrackingMap = dynamic(
  () => import('./tracking-map').then((m) => m.TrackingMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[min(520px,60vh)] items-center justify-center rounded-[20px] border border-border bg-muted">
        <div className="text-center text-muted-foreground">
          <MapPin className="mx-auto mb-2 h-8 w-8 opacity-40" />
          <p className="text-sm">Loading map…</p>
        </div>
      </div>
    ),
  },
)

const STAGE_TEXT: Record<string, string> = {
  to_vendor: 'Rider is heading to the store',
  to_hub: 'On the way to our hub for a quality check',
  at_hub: 'At our hub for a quality check',
  to_customer: 'Arriving in',
}

export function TrackingPage({ id }: { id: string }) {
  const { data: order, isLoading: orderLoading } = useOrder(id)
  const tracking = useOrderTracking(id)

  if (orderLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-[400px] w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    )
  }

  if (!order) {
    return (
      <EmptyState
        title="Order not found"
        description="Could not load tracking information."
        action={{ label: 'Back to orders', onClick: () => window.history.back() }}
        icon={<Truck className="h-6 w-6" />}
      />
    )
  }

  const hasLocation = tracking.location !== null
  const addr = order.delivery_address as { lat?: unknown; lng?: unknown; street?: string; city?: string; state?: string }
  const destination =
    typeof addr.lat === 'number' && typeof addr.lng === 'number' ? { lat: addr.lat, lng: addr.lng } : null
  const ref = order.id.slice(0, 8).toUpperCase()
  const box = 'rounded-[20px] border border-border bg-background p-6 max-sm:p-5'
  const onTheWay = ['PICKED_UP', 'IN_TRANSIT_TO_HUB', 'ARRIVED_AT_HUB', 'AT_HUB', 'OUT_FOR_DELIVERY'].includes(tracking.status ?? order.status)

  return (
    <div>
      <Crumbs
        items={[
          { label: 'Home', href: ROUTES.home },
          { label: 'My orders', href: ROUTES.orders },
          { label: `Order #${ref}`, href: ROUTES.order(id) },
          { label: 'Track' },
        ]}
      />
      <PageHead title="Track your order" intro={`${order.vendor_name ?? 'Your order'} · #${ref}`} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px] lg:items-start">
        {hasLocation ? (
          <TrackingMap
            lat={tracking.location!.lat}
            lng={tracking.location!.lng}
            riderName={tracking.rider?.name ?? undefined}
            destination={destination}
            lastLeg={tracking.stage === 'to_customer'}
          />
        ) : (
          <div className="flex h-[min(520px,60vh)] flex-col items-center justify-center gap-3 rounded-[20px] border border-dashed border-border bg-muted/30 p-6 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-accent text-info">
              <MapPin className="h-7 w-7" aria-hidden />
            </span>
            <div>
              <p className="text-[1.15rem] font-bold">{onTheWay ? 'Waiting for the rider’s location' : 'Location not yet available'}</p>
              <p className="mt-1 text-sm text-muted-foreground">The map appears here as soon as a rider begins the delivery.</p>
            </div>
            <Link href={ROUTES.order(id)} className="inline-flex min-h-11 items-center font-bold text-info hover:underline hover:underline-offset-4">
              Order details
            </Link>
          </div>
        )}

        <aside className="space-y-6">
          <section className={`${box} space-y-3`}>
            <div className="flex flex-wrap items-center gap-2">
              <OrderStatusBadge status={tracking.status ?? order.status} />
              {tracking.connected && (
                <Badge variant="outline" className="gap-1 border-success/30 bg-success-muted text-xs text-success">
                  <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-success" />
                  Live
                </Badge>
              )}
            </div>
            {tracking.stage && (
              <h2 className="flex items-center gap-2 text-[1.3rem] font-bold leading-snug tracking-[-0.02em]">
                <Clock className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
                <span>
                  {STAGE_TEXT[tracking.stage]}
                  {tracking.etaSeconds != null && tracking.stage !== 'at_hub' && ` ${Math.max(1, Math.round(tracking.etaSeconds / 60))} min`}
                </span>
              </h2>
            )}
            {(addr.street || addr.city) && (
              <p className="text-muted-foreground">
                {[addr.street, addr.city, addr.state].filter(Boolean).join(', ')}
              </p>
            )}

            {tracking.rider && (
              <div className="space-y-3 border-t border-border pt-3">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent font-bold text-info" aria-hidden>
                    {(tracking.rider.name ?? 'R').slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <b className="block truncate">{tracking.rider.name ?? 'Assigned rider'} · Rider</b>
                    {tracking.rider.phone && <small className="text-muted-foreground">{tracking.rider.phone}</small>}
                  </div>
                </div>
                {tracking.rider.phone && (
                  <Button variant="outline" className="h-12 w-full rounded-xl font-bold" asChild>
                    <a href={`tel:${tracking.rider.phone}`}>
                      <Phone className="mr-2 h-[18px] w-[18px]" aria-hidden />
                      Call rider
                    </a>
                  </Button>
                )}
              </div>
            )}
          </section>

          {order.delivery_code && (
            <section className="rounded-[20px] border-2 border-info bg-accent p-6 text-center max-sm:p-5">
              <b className="flex items-center justify-center gap-2 text-info">
                <KeyRound className="h-[18px] w-[18px]" aria-hidden />
                Delivery code
              </b>
              <p className="my-2 font-display text-[2.6rem] font-bold leading-none tracking-[0.3em]">{order.delivery_code}</p>
              <p className="text-[0.88rem] text-muted-foreground">Give this code to the rider only after you have received this order.</p>
            </section>
          )}

          <section className={`${box} space-y-2`}>
            <h2 className="text-[1.1rem] font-bold">Order #{ref}</h2>
            {order.items && order.items.length > 0 ? (
              <ul className="space-y-0.5 text-[0.92rem] text-muted-foreground">
                {order.items.map((item) => (
                  <li key={item.id}>
                    {item.product_name} × {item.quantity}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Order details loading…</p>
            )}
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <span className="font-bold">Total</span>
              <b>
                {((order.total_kobo + order.delivery_fee_kobo) / 100).toLocaleString('en-NG', { style: 'currency', currency: 'NGN' })}
              </b>
            </div>
            <Link href={ROUTES.order(id)} className="inline-flex min-h-11 items-center font-bold text-info hover:underline hover:underline-offset-4">
              View order details
            </Link>
          </section>
        </aside>
      </div>
    </div>
  )
}
