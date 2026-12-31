'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'

import {
  Button,
  FilterBar,
  FilterTabs,
  InlineError,
  OrderStatusPill,
  PageHeader,
  RecordTable,
  SearchInput,
  StatCard,
  StatusPill,
  type RecordColumn,
} from '@avdan/ui'

import { ReadOnlyNotice } from '@/components/common/read-only-notice'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { ROUTES } from '@/config/routes'
import { formatDate, formatKobo } from '@/lib/format'
import { StatGrid } from '@/modules/analytics/components/stat-grid'
import { useHeldOrders, usePendingReleaseOrders } from '../hooks/use-escrow-orders'
import type { EscrowOrder } from '../types'

type Tab = 'pending' | 'held'

const PAGE_SIZE = 20

function AgeCell({ createdAt }: { createdAt: string }) {
  const hours = (Date.now() - new Date(createdAt).getTime()) / 3_600_000
  const label = hours < 1 ? '<1h' : hours < 24 ? `${Math.floor(hours)}h` : `${Math.floor(hours / 24)}d`
  return <StatusPill tone={hours < 24 ? 'green' : hours < 48 ? 'amber' : 'red'}>{label}</StatusPill>
}

const COLUMNS: RecordColumn<EscrowOrder>[] = [
  { key: 'order', header: 'Order', cell: (r) => <span className="font-mono text-xs font-bold text-info">#{r.id.slice(0, 8)}</span> },
  { key: 'customer', header: 'Customer', cell: (r) => r.customer_name ?? '—' },
  { key: 'vendor', header: 'Vendor', cell: (r) => r.vendor_name ?? '—' },
  { key: 'amount', header: 'Held amount', align: 'right', cell: (r) => <span className="font-bold">{formatKobo(r.total_kobo + r.delivery_fee_kobo)}</span> },
  { key: 'status', header: 'Status', cell: (r) => <OrderStatusPill status={r.status} /> },
  { key: 'created', header: 'Created', cell: (r) => <span className="text-xs text-muted-foreground">{formatDate(r.created_at)}</span> },
  { key: 'age', header: 'Age', cell: (r) => <AgeCell createdAt={r.created_at} /> },
]

export function EscrowPage() {
  const router = useRouter()
  const [tab, setTab] = useState<Tab>('pending')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const term = search.trim()

  // The API totals every matching order, not just the page it returns. These two are unsearched,
  // so the cards always describe everything.
  const first = { page: '1', page_size: String(PAGE_SIZE) }
  const pendingAll = usePendingReleaseOrders(first)
  const heldAll = useHeldOrders(first)

  const listParams = { page: String(page), page_size: String(PAGE_SIZE), ...(term ? { search: term } : {}) }
  const pendingList = usePendingReleaseOrders(listParams)
  const heldList = useHeldOrders(listParams)
  const list = tab === 'pending' ? pendingList : heldList

  const totalsFailed = (pendingAll.isError && !pendingAll.data) || (heldAll.isError && !heldAll.data)

  function refresh() {
    void pendingAll.refetch()
    void heldAll.refetch()
    void list.refetch()
  }

  const value = (kobo: number | null | undefined) => (kobo != null ? formatKobo(kobo) : '—')

  return (
    <PageWrapper>
      <PageHeader
        title="Escrow"
        description="Held payments are released into vendor wallets automatically; paying out to banks is approved under Payouts."
        actions={
          <Button variant="outline" className="min-h-11" onClick={refresh}>
            <RefreshCw className="mr-2 h-4 w-4" aria-hidden />
            Refresh
          </Button>
        }
      />
      <ReadOnlyNotice permission="escrow:edit" />

      {totalsFailed && (
        <InlineError message="Some totals couldn't be loaded and are not shown." onRetry={refresh} />
      )}

      <StatGrid cols={3}>
        <StatCard tone="blue" label="Pending release" loading={pendingAll.isLoading} value={value(pendingAll.data?.total_value_kobo)} hint="Awaiting automatic release" />
        <StatCard label="Delivered, held" loading={heldAll.isLoading} value={value(heldAll.data?.total_value_kobo)} hint="Within the holding period" />
        <StatCard
          label="Pending release orders"
          loading={pendingAll.isLoading}
          value={pendingAll.data?.total ?? '—'}
          hint={heldAll.data ? `Plus ${heldAll.data.total} delivered and held` : undefined}
        />
      </StatGrid>

      <FilterTabs
        label="Escrow queue"
        value={tab}
        onChange={(next) => {
          setTab(next)
          setPage(1)
        }}
        options={[
          { value: 'pending', label: 'Pending release', count: pendingAll.data?.total },
          { value: 'held', label: 'Held (delivered)', count: heldAll.data?.total },
        ]}
      />
      <FilterBar>
        <SearchInput
          value={search}
          onChange={(next) => {
            setSearch(next)
            setPage(1)
          }}
          placeholder="Search by order ID"
        />
      </FilterBar>

      <RecordTable
        label={tab === 'pending' ? 'Orders pending release' : 'Delivered orders held'}
        columns={COLUMNS}
        rows={list.data?.items ?? []}
        rowKey={(r) => r.id}
        loading={list.isLoading}
        error={list.isError && !list.data && "Couldn't load orders."}
        onRetry={() => void list.refetch()}
        empty={{ title: tab === 'pending' ? 'Nothing is pending release' : 'No delivered orders are being held' }}
        filtered={term !== ''}
        onClearFilters={() => setSearch('')}
        onRowClick={(r) => router.push(ROUTES.order(r.id))}
        pagination={
          list.data
            ? { page, pages: Math.ceil(list.data.total / PAGE_SIZE), total: list.data.total, pageSize: PAGE_SIZE, noun: 'orders', onPageChange: setPage }
            : undefined
        }
      />
    </PageWrapper>
  )
}
