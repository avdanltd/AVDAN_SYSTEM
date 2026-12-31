'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Download } from 'lucide-react'
import { Button, InlineError, OrderStatusPill, PageHeader, RecordStatusPill, RecordTable, StatCard, StateView, type RecordColumn } from '@avdan/ui'

import { ReadOnlyNotice } from '@/components/common/read-only-notice'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { ROUTES } from '@/config/routes'
import { ApiClientError } from '@/lib/api-client'
import { formatDate, formatKobo } from '@/lib/format'
import { BackLink } from '@/modules/analytics/components/back-link'
import { StatGrid } from '@/modules/analytics/components/stat-grid'
import { useFinancePerson } from '../hooks/use-finance'
import { downloadCsv, naira } from '../lib/csv'
import { periodLabel, toPeriod, todayLagos, type PresetKey } from '../lib/period'
import type { FinanceKind, PersonOrderLine } from '../types'
import { PeriodPicker } from './period-picker'

const PRESET_KEYS: PresetKey[] = ['24h', '7d', '30d', 'custom']

export function PersonFinancePage({ kind, userId }: { kind: FinanceKind; userId: string }) {
  const sp = useSearchParams()
  const initial = PRESET_KEYS.find((k) => k === sp.get('preset'))
  const [preset, setPreset] = useState<PresetKey>(initial ?? '30d')
  const [anchor, setAnchor] = useState(() => Date.now())
  const [from, setFrom] = useState(sp.get('from') ?? todayLagos())
  const [to, setTo] = useState(sp.get('to') ?? todayLagos())

  const period = useMemo(() => toPeriod(preset, from, to, anchor), [preset, from, to, anchor])
  const label = periodLabel(preset, from, to)
  const query = useFinancePerson(kind, userId, period)
  const { isLoading, isError, refetch } = query
  const data = period ? query.data : undefined
  // A bad or unknown id is rejected by the API; anything else can be retried.
  const notFound = query.error instanceof ApiClientError && (query.error.status === 404 || query.error.status === 422)

  const isCustomer = kind === 'customer'
  const columns: RecordColumn<PersonOrderLine>[] = [
    {
      key: 'order',
      header: 'Order',
      cell: (r) => (
        <Link href={ROUTES.order(r.order_id)} className="inline-flex min-h-11 items-center font-mono text-xs font-bold text-info hover:underline">
          #{r.order_id.slice(0, 8)}
        </Link>
      ),
    },
    { key: 'date', header: 'Date', cell: (r) => <span className="text-xs">{r.date ? formatDate(r.date) : '—'}</span> },
    { key: 'status', header: 'Order status', cell: (r) => <OrderStatusPill status={r.status} /> },
    {
      key: 'state',
      header: 'Money',
      cell: (r) =>
        r.state === 'released' ? (
          <RecordStatusPill status="released" label={isCustomer ? 'Paid, released' : 'Earned'} />
        ) : (
          <RecordStatusPill status="pending" label="Paid, not yet released" />
        ),
    },
    { key: 'paid', header: 'Customer paid', align: 'right', cell: (r) => formatKobo(r.customer_paid_kobo) },
    { key: 'amount', header: isCustomer ? 'Spent' : 'Earnings', align: 'right', cell: (r) => <span className="font-bold">{formatKobo(r.amount_kobo)}</span> },
  ]

  function exportCsv() {
    if (!data) return
    downloadCsv(
      `${data.name.replaceAll(' ', '-').toLowerCase()}-${label.replaceAll(' ', '-').toLowerCase()}.csv`,
      ['Order', 'Date', 'State', 'Amount (NGN)'],
      data.order_lines.map((l) => [l.order_id, l.date, l.state === 'released' ? 'released' : 'not yet released', naira(l.amount_kobo)]),
    )
  }

  return (
    <PageWrapper>
      <BackLink href={ROUTES.finance} label="Financial Tracker" />
      <PageHeader
        title={data?.name ?? 'Financial record'}
        description={`${kind[0]!.toUpperCase()}${kind.slice(1)}${data?.email ? ` · ${data.email}` : ''} · ${label}`}
        actions={
          <Button variant="outline" className="min-h-11 gap-1.5" onClick={exportCsv} disabled={!data || data.order_lines.length === 0}>
            <Download className="h-4 w-4" aria-hidden /> Export CSV
          </Button>
        }
      />
      <ReadOnlyNotice permission="finance:edit" />

      {!notFound && (
        <PeriodPicker
          preset={preset}
          from={from}
          to={to}
          onPreset={(p) => {
            setPreset(p)
            setAnchor(Date.now())
          }}
          onFrom={setFrom}
          onTo={setTo}
          onRefresh={() => {
            setAnchor(Date.now())
            if (preset === 'custom' && period) void refetch()
          }}
        />
      )}
      {!period && <InlineError message="Choose a From date that is on or before the To date." />}

      {!period ? null : notFound ? (
        <StateView
          art="search"
          title="Record not found"
          message={`There is no ${kind} with this ID.`}
          action={{ label: 'Back to Financial Tracker', href: ROUTES.finance }}
        />
      ) : isError && !data ? (
        <StateView
          art="error"
          title={`Couldn't load this ${kind}'s figures`}
          message="Nothing is shown until the data is available."
          action={{ label: 'Retry', onClick: () => void refetch() }}
        />
      ) : (
        <>
          {isError && <InlineError message="Could not refresh. Showing the last loaded figures." onRetry={() => void refetch()} />}
          <StatGrid cols={isCustomer ? 3 : 4}>
            <StatCard label={isCustomer ? 'Spent (released orders)' : 'Earned'} loading={isLoading} value={data ? formatKobo(data.released_kobo) : '—'} />
            <StatCard label="Paid, not yet released" loading={isLoading} value={data ? formatKobo(data.pending_kobo) : '—'} />
            {isCustomer ? (
              <StatCard label="Orders" loading={isLoading} value={data?.orders ?? '—'} />
            ) : (
              <>
                <StatCard label="Paid out" loading={isLoading} value={data ? formatKobo(data.paid_out_kobo) : '—'} />
                <StatCard label="Owed now" loading={isLoading} value={data ? formatKobo(data.balance_kobo) : '—'} hint="Wallet balance plus withdrawals in flight" />
              </>
            )}
          </StatGrid>
          {data && (
            <p className="text-sm text-muted-foreground">
              {data.orders} order{data.orders === 1 ? '' : 's'}
              {data.truncated ? ' (showing the latest 500)' : ''}
            </p>
          )}
          <RecordTable
            label="Order breakdown"
            columns={columns}
            rows={data?.order_lines ?? []}
            rowKey={(r) => `${r.order_id}-${r.state}`}
            loading={isLoading}
            empty={{ title: 'No orders in this period' }}
          />
        </>
      )}
    </PageWrapper>
  )
}
