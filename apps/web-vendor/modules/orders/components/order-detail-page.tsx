'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ArrowLeft, Check, Clock, PackageSearch } from 'lucide-react'
import { EmptyState, Skeleton } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { formatDateTime, formatPrice } from '@/lib/format'
import { useOrder } from '../hooks/use-order'
import { canAcceptReject, canMarkReady, firstName, shortId, statusInfo } from '../lib/status'
import type { OrderEvent, VendorOrderDetail } from '../types'
import { OrderActions } from './order-actions'
import { OrderLine } from './order-line'
import { StatusPill } from './status-pill'

/** Only ever an in-app path: the list the vendor came from. */
function backTarget(from: string | null): string {
  return from && from.startsWith('/') && !from.startsWith('//') ? from : ROUTES.orders
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-5">
      <h2 className="mb-4 font-display text-base font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  )
}

/** The real event sequence, newest first, with the service's own timestamps. When the service
 * has no events, only the current status and its last update are shown. Nothing is invented. */
function Timeline({ order }: { order: VendorOrderDetail }) {
  const events: Pick<OrderEvent, 'id' | 'to_state' | 'created_at'>[] = order.events?.length
    ? [...order.events].sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
    : [{ id: 'current', to_state: order.status, created_at: order.updated_at }]
  return (
    <ol className="space-y-0">
      {events.map((e, i) => (
        <li key={e.id} className="relative flex gap-3 pb-5 last:pb-0">
          {i < events.length - 1 && <span aria-hidden className="absolute left-[13px] top-7 h-[calc(100%-1.75rem)] w-px bg-border" />}
          <span
            aria-hidden
            className={`z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${i === 0 ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'}`}
          >
            {i === 0 ? <Clock className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">
              {statusInfo(e.to_state).label}
              {i === 0 && <span className="sr-only"> (current)</span>}
            </p>
            <time dateTime={e.created_at} className="text-xs text-muted-foreground">
              {formatDateTime(e.created_at)}
            </time>
          </div>
        </li>
      ))}
    </ol>
  )
}

export function OrderDetailPage({ id }: { id: string }) {
  const params = useSearchParams()
  const back = backTarget(params.get('from'))
  const { data: order, isLoading, isError, error, refetch } = useOrder(id)

  const backLink = (
    <Link
      href={back}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-[3px]"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden />
      Orders
    </Link>
  )

  if (isLoading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading order">
        {backLink}
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      </div>
    )
  }

  if (isError || !order) {
    const status = (error as { status?: number } | null)?.status
    const unavailable = status === 403 || status === 404
    return (
      <div className="space-y-4">
        {backLink}
        <EmptyState
          icon={<PackageSearch className="h-6 w-6" />}
          title={unavailable ? 'This order is unavailable' : "Couldn't load this order"}
          description={
            unavailable ? 'It may not exist, or it does not belong to your store.' : 'Check your connection and try again.'
          }
          action={unavailable ? undefined : { label: 'Retry', onClick: () => void refetch() }}
          className="py-16"
        />
      </div>
    )
  }

  const items = order.items ?? []
  const info = statusInfo(order.status)
  const hasActions = canAcceptReject(order.status) || canMarkReady(order.status)

  return (
    <div className={hasActions ? 'space-y-5 pb-24 md:pb-0' : 'space-y-5'}>
      <div>
        {backLink}
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[clamp(1.5rem,2.4vw,2rem)] font-bold leading-tight tracking-[-0.02em] text-foreground">Order #{shortId(order.id)}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              <time dateTime={order.created_at}>{formatDateTime(order.created_at)}</time> · {firstName(order.customer_name)}
            </p>
          </div>
          <StatusPill status={order.status} />
        </div>
        <p className="mt-2 text-sm text-muted-foreground">{info.note}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="space-y-4">
          <Section title="Order items">
            {items.length === 0 ? (
              <p className="rounded-lg bg-warning-muted px-3 py-2 text-sm text-warning">Item details are unavailable.</p>
            ) : (
              <div className="divide-y divide-border [&>*]:py-3 first:[&>*]:pt-0">
                {items.map((item) => (
                  <OrderLine key={item.id} item={item} />
                ))}
              </div>
            )}
            <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
              <span className="font-semibold text-foreground">Your total</span>
              <span className="text-xl font-bold tabular-nums text-foreground">{formatPrice(order.total_kobo)}</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Based on your prices. Customer delivery fees are excluded.</p>
          </Section>

          <Section title="Customer note">
            <p className="text-sm text-foreground">{order.customer_note || 'No note added.'}</p>
          </Section>

          {hasActions && <OrderActions id={order.id} status={order.status} sticky />}
        </div>

        <Section title="Order timeline">
          <Timeline order={order} />
        </Section>
      </div>

    </div>
  )
}
