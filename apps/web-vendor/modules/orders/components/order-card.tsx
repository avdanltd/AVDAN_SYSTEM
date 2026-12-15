'use client'

import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ROUTES } from '@/config/routes'
import { formatPrice, formatRelativeTime } from '@/lib/format'
import type { VendorOrder } from '../types'
import { firstName, shortId } from '../lib/status'
import { OrderActions } from './order-actions'
import { OrderLine } from './order-line'
import { StatusPill } from './status-pill'

const SHOWN = 3

/** A queue card: order number (links to the detail page), first name, items with size and colour,
 * the vendor's own total and the action the status allows. Never a code or contact detail. */
export function OrderCard({ order, returnTo }: { order: VendorOrder; returnTo?: string }) {
  const items = order.items ?? []
  const href = returnTo ? `${ROUTES.order(order.id)}?from=${encodeURIComponent(returnTo)}` : ROUTES.order(order.id)
  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <Link
          href={href}
          className="inline-flex min-h-11 items-center gap-1 rounded-md font-mono text-sm font-bold text-foreground hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-[3px]"
        >
          #{shortId(order.id)}
          <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
        <StatusPill status={order.status} />
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-base font-semibold text-foreground">{firstName(order.customer_name)}</h3>
        <time dateTime={order.created_at} className="text-xs text-muted-foreground">
          {formatRelativeTime(order.created_at)}
        </time>
      </div>

      <div className="space-y-3 border-t border-border pt-3">
        {items.length === 0 ? (
          <p className="rounded-lg bg-warning-muted px-3 py-2 text-sm text-warning">Item details unavailable.</p>
        ) : (
          items.slice(0, SHOWN).map((item) => <OrderLine key={item.id} item={item} />)
        )}
        {items.length > SHOWN && (
          <Link href={href} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline">
            View {items.length - SHOWN} more {items.length - SHOWN === 1 ? 'item' : 'items'}
          </Link>
        )}
      </div>

      {order.customer_note && (
        <p className="rounded-lg bg-secondary px-3 py-2 text-sm text-foreground">&ldquo;{order.customer_note}&rdquo;</p>
      )}

      <div className="mt-auto flex items-center justify-between border-t border-border pt-3">
        <span className="text-sm text-muted-foreground">Your total</span>
        <span className="text-lg font-bold tabular-nums text-foreground">{formatPrice(order.total_kobo)}</span>
      </div>

      <OrderActions id={order.id} status={order.status} />
    </article>
  )
}
