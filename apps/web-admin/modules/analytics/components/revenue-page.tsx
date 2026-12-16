'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Download } from 'lucide-react'

import { Button, FilterTabs, Input, PageHeader, RecordStatusPill, RecordTable, StatCard, StateView, lagosDateKey, type RecordColumn } from '@avdan/ui'

import { ReadOnlyNotice } from '@/components/common/read-only-notice'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { ROUTES } from '@/config/routes'
import { formatDate, formatKobo } from '@/lib/format'
import { downloadCsv, naira } from '@/modules/finance/lib/csv'
import { useRevenueBreakdown } from '../hooks/use-drilldowns'
import type { RevenueRow } from '../types'
import { BackLink } from './back-link'
import { REVENUE_NOTE } from './revenue-note'
import { StatGrid } from './stat-grid'

const money = (pick: (r: RevenueRow) => number) => (r: RevenueRow) => formatKobo(pick(r))

const COLUMNS: RecordColumn<RevenueRow>[] = [
  { key: 'id', header: 'Order', cell: (r) => <span className="font-mono text-xs font-bold text-info">#{r.order_id.slice(0, 8)}</span> },
  { key: 'vendor', header: 'Vendor', cell: (r) => r.vendor_name ?? '—' },
  {
    key: 'state',
    header: 'Status',
    cell: (r) => (
      <RecordStatusPill status={r.state === 'released' ? 'released' : 'pending'} label={r.state === 'released' ? 'Released' : 'Awaiting release'} />
    ),
  },
  { key: 'at', header: 'When', cell: (r) => <span className="text-xs text-muted-foreground">{formatDate(r.at)}</span> },
  { key: 'total', header: 'Order value', align: 'right', cell: money((r) => r.order_total_kobo) },
  { key: 'markup', header: 'Markup', align: 'right', cell: money((r) => r.markup_kobo) },
  { key: 'commission', header: 'Commission', align: 'right', cell: money((r) => r.commission_kobo) },
  { key: 'delivery', header: 'Delivery cut', align: 'right', cell: money((r) => r.delivery_cut_kobo) },
  { key: 'revenue', header: 'AVDAN revenue', align: 'right', cell: (r) => <span className="font-bold">{formatKobo(r.revenue_kobo)}</span> },
]

export function RevenuePage() {
  const router = useRouter()
  const [date, setDate] = useState('')
  const [tab, setTab] = useState<RevenueRow['state']>('released')
  const { data, isLoading, refetch } = useRevenueBreakdown(date)
  const failed = !isLoading && !data
  const rows = data?.rows.filter((r) => r.state === tab) ?? []

  function handleExport() {
    if (!data) return
    downloadCsv(
      `avdan-revenue-${data.date}.csv`,
      ['Order', 'Vendor', 'Status', 'When', 'Order value (NGN)', 'Markup (NGN)', 'Commission (NGN)', 'Delivery cut (NGN)', 'AVDAN revenue (NGN)'],
      data.rows.map((r) => [
        r.order_id, r.vendor_name, r.state === 'released' ? 'released' : 'awaiting release', r.at,
        naira(r.order_total_kobo), naira(r.markup_kobo), naira(r.commission_kobo), naira(r.delivery_cut_kobo), naira(r.revenue_kobo),
      ]),
    )
  }

  return (
    <PageWrapper>
      <BackLink href={ROUTES.home} label="Dashboard" />
      <PageHeader
        title="Revenue"
        description="What AVDAN earns on each order once the payment is released: the markup on products, commission on older orders, and its share of the delivery fee."
        actions={
          <>
            <label className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
              Day
              <Input type="date" value={date || data?.date || ''} max={lagosDateKey()} onChange={(e) => setDate(e.target.value)} className="h-11 w-44" />
            </label>
            <Button variant="outline" className="min-h-11" onClick={handleExport} disabled={!data}>
              <Download className="mr-2 h-4 w-4" aria-hidden />
              Export CSV
            </Button>
          </>
        }
      />
      <ReadOnlyNotice />

      {failed ? (
        <StateView
          art="error"
          title="Couldn't load revenue"
          message="Nothing is shown until the figures are available."
          action={{ label: 'Retry', onClick: () => void refetch() }}
        />
      ) : (
        <>
          <StatGrid cols={3}>
            <StatCard tone="blue" label="Revenue released" value={data ? formatKobo(data.released_revenue_kobo) : '—'} hint="Released on this day" loading={isLoading} />
            <StatCard label="Waiting for release" value={data ? formatKobo(data.pending_kobo) : '—'} hint={data ? `${data.pending_count} orders held now` : undefined} loading={isLoading} />
            <StatCard label="Orders released" value={data?.released_count ?? '—'} loading={isLoading} />
          </StatGrid>
          <p className="text-xs text-muted-foreground">
            {REVENUE_NOTE}
            {data && data.released_kobo !== data.released_revenue_kobo &&
              ` The released rows below add up to ${formatKobo(data.released_kobo)}; the headline counts by the time of release.`}
          </p>
          <FilterTabs
            label="Release state"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'released', label: 'Released', count: data?.released_count },
              { value: 'pending', label: 'Awaiting release', count: data?.pending_count },
            ]}
          />
          <RecordTable
            label="Revenue by order"
            columns={COLUMNS}
            rows={rows}
            rowKey={(r) => `${r.order_id}-${r.state}`}
            loading={isLoading}
            empty={{ title: tab === 'released' ? 'No revenue released on this day' : 'Nothing is awaiting release' }}
            onRowClick={(r) => router.push(ROUTES.order(r.order_id))}
          />
        </>
      )}
    </PageWrapper>
  )
}
