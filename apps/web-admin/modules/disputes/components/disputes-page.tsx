'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'

import {
  Button,
  FilterTabs,
  PageHeader,
  RecordStatusPill,
  RecordTable,
  formatDateTime,
  formatNaira,
  type RecordColumn,
} from '@avdan/ui'
import { ReadOnlyNotice } from '@/components/common/read-only-notice'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { ROUTES } from '@/config/routes'
import { useAdminDisputes } from '../hooks/use-admin-disputes'
import { useDisputeOrders } from '../hooks/use-dispute-orders'
import type { AdminDispute } from '../types'
import { raisedBy, shortRef, words } from './labels'

type Tab = 'open' | 'resolved'

export function DisputesPage() {
  const router = useRouter()
  const [tab, setTab] = useState<Tab>('open')
  const [page, setPage] = useState(1)

  // "open" includes disputes under review.
  const query = useAdminDisputes({ page: String(page), page_size: '20', status: tab })
  const openCount = useAdminDisputes({ page: '1', page_size: '1', status: 'open' }).data?.total
  const resolvedCount = useAdminDisputes({ page: '1', page_size: '1', status: 'resolved' }).data?.total
  const disputes = query.data?.items ?? []
  const orders = useDisputeOrders(disputes.map((d) => d.order_id))

  const columns: RecordColumn<AdminDispute>[] = [
    { key: 'case', header: 'Case', cell: (d) => <b>{shortRef(d.id)}</b> },
    {
      key: 'order',
      header: 'Order',
      cell: (d) => (
        <Link href={ROUTES.order(d.order_id)} className="inline-flex min-h-11 items-center font-bold text-info hover:underline">
          {shortRef(d.order_id)}
        </Link>
      ),
    },
    { key: 'raised_by', header: 'Raised by', cell: (d) => raisedBy(d, orders.get(d.order_id)) },
    { key: 'reason', header: 'Reason', cell: (d) => words(d.reason) },
    { key: 'status', header: 'Status', cell: (d) => <RecordStatusPill status={d.status} /> },
    {
      key: 'amount',
      header: 'Customer paid',
      align: 'right',
      cell: (d) => {
        const order = orders.get(d.order_id)
        return order ? formatNaira(order.total_kobo + order.delivery_fee_kobo) : '—'
      },
    },
    { key: 'opened', header: 'Opened', cell: (d) => formatDateTime(d.created_at) },
    {
      key: 'view',
      header: 'Actions',
      actions: true,
      cell: (d) => (
        <Button asChild variant="outline" size="sm" className="min-h-11">
          <Link href={ROUTES.dispute(d.id)}>View case</Link>
        </Button>
      ),
    },
  ]

  return (
    <PageWrapper>
      <PageHeader
        title="Disputes"
        description="Review claims and the evidence submitted, then resolve eligible cases."
        actions={
          <Button variant="outline" className="min-h-11 gap-2" disabled={query.isFetching} onClick={() => void query.refetch()}>
            <RefreshCw className="h-4 w-4" aria-hidden />
            {query.isFetching ? 'Refreshing…' : 'Refresh'}
          </Button>
        }
      />
      <ReadOnlyNotice permission="disputes:resolve">You can read cases, but only an administrator can release or refund money.</ReadOnlyNotice>
      <FilterTabs<Tab>
        label="Dispute status"
        value={tab}
        onChange={(next) => {
          setTab(next)
          setPage(1)
        }}
        options={[
          { value: 'open', label: 'Open', count: openCount },
          { value: 'resolved', label: 'Resolved', count: resolvedCount },
        ]}
      />
      <RecordTable
        label={tab === 'open' ? 'Open disputes' : 'Resolved disputes'}
        columns={columns}
        rows={disputes}
        rowKey={(d) => d.id}
        onRowClick={(d) => router.push(ROUTES.dispute(d.id))}
        loading={query.isLoading}
        error={query.isError && !query.data}
        onRetry={() => void query.refetch()}
        empty={{
          title: tab === 'open' ? 'No open disputes' : 'No resolved disputes',
          message: tab === 'open' ? 'Claims from customers and vendors appear here.' : undefined,
        }}
        pagination={{
          page,
          pages: query.data ? Math.max(1, Math.ceil(query.data.total / (query.data.page_size || 20))) : 1,
          total: query.data?.total,
          pageSize: 20,
          noun: 'disputes',
          onPageChange: setPage,
        }}
      />
    </PageWrapper>
  )
}
