'use client'

import { useState } from 'react'
import { Clock, RefreshCw, Send, Wallet } from 'lucide-react'
import { payoutStamp, type PayoutRequest } from '@avdan/types'

import {
  Button,
  FilterBar,
  FilterSelect,
  FilterTabs,
  PageHeader,
  RecordTable,
  StatCard,
  StatusPill,
  formatDateTime,
  formatNaira,
  type RecordColumn,
} from '@avdan/ui'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { usePayouts } from '../hooks/use-payouts'
import { PayoutDetailDialog } from './payout-detail-dialog'
import { STATUS_LABEL, STATUS_TONE, payoutRef } from './status'

type Tab = 'REQUESTED' | 'PROCESSING' | 'PAID' | 'REJECTED' | 'FAILED' | 'ALL'
type Owner = 'ALL' | 'vendor' | 'rider'

export function PayoutsPage() {
  const [tab, setTab] = useState<Tab>('REQUESTED')
  const [ownerType, setOwnerType] = useState<Owner>('ALL')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<string | null>(null)

  const params: Record<string, string> = { page: String(page), page_size: '20' }
  if (tab !== 'ALL') params.status = tab
  if (ownerType !== 'ALL') params.owner_type = ownerType
  const query = usePayouts(params)
  const sending = usePayouts({ page: '1', page_size: '1', status: 'PROCESSING' })
  const items = query.data?.items ?? []

  const columns: RecordColumn<PayoutRequest>[] = [
    {
      key: 'owner',
      header: 'Requester',
      cell: (r) => (
        <div>
          <p className="font-bold">{r.owner_name ?? '—'}</p>
          <p className="text-xs capitalize text-muted-foreground">
            {r.owner_type} · {payoutRef(r.id)}
          </p>
        </div>
      ),
    },
    { key: 'requested', header: 'Requested', align: 'right', cell: (r) => <b>{formatNaira(r.requested_kobo)}</b> },
    { key: 'approved', header: 'Approved', align: 'right', cell: (r) => formatNaira(r.approved_kobo) },
    {
      key: 'status',
      header: 'Status',
      cell: (r) => {
        const stamp = payoutStamp(r)
        return (
          <div className="space-y-1">
            <StatusPill tone={STATUS_TONE[r.status]} dot>
              {STATUS_LABEL[r.status] ?? r.status}
            </StatusPill>
            {stamp && (
              <p className="text-xs text-muted-foreground">
                {stamp.label} {formatDateTime(stamp.at)}
              </p>
            )}
          </div>
        )
      },
    },
    { key: 'created', header: 'Requested on', cell: (r) => formatDateTime(r.created_at) },
    {
      key: 'view',
      header: 'Actions',
      actions: true,
      cell: (r) => (
        <Button variant="outline" size="sm" className="min-h-11" onClick={() => setSelected(r.id)}>
          View request
        </Button>
      ),
    },
  ]

  return (
    <PageWrapper>
      <PageHeader
        title="Payouts"
        description="Withdrawal requests from vendors and riders. Nothing is paid until you approve an amount."
        actions={
          <Button variant="outline" className="min-h-11 gap-2" disabled={query.isFetching} onClick={() => void query.refetch()}>
            <RefreshCw className="h-4 w-4" aria-hidden />
            {query.isFetching ? 'Refreshing…' : 'Refresh'}
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Needs review" value={query.data?.pending_count ?? '—'} hint="Awaiting your approval" loading={query.isLoading} icon={<Clock className="h-5 w-5" aria-hidden />} />
        <StatCard label="Requested amount" value={formatNaira(query.data?.pending_kobo)} hint="Current review queue" loading={query.isLoading} icon={<Wallet className="h-5 w-5" aria-hidden />} />
        <StatCard label="Sending to bank" value={sending.data?.total ?? '—'} hint="Waiting for bank confirmation" loading={sending.isLoading} icon={<Send className="h-5 w-5" aria-hidden />} />
      </div>

      <FilterBar>
        <FilterTabs<Tab>
          label="Payout status"
          value={tab}
          onChange={(v) => {
            setTab(v)
            setPage(1)
          }}
          options={[
            { value: 'REQUESTED', label: 'Needs review', count: query.data?.pending_count },
            { value: 'PROCESSING', label: 'Sending', count: sending.data?.total },
            { value: 'PAID', label: 'Paid' },
            { value: 'REJECTED', label: 'Rejected' },
            { value: 'FAILED', label: 'Failed' },
            { value: 'ALL', label: 'All' },
          ]}
        />
        <FilterSelect<Owner>
          label="Owner type"
          value={ownerType}
          onChange={(v) => {
            setOwnerType(v)
            setPage(1)
          }}
          options={[
            { value: 'ALL', label: 'Everyone' },
            { value: 'vendor', label: 'Vendors' },
            { value: 'rider', label: 'Riders' },
          ]}
        />
      </FilterBar>

      <RecordTable
        label="Payout requests"
        columns={columns}
        rows={items}
        rowKey={(r) => r.id}
        onRowClick={(r) => setSelected(r.id)}
        loading={query.isLoading}
        error={query.isError && !query.data}
        onRetry={() => void query.refetch()}
        empty={{ title: 'No payout requests here', message: 'Requests from vendors and riders appear here.' }}
        pagination={{
          page,
          pages: query.data ? Math.max(1, Math.ceil(query.data.total / (query.data.page_size || 20))) : 1,
          total: query.data?.total,
          pageSize: 20,
          noun: 'requests',
          onPageChange: setPage,
        }}
      />

      <PayoutDetailDialog key={selected ?? 'closed'} id={selected} onClose={() => setSelected(null)} />
    </PageWrapper>
  )
}
