'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useQueryClient } from '@tanstack/react-query'
import { Bike, ChevronRight, Plus, RefreshCw } from 'lucide-react'

import {
  Button,
  FilterTabs,
  InlineError,
  OrderStatusPill,
  PageHeader,
  Pagination,
  Panel,
  RecordStatusPill,
  Skeleton,
  StatCard,
  StateView,
} from '@avdan/ui'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { ReadOnlyNotice } from '@/components/common/read-only-notice'
import { formatKobo, formatRelativeTime } from '@/lib/format'
import { ROUTES } from '@/config/routes'
import { useCan } from '@/modules/auth/hooks/use-session'
import { useOnlineRiders } from '@/modules/analytics/hooks/use-drilldowns'
import { mapsLink } from '@/modules/analytics/components/format-distance'
import {
  useAllRiders,
  useAtHubOrders,
  useAvailableRiders,
  useDeliveredOrders,
  useInTransitOrders,
  useOutForDeliveryOrders,
  usePickedUpOrders,
  useReadyOrders,
} from '../hooks/use-dispatch'
import type { DispatchOrder } from '../types'
import { AssignRiderDialog } from './assign-rider-dialog'

type Stage = 'ready' | 'picked' | 'transit' | 'at-hub' | 'out-for-delivery' | 'delivered'

function OrderCard({ order, onAssign }: { order: DispatchOrder; onAssign?: () => void }) {
  const itemCount = order.items.reduce((sum, i) => sum + i.quantity, 0)
  const cells = [
    { label: 'Pickup', value: order.vendor_name ?? '—' },
    { label: 'Drop-off', value: [order.delivery_address?.city, order.hub_name && `via ${order.hub_name}`].filter(Boolean).join(' · ') || '—' },
    { label: 'Items', value: `${itemCount} item${itemCount === 1 ? '' : 's'}` },
    { label: 'Order value', value: formatKobo(order.total_kobo + order.delivery_fee_kobo) },
  ]

  return (
    <article className="min-w-0 rounded-xl border border-border p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-xs font-bold">#{order.id.slice(0, 8).toUpperCase()}</p>
        <OrderStatusPill status={order.status} />
      </div>
      <dl className="tnum mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        {cells.map((c) => (
          <div key={c.label} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{c.label}</dt>
            <dd className="font-bold [overflow-wrap:anywhere]">{c.value}</dd>
          </div>
        ))}
        <div className="col-span-2 min-w-0">
          <dt className="text-xs text-muted-foreground">Rider</dt>
          <dd className="font-bold">
            {order.rider_id ? (
              <>
                {order.rider_name ?? 'Rider assigned'}
                {order.rider_phone && (
                  <a href={`tel:${order.rider_phone}`} className="ml-2 inline-flex min-h-6 items-center font-normal text-info hover:underline max-lg:min-h-11">
                    {order.rider_phone}
                  </a>
                )}
              </>
            ) : (
              'Unassigned'
            )}
          </dd>
        </div>
      </dl>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <span className="text-xs text-muted-foreground">Updated {formatRelativeTime(order.updated_at)}</span>
        <span className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="min-h-11">
            <Link href={ROUTES.order(order.id)}>View order</Link>
          </Button>
          {onAssign && (
            <Button className="min-h-11" onClick={onAssign}>
              <Plus className="mr-1.5 h-4 w-4" aria-hidden /> Assign rider
            </Button>
          )}
        </span>
      </div>
    </article>
  )
}

