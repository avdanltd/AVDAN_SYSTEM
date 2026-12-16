'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { ChevronRight } from 'lucide-react'

import { FilterTabs, InlineError, PageBody, PageHeader, RecordTable, formatNaira, type RecordColumn } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { useInboundOrders } from '../hooks/use-inbound-orders'
import { useOrderCount } from '../hooks/use-order-count'
import { DISPATCHED_STATUSES, itemCount, shortId } from '../lib/hub-status'
import type { HubOrder } from '../types'
import { HubGate } from './hub-gate'
import { HubStatusPill } from './hub-status-pill'
import { OrderAction } from './order-action'
import { waitingSince } from './parcel-queue'
import { RefreshButton } from './refresh-button'

type Tab = 'inbound' | 'qa' | 'dispatched' | 'all'

// "Inbound" is what waits to be received: ARRIVED_AT_HUB is the state the API accepts a receive
// from. AT_HUB is passed through within that same request.
const TABS: Record<Tab, { label: string; status: string | undefined; emptyTitle: string; empty: string }> = {
  inbound: { label: 'Inbound', status: 'ARRIVED_AT_HUB', emptyTitle: 'No inbound parcels', empty: 'Arrived parcels show here when they are ready to receive.' },
  qa: { label: 'QA In Progress', status: 'QA_IN_PROGRESS', emptyTitle: 'No inspections in progress', empty: 'Received parcels show here when quality inspection is due.' },
  dispatched: { label: 'Dispatched', status: DISPATCHED_STATUSES, emptyTitle: 'No dispatched orders', empty: 'Orders that have left the hub appear here.' },
  all: { label: 'All active', status: undefined, emptyTitle: 'No active orders', empty: 'There are no active orders assigned to this hub.' },
}
const ORDER: Tab[] = ['inbound', 'qa', 'dispatched', 'all']

function isTab(value: string | null): value is Tab {
  return ORDER.some((t) => t === value)
}

const columns: RecordColumn<HubOrder>[] = [
  { key: 'id', header: 'Order', primary: true, cell: (o) => <span className="font-bold">#{shortId(o.id)}</span> },
  { key: 'vendor', header: 'Vendor', cell: (o) => o.vendor_name ?? '—' },
  { key: 'status', header: 'Status', cell: (o) => <HubStatusPill status={o.status} /> },
  { key: 'items', header: 'Items', cell: (o) => itemCount(o) },
  { key: 'total', header: 'Total', cell: (o) => <span className="font-bold">{formatNaira(o.total_kobo)}</span> },
  { key: 'since', header: 'Waiting', cell: (o) => <span className="text-muted-foreground">{waitingSince(o)}</span> },
  {
    key: 'actions',
    header: 'Actions',
    actions: true,
    align: 'right',
    cell: (o) => (
      <>
        <OrderAction order={o} className="whitespace-nowrap" />
        <Link
          href={ROUTES.order(o.id)}
          aria-label={`View order ${shortId(o.id)}`}
          className="grid h-11 w-11 place-items-center rounded-[11px] border border-border text-muted-foreground hover:bg-secondary"
        >
          <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </>
    ),
  },
]

function OrdersTable({ tab }: { tab: Tab }) {
  const router = useRouter()
  const [page, setPage] = useState(1)
  const config = TABS[tab]
  const params: Record<string, string> = {}
  if (config.status) params.status = config.status
  if (page > 1) params.page = String(page)
  // Work queues show the longest-waiting first; the history of what left shows the latest first.
  if (tab === 'dispatched') params.sort = 'desc'

  const { data, isLoading, error, refetch, isPlaceholderData } = useInboundOrders(params)
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1
  if (data && !isPlaceholderData && page > pages) setPage(pages)

  return (
    <>
      {error && data && <InlineError message="Could not refresh. Showing the last list loaded." onRetry={() => void refetch()} />}
      <p className="text-xs text-muted-foreground">{tab === 'dispatched' ? 'Newest order first' : 'Oldest order first'}</p>
      <RecordTable
        label={`${config.label} orders`}
        columns={columns}
        rows={data?.items ?? []}
        rowKey={(o) => o.id}
        onRowClick={(o) => router.push(ROUTES.order(o.id))}
        loading={isLoading}
        error={Boolean(error) && !data}
        onRetry={() => void refetch()}
        empty={{ title: config.emptyTitle, message: config.empty, art: 'orders' }}
        pagination={
          data && data.total > 0
            ? { page, pages, total: data.total, pageSize: data.page_size, noun: 'orders', onPageChange: setPage }
            : undefined
        }
      />
    </>
  )
}

function Orders() {
  const router = useRouter()
  const requested = useSearchParams().get('tab')
  const tab: Tab = isTab(requested) ? requested : 'inbound'

  const counts: Record<Tab, number | undefined> = {
    inbound: useOrderCount(TABS.inbound.status).total,
    qa: useOrderCount(TABS.qa.status).total,
    dispatched: useOrderCount(TABS.dispatched.status).total,
    all: useOrderCount(TABS.all.status).total,
  }

  return (
    <>
      <FilterTabs
        label="Order view"
        value={tab}
        onChange={(next) => router.replace(`${ROUTES.orders}?tab=${next}`, { scroll: false })}
        options={ORDER.map((t) => ({ value: t, label: TABS[t].label, count: counts[t] }))}
        className="max-sm:w-full max-sm:[&>button]:min-w-0 max-sm:[&>button]:flex-auto max-sm:[&>button]:shrink max-sm:[&>button]:flex-col max-sm:[&>button]:justify-center max-sm:[&>button]:gap-0.5 max-sm:[&>button]:whitespace-normal max-sm:[&>button]:px-1.5 max-sm:[&>button]:py-1 max-sm:[&>button]:text-xs max-sm:[&>button]:leading-tight"
      />
      <OrdersTable key={tab} tab={tab} />
    </>
  )
}

export function OrdersPage() {
  return (
    <PageBody>
      <PageHeader title="Orders" description="Receive arrivals, inspect parcels and review dispatched orders." actions={<RefreshButton />} />
      <HubGate>
        <Orders />
      </HubGate>
    </PageBody>
  )
}
