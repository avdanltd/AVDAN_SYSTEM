'use client'

import { Button, OrderStatusPill, RecordTable, ResponsiveDialog, type RecordColumn } from '@avdan/ui'
import { Download } from 'lucide-react'
import Link from 'next/link'

import { ROUTES } from '@/config/routes'
import { formatDate, formatKobo } from '@/lib/format'
import { usePendingRelease } from '../hooks/use-finance'
import { downloadCsv, naira } from '../lib/csv'
import type { Period } from '../services/finance.service'
import type { PendingOrder } from '../types'

const COLUMNS: RecordColumn<PendingOrder>[] = [
  {
    key: 'order',
    header: 'Order',
    cell: (r) => (
      <Link href={ROUTES.order(r.order_id)} className="inline-flex min-h-11 items-center font-mono text-xs font-bold text-info hover:underline">
        #{r.order_id.slice(0, 8)}
      </Link>
    ),
  },
  { key: 'paid', header: 'Paid', cell: (r) => <span className="text-xs">{r.paid_at ? formatDate(r.paid_at) : '—'}</span> },
  { key: 'customer', header: 'Customer', cell: (r) => r.customer_name ?? '—' },
  { key: 'vendor', header: 'Vendor', cell: (r) => r.vendor_name ?? '—' },
  { key: 'status', header: 'Stage', cell: (r) => <OrderStatusPill status={r.status} /> },
  { key: 'amount', header: 'Customer paid', align: 'right', cell: (r) => formatKobo(r.customer_paid_kobo) },
  { key: 'avdan', header: 'AVDAN will earn', align: 'right', cell: (r) => <span className="font-bold text-success">{formatKobo(r.avdan_kobo)}</span> },
]

export function PendingReleaseDialog({
  open,
  onOpenChange,
  period,
  label,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  period: Period
  label: string
}) {
  const { data, isLoading, isError, refetch } = usePendingRelease(period, open)

  function exportCsv() {
    if (!data) return
    downloadCsv(
      'paid-not-yet-released.csv',
      ['Order', 'Paid at', 'Customer', 'Vendor', 'Stage', 'Customer paid (NGN)', 'Vendor (NGN)', 'Rider (NGN)', 'AVDAN (NGN)'],
      data.orders.map((o) => [
        o.order_id, o.paid_at, o.customer_name, o.vendor_name, o.status,
        naira(o.customer_paid_kobo), naira(o.vendor_kobo), naira(o.rider_kobo), naira(o.avdan_kobo),
      ]),
    )
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      className="max-w-5xl"
      title="Paid but not yet released"
      description={`Money customers have paid (${label}) that is still held until delivery completes. It becomes earnings when released.`}
    >
      <div className="flex flex-col gap-3">
        {data && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
            <span><b className="tnum">{formatKobo(data.totals.customer_paid_kobo)}</b> in {data.totals.orders} orders</span>
            <span className="text-muted-foreground">
              vendors {formatKobo(data.totals.vendors_kobo)} · riders {formatKobo(data.totals.riders_kobo)} · AVDAN {formatKobo(data.totals.avdan_total_kobo)}
            </span>
            <Button variant="outline" className="ml-auto min-h-11 gap-1.5" onClick={exportCsv} disabled={data.orders.length === 0}>
              <Download className="h-4 w-4" aria-hidden /> Export CSV
            </Button>
          </div>
        )}
        <RecordTable
          label="Orders paid but not yet released"
          columns={COLUMNS}
          rows={data?.orders ?? []}
          rowKey={(r) => r.order_id}
          loading={isLoading}
          error={isError && "Couldn't load these orders."}
          onRetry={() => void refetch()}
          empty={{ title: 'Nothing is waiting for release in this period' }}
        />
      </div>
    </ResponsiveDialog>
  )
}