function AllRiders() {
  const { data: riders, isLoading, isError, refetch } = useAllRiders()
  const { data: online } = useOnlineRiders()
  const jobs = new Map(online?.map((r) => [r.id, r.active_assignments]))
  const sorted = [...(riders ?? [])].sort((a, b) => Number(b.online) - Number(a.online))

  return (
    <Panel className="min-w-0">
      <h2 className="text-base font-bold">All riders</h2>
      <p className="text-xs text-muted-foreground">Availability, assignments and last shared location</p>
      {isLoading ? (
        <div className="mt-3 space-y-2">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      ) : isError && !riders ? (
        <InlineError className="mt-3" message="Couldn't load riders." onRetry={() => void refetch()} />
      ) : !sorted.length ? (
        <p className="py-6 text-center text-sm text-muted-foreground">No riders yet. Create a rider account from Users.</p>
      ) : (
        <ul className="mt-2">
          {sorted.map((rider) => {
            const active = jobs.get(rider.id) ?? 0
            const map = mapsLink(rider.lat, rider.lng)
            return (
              <li key={rider.id} className="border-t border-border py-2 first:border-t-0">
                <Link href={ROUTES.rider(rider.id)} className="flex min-h-11 items-center gap-2 hover:text-info">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">{rider.name ?? `Rider ${rider.id.slice(0, 8)}`}</span>
                    <span className="block text-xs text-muted-foreground">
                      <span className="capitalize">{rider.vehicle_type}</span>
                      {rider.vehicle_type && active ? ' · ' : ''}
                      {active ? `${active} active` : ''}
                    </span>
                  </span>
                  <RecordStatusPill status={!rider.online ? 'offline' : active ? 'on_delivery' : 'available'} />
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
                {map ? (
                  <a href={map} target="_blank" rel="noreferrer" className="tnum inline-flex min-h-6 items-center text-xs text-info hover:underline max-lg:min-h-11">
                    {Number(rider.lat).toFixed(4)}, {Number(rider.lng).toFixed(4)}
                  </a>
                ) : (
                  <p className="text-xs text-muted-foreground">No GPS</p>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}

export function DispatchPage() {
  const queryClient = useQueryClient()
  const isAdmin = useCan('dispatch:edit')
  const [stage, setStage] = useState<Stage>('ready')
  const [assignId, setAssignId] = useState<string | null>(null)
  const [pages, setPages] = useState<Record<Stage, number>>({
    ready: 1,
    picked: 1,
    transit: 1,
    'at-hub': 1,
    'out-for-delivery': 1,
    delivered: 1,
  })

  const queues = {
    ready: { label: 'Ready for pickup', query: useReadyOrders(pages.ready) },
    picked: { label: 'Picked up', query: usePickedUpOrders(pages.picked) },
    transit: { label: 'To hub', query: useInTransitOrders(pages.transit) },
    'at-hub': { label: 'At hub / QA', query: useAtHubOrders(pages['at-hub']) },
    'out-for-delivery': { label: 'Out for delivery', query: useOutForDeliveryOrders(pages['out-for-delivery']) },
    delivered: { label: 'Delivered', query: useDeliveredOrders(pages.delivered) },
  }
  const available = useAvailableRiders()

  const { label, query } = queues[stage]
  const orders = query.data?.items ?? []
  const total = query.data?.total ?? 0
  const totalPages = Math.ceil(total / (query.data?.page_size ?? 20))
  const assigning = queues.ready.query.data?.items.find((o) => o.id === assignId && !o.rider_id)

  function refresh() {
    for (const key of [
      'dispatch-ready',
      'dispatch-picked-up',
      'dispatch-in-transit',
      'dispatch-at-hub',
      'dispatch-out-for-delivery',
      'dispatch-delivered',
      'dispatch-riders',
      'dispatch-all-riders',
      'admin-online-riders',
    ]) {
      void queryClient.invalidateQueries({ queryKey: [key] })
    }
  }

  return (
    <PageWrapper>
      <PageHeader
        title="Dispatch"
        description="Coordinate rider assignments and monitor hub-to-customer fulfilment."
        actions={
          <>
            <Button variant="outline" className="min-h-11" onClick={refresh}>
              <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden /> Refresh
            </Button>
            <Button asChild variant="outline" className="min-h-11">
              <Link href={ROUTES.onlineRiders}>
                <Bike className="mr-1.5 h-4 w-4" aria-hidden /> Live riders
              </Link>
            </Button>
          </>
        }
      />
      <ReadOnlyNotice permission="dispatch:edit" />

      <div className="grid gap-3.5 sm:grid-cols-3">
        <StatCard label="Ready for pickup" value={queues.ready.query.data?.total ?? '—'} loading={queues.ready.query.isLoading} />
        <StatCard
          label="Online riders"
          value={available.data?.length ?? '—'}
          hint={available.isError && !available.data ? "Couldn't load riders" : 'Available for assignment'}
          loading={available.isLoading}
          href={ROUTES.onlineRiders}
          linkAs={Link}
        />
        <StatCard label="At hub / QA" value={queues['at-hub'].query.data?.total ?? '—'} hint="Across active hubs" loading={queues['at-hub'].query.isLoading} />
      </div>

      <FilterTabs
        label="Dispatch stage"
        value={stage}
        onChange={setStage}
        options={(Object.keys(queues) as Stage[]).map((key) => ({
          value: key,
          label: queues[key].label,
          count: queues[key].query.data?.total,
        }))}
      />

      <div className="grid items-start gap-3.5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Panel className="min-w-0">
          <h2 className="text-base font-bold">Order queue</h2>
          <p className="text-xs text-muted-foreground">
            {query.data ? `${total} order${total === 1 ? '' : 's'} · ${label}` : label}
          </p>
          <div className="mt-3 space-y-3" aria-busy={query.isLoading}>
            {query.isLoading ? (
              Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-44 w-full rounded-xl" />)
            ) : query.isError && !query.data ? (
              <InlineError message="Couldn't load this queue." onRetry={() => void query.refetch()} />
            ) : orders.length === 0 ? (
              <StateView title="Queue is clear" message="Orders appear here when they reach this stage." className="border-0" />
            ) : (
              <>
                {query.isError && <InlineError message="Couldn't refresh this queue. Showing the last loaded orders." onRetry={() => void query.refetch()} />}
                {orders.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    onAssign={
                      isAdmin && order.status === 'READY_FOR_PICKUP' && !order.rider_id
                        ? () => setAssignId(order.id)
                        : undefined
                    }
                  />
                ))}
              </>
            )}
          </div>
          {totalPages > 1 && (
            <Pagination
              variant="bar"
              page={pages[stage]}
              totalPages={totalPages}
              total={total}
              onPageChange={(page) => setPages((p) => ({ ...p, [stage]: page }))}
            />
          )}
        </Panel>
        <AllRiders />
      </div>

      {isAdmin && assigning && (
        <AssignRiderDialog
          orderId={assigning.id}
          totalKobo={assigning.total_kobo + assigning.delivery_fee_kobo}
          vendorName={assigning.vendor_name}
          onOpenChange={(open) => !open && setAssignId(null)}
        />
      )}
    </PageWrapper>
  )
}
