'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Download } from 'lucide-react'

import { Button, Card, CardContent, CardHeader, CardTitle, DataTable, DateRangeBar, StatsCard, type Column, EmptyState } from '@avdan/ui'
import { presetRange, type RangePreset } from '@avdan/types'
import { formatKobo } from '@/lib/format'
import { ROUTES } from '@/config/routes'
import { useGmvBreakdown } from '../hooks/use-drilldowns'
import type { GmvBreakdown } from '../types'

type Day = GmvBreakdown['by_day'][number]
type Vendor = GmvBreakdown['by_vendor'][number]
type Status = GmvBreakdown['by_status'][number]

const DAY_COLUMNS: Column<Day>[] = [
  { key: 'day', header: 'Day', cell: (r) => <span className="text-sm">{r.day}</span> },
  { key: 'orders', header: 'Orders', cell: (r) => <span className="tabular-nums">{r.orders}</span> },
  { key: 'gmv', header: 'GMV', cell: (r) => <span className="font-medium tabular-nums">{formatKobo(r.gmv_kobo)}</span> },
]
const VENDOR_COLUMNS: Column<Vendor>[] = [
  { key: 'vendor', header: 'Vendor', cell: (r) => <span className="text-sm">{r.vendor_name ?? '—'}</span> },
  { key: 'orders', header: 'Orders', cell: (r) => <span className="tabular-nums">{r.orders}</span> },
  { key: 'gmv', header: 'GMV', cell: (r) => <span className="font-medium tabular-nums">{formatKobo(r.gmv_kobo)}</span> },
]
const STATUS_COLUMNS: Column<Status>[] = [
  { key: 'status', header: 'Order status', cell: (r) => <span className="text-sm capitalize">{r.status.replace(/_/g, ' ').toLowerCase()}</span> },
  { key: 'orders', header: 'Orders', cell: (r) => <span className="tabular-nums">{r.orders}</span> },
  { key: 'gmv', header: 'GMV', cell: (r) => <span className="font-medium tabular-nums">{formatKobo(r.gmv_kobo)}</span> },
]

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csv = rows.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function Section<T>({ title, columns, data, loading, keyOf }: { title: string; columns: Column<T>[]; data: T[]; loading: boolean; keyOf: (r: T) => string }) {
  return (
    <Card className="shadow-card">
      <CardHeader>
        <CardTitle className="font-display text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <DataTable columns={columns} data={data} keyExtractor={keyOf} loading={loading} emptyMessage="No orders in this period." />
      </CardContent>
    </Card>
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
  const { data, isLoading, isError, refetch } = useGmvBreakdown(params)

  function handleExport() {
    if (!data) return
    downloadCsv(`avdan-gmv-${new Date().toISOString().slice(0, 10)}.csv`, [
      ['Total GMV (kobo)', data.gmv_kobo],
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
    <div className="flex flex-col gap-4 p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href={ROUTES.home} className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Dashboard
          </Link>
          <h1 className="font-display text-2xl font-semibold text-foreground">Total GMV</h1>
          <p className="text-sm text-muted-foreground">
            The value of products on every order that was paid for. Unpaid, cancelled and rejected orders are left out.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleExport} disabled={!data}>
          <Download className="mr-2 h-4 w-4" />
          Export
        </Button>
      </div>

      <DateRangeBar
        preset={preset}
        customFrom={customFrom}
        customTo={customTo}
        onPreset={setPreset}
        onCustomFrom={setCustomFrom}
        onCustomTo={setCustomTo}
      />

      {isError && !data ? (
        <EmptyState
          title="Couldn't load GMV"
          description="Check your connection and try again."
          action={{ label: 'Retry', onClick: () => void refetch() }}
        />
      ) : (
      <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatsCard title="GMV" value={data ? formatKobo(data.gmv_kobo) : '—'} loading={isLoading} tone="accent" />
        <StatsCard title="Paid orders" value={data?.orders ?? '—'} loading={isLoading} />
        <StatsCard title="Average order" value={data ? formatKobo(data.average_order_kobo) : '—'} loading={isLoading} />
        <StatsCard title="Delivery fees" value={data ? formatKobo(data.delivery_kobo) : '—'} subtitle="not part of GMV" loading={isLoading} />
      </div>

      <Section title="By day" columns={DAY_COLUMNS} data={data?.by_day ?? []} loading={isLoading} keyOf={(r) => r.day} />
      <Section title="By vendor" columns={VENDOR_COLUMNS} data={data?.by_vendor ?? []} loading={isLoading} keyOf={(r) => r.vendor_id} />
      <Section title="By order status" columns={STATUS_COLUMNS} data={data?.by_status ?? []} loading={isLoading} keyOf={(r) => r.status} />
      </>
      )}
    </div>
  )
}
