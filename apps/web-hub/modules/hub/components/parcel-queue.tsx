'use client'

import { useState } from 'react'
import Link from 'next/link'

import { Button, InlineError, Pagination, Panel, Skeleton, StateView, cn, formatAgo, formatNaira } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { useInboundOrders } from '../hooks/use-inbound-orders'
import { itemCount, itemCountLabel, shortId } from '../lib/hub-status'
import type { HubOrder } from '../types'
import { HubStatusPill } from './hub-status-pill'
import { OrderAction } from './order-action'

/** "Arrived 5m ago" when the arrival is recorded, otherwise when the order was made. */
export function waitingSince(order: HubOrder): string {
  return order.arrived_at ? `Arrived ${formatAgo(order.arrived_at)}` : `Created ${formatAgo(order.created_at)}`
}

function ParcelRow({ order }: { order: HubOrder }) {
  return (
    <li
      className={cn(
        'space-y-2.5 border-b border-border px-5 py-4 last:border-b-0 max-sm:px-4',
        order.status === 'ARRIVED_AT_HUB' && 'border-l-[3px] border-l-[#ffb52e] bg-warning-muted',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13px] font-bold">#{shortId(order.id)}</span>
        <HubStatusPill status={order.status} />
      </div>
      <div>
        <p className="font-bold [overflow-wrap:anywhere]">{order.vendor_name ?? 'Vendor unavailable'}</p>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            {itemCountLabel(itemCount(order))} · {waitingSince(order)}
          </span>
          <span className="tnum text-sm font-bold text-foreground">{formatNaira(order.total_kobo)}</span>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <OrderAction order={order} />
        <Button asChild variant="outline" className="min-h-11 font-bold">
          <Link href={ROUTES.order(order.id)}>View order</Link>
        </Button>
      </div>
    </li>
  )
}

/** A titled, paged list of parcels in one status group, longest-standing order first. */
export function ParcelQueue({
  id,
  title,
  description,
  statuses,
  emptyMessage,
  hideWhenEmpty = false,
}: {
  id?: string
  title: string
  description: string
  statuses: string
  emptyMessage: string
  hideWhenEmpty?: boolean
}) {
  const [page, setPage] = useState(1)
  const params: Record<string, string> = { status: statuses }
  if (page > 1) params.page = String(page)

  const { data, isLoading, error, refetch, isPlaceholderData } = useInboundOrders(params)
  const orders = data?.items ?? []
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1
  // Receiving the last order on a page leaves it empty: step back.
  if (data && !isPlaceholderData && page > pages) setPage(pages)

  if (hideWhenEmpty && data && data.total === 0) return null

  return (
    <Panel pad={false} className="min-w-0 overflow-hidden">
      <div id={id} className="flex scroll-mt-32 items-center justify-between gap-3 border-b border-border px-5 py-4 max-sm:px-4">
        <div className="min-w-0">
          <h2 className="text-lg font-bold">{title}</h2>
          <p className="text-[13px] text-muted-foreground">{description}</p>
        </div>
        {data && (
          <span className="tnum rounded-full bg-info-muted px-2.5 py-1 text-xs font-bold text-info" aria-label={`${data.total} orders`}>
            {data.total}
          </span>
        )}
      </div>

      {error && <InlineError className="m-4" message={data ? 'Could not refresh. Showing the last list loaded.' : 'Could not load this queue.'} onRetry={() => void refetch()} />}

      {isLoading ? (
        <div className="space-y-3 p-4" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : data && orders.length === 0 ? (
        <StateView art="empty" title="Nothing waiting" message={emptyMessage} className="border-0" />
      ) : (
        <ul>
          {orders.map((order) => (
            <ParcelRow key={order.id} order={order} />
          ))}
        </ul>
      )}

      {data && pages > 1 && (
        <Pagination variant="bar" page={page} totalPages={pages} total={data.total} pageSize={data.page_size} noun="orders" onPageChange={setPage} />
      )}
    </Panel>
  )
}
