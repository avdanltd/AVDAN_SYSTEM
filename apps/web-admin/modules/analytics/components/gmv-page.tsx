'use client'

import { useState } from 'react'
import { Download } from 'lucide-react'

import { Button, DateRangeBar, OrderStatusPill, PageHeader, RecordTable, StatCard, StateView, formatDay, lagosDateKey, type RecordColumn } from '@avdan/ui'
import { presetRange, type RangePreset } from '@avdan/types'

import { PageWrapper } from '@/components/layout/page-wrapper'
import { ROUTES } from '@/config/routes'
import { formatKobo } from '@/lib/format'
import { downloadCsv } from '@/modules/finance/lib/csv'
import { useGmvBreakdown } from '../hooks/use-drilldowns'
import type { GmvBreakdown } from '../types'
import { BackLink } from './back-link'
import { bucketLabel } from './bucket-label'
import { ChartPanel, nairaTick } from './chart-panel'
import { StatGrid } from './stat-grid'

type Day = GmvBreakdown['by_day'][number]
type Vendor = GmvBreakdown['by_vendor'][number]
type Status = GmvBreakdown['by_status'][number]

const gmvCell = (r: { gmv_kobo: number }) => <span className="font-bold">{formatKobo(r.gmv_kobo)}</span>

const DAY_COLUMNS: RecordColumn<Day>[] = [
  { key: 'day', header: 'Day', cell: (r) => formatDay(r.day) },
  { key: 'orders', header: 'Orders', align: 'right', cell: (r) => r.orders },
  { key: 'gmv', header: 'GMV', align: 'right', cell: gmvCell },
]
const VENDOR_COLUMNS: RecordColumn<Vendor>[] = [
  { key: 'vendor', header: 'Vendor', cell: (r) => <span className="font-bold">{r.vendor_name ?? '—'}</span> },
  { key: 'orders', header: 'Orders', align: 'right', cell: (r) => r.orders },
  { key: 'gmv', header: 'GMV', align: 'right', cell: gmvCell },
]
const STATUS_COLUMNS: RecordColumn<Status>[] = [
  { key: 'status', header: 'Order status', cell: (r) => <OrderStatusPill status={r.status} /> },
  { key: 'orders', header: 'Orders', align: 'right', cell: (r) => r.orders },
  { key: 'gmv', header: 'GMV', align: 'right', cell: gmvCell },
]

function Section<T>({ title, columns, rows, loading, rowKey }: {
  title: string
  columns: RecordColumn<T>[]
  rows: T[]
  loading: boolean
  rowKey: (row: T) => string
}) {
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <h2 className="text-base font-bold">{title}</h2>
      <RecordTable
        label={`GMV ${title.toLowerCase()}`}
        columns={columns}
        rows={rows}
        rowKey={rowKey}
        loading={loading}
        empty={{ title: 'No orders in this period' }}
      />
    </section>
  )
}

export function GmvPage() {
  const [preset, setPreset] = useState<RangePreset>('all')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const range = preset === 'custom' ? { from: customFrom, to: customTo } : presetRange(preset)
  const params: Record<string, string> = {}
  if (range.from) params.date_from = range.from
  if (range.to) params.date_to = range.to
  const { data, isLoading, refetch } = useGmvBreakdown(params)
  const failed = !isLoading && !data

  function handleExport() {
    if (!data) return
    downloadCsv(`avdan-gmv-${lagosDateKey()}.csv`, ['Total GMV (kobo)', String(data.gmv_kobo)], [
      ['Delivery fees (kobo)', data.delivery_kobo],
      ['Orders', data.orders],
      [],
      ['Day', 'Orders', 'GMV (kobo)'],
      ...data.by_day.map((d) => [d.day, d.orders, d.gmv_kobo]),
      [],
      ['Vendor', 'Orders', 'GMV (kobo)'],
      ...data.by_vendor.map((v) => [v.vendor_name ?? '', v.orders, v.gmv_kobo]),
    ])
  }

  return (
    <PageWrapper>
      <BackLink href={ROUTES.home} label="Dashboard" />
      <PageHeader
        title="Total GMV"
        description="The value of products on every order that was paid for. Unpaid, cancelled and rejected orders are left out."
        actions={
          <Button variant="outline" className="min-h-11" onClick={handleExport} disabled={!data}>
            <Download className="mr-2 h-4 w-4" aria-hidden />
            Export CSV
          </Button>
        }
      />

      <DateRangeBar
        variant="soft"
        preset={preset}
        customFrom={customFrom}
        customTo={customTo}
        onPreset={setPreset}
        onCustomFrom={setCustomFrom}
        onCustomTo={setCustomTo}
      />

      {failed ? (
        <StateView
          art="error"
          title="Couldn't load GMV"
          message="Check your connection and try again."
          action={{ label: 'Retry', onClick: () => void refetch() }}
        />
      ) : (
        <>
          <StatGrid cols={4}>
            <StatCard tone="blue" label="GMV" value={data ? formatKobo(data.gmv_kobo) : '—'} loading={isLoading} />
            <StatCard label="Paid orders" value={data?.orders ?? '—'} loading={isLoading} />
            <StatCard label="Average order" value={data ? formatKobo(data.average_order_kobo) : '—'} loading={isLoading} />
            <StatCard label="Delivery fees" value={data ? formatKobo(data.delivery_kobo) : '—'} hint="Not part of GMV" loading={isLoading} />
          </StatGrid>

          <ChartPanel
            title="GMV by day"
            description="Paid orders in the selected period"
            points={data ? [...data.by_day].reverse().map((d) => ({ label: bucketLabel(d.day), value: d.gmv_kobo })) : undefined}
            type="bar"
            seriesName="GMV"
            format={formatKobo}
            tick={nairaTick}
            loading={isLoading}
            failed={false}
            onRetry={() => void refetch()}
          />

          <Section title="By day" columns={DAY_COLUMNS} rows={data?.by_day ?? []} loading={isLoading} rowKey={(r) => r.day} />
          <div className="grid items-start gap-3 min-[1200px]:grid-cols-2">
            <Section title="By vendor" columns={VENDOR_COLUMNS} rows={data?.by_vendor ?? []} loading={isLoading} rowKey={(r) => r.vendor_id} />
            <Section title="By order status" columns={STATUS_COLUMNS} rows={data?.by_status ?? []} loading={isLoading} rowKey={(r) => r.status} />
          </div>
        </>
      )}
    </PageWrapper>
  )
}
