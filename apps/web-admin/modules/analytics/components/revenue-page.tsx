'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'

import { Badge, DataTable, Input, StatsCard, type Column } from '@avdan/ui'
import { formatDate, formatKobo } from '@/lib/format'
import { ROUTES } from '@/config/routes'
import { useRevenueBreakdown } from '../hooks/use-drilldowns'
import type { RevenueRow } from '../types'

const COLUMNS: Column<RevenueRow>[] = [
  { key: 'id', header: 'Order', cell: (r) => <span className="font-mono text-xs">{r.order_id.slice(0, 12)}…</span> },
  { key: 'vendor', header: 'Vendor', cell: (r) => <span className="text-sm">{r.vendor_name ?? '—'}</span> },
  {
    key: 'state',
    header: 'Status',
    cell: (r) => (
      <Badge variant={r.state === 'released' ? 'default' : 'secondary'}>
        {r.state === 'released' ? 'Released' : 'Awaiting release'}
      </Badge>
    ),
  },
  { key: 'at', header: 'When', cell: (r) => <span className="text-xs text-muted-foreground">{formatDate(r.at)}</span> },
  { key: 'total', header: 'Order value', cell: (r) => <span className="tabular-nums">{formatKobo(r.order_total_kobo)}</span> },
  { key: 'markup', header: 'Markup', cell: (r) => <span className="tabular-nums">{formatKobo(r.markup_kobo)}</span> },
  { key: 'commission', header: 'Commission', cell: (r) => <span className="tabular-nums">{formatKobo(r.commission_kobo)}</span> },
  { key: 'delivery', header: 'Delivery cut', cell: (r) => <span className="tabular-nums">{formatKobo(r.delivery_cut_kobo)}</span> },
  { key: 'revenue', header: 'Revenue', cell: (r) => <span className="font-medium tabular-nums">{formatKobo(r.revenue_kobo)}</span> },
]

export function RevenuePage() {
  const router = useRouter()
  const [date, setDate] = useState('')
  const { data, isLoading, isError, refetch } = useRevenueBreakdown(date)

  return (
    <div className="flex flex-col gap-4 p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href={ROUTES.home} className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Dashboard
          </Link>
          <h1 className="font-display text-2xl font-semibold text-foreground">Revenue</h1>
          <p className="text-sm text-muted-foreground">
            What AVDAN earns on each order once the payment is released: the markup on products,
            commission on older orders, and its share of the delivery fee.
          </p>
        </div>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Day
          <Input type="date" value={date || data?.date || ''} onChange={(e) => setDate(e.target.value)} className="w-44" />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <StatsCard title="Released this day" value={data ? formatKobo(data.released_kobo) : '—'} subtitle={`${data?.released_count ?? 0} orders`} loading={isLoading} />
        <StatsCard title="Waiting for release" value={data ? formatKobo(data.pending_kobo) : '—'} subtitle={`${data?.pending_count ?? 0} orders held now`} loading={isLoading} />
      </div>

      <div className="rounded-lg border border-border bg-background shadow-card">
        <DataTable
          columns={COLUMNS}
          data={data?.rows ?? []}
          keyExtractor={(r) => `${r.order_id}-${r.state}`}
          loading={isLoading}
          error={isError}
          errorMessage="Couldn't load revenue."
          onRetry={() => refetch()}
          emptyMessage="No revenue released on this day."
          onRowClick={(r) => router.push(ROUTES.order(r.order_id))}
        />
      </div>
    </div>
  )
}
