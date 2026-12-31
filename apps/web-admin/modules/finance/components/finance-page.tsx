'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Clock, Download } from 'lucide-react'
import { Button, FilterBar, FilterTabs, InlineError, PageHeader, RecordTable, SearchInput, StatCard, type RecordColumn } from '@avdan/ui'

import { ReadOnlyNotice } from '@/components/common/read-only-notice'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { ROUTES } from '@/config/routes'
import { formatKobo } from '@/lib/format'
import { REVENUE_NOTE } from '@/modules/analytics/components/revenue-note'
import { StatGrid } from '@/modules/analytics/components/stat-grid'
import { useFinancePeople, useFinanceSummary } from '../hooks/use-finance'
import { downloadCsv, naira } from '../lib/csv'
import { periodLabel, toPeriod, todayLagos, type PresetKey } from '../lib/period'
import type { FinanceKind, PersonRow } from '../types'
import { PendingReleaseDialog } from './pending-release-dialog'
import { PeriodPicker } from './period-picker'

const KIND_LABEL: Record<FinanceKind, string> = { vendor: 'Vendors', rider: 'Riders', customer: 'Customers' }
const KINDS: FinanceKind[] = ['vendor', 'rider', 'customer']

export function FinancePage() {
  const router = useRouter()
  const [preset, setPreset] = useState<PresetKey>('7d')
  const [anchor, setAnchor] = useState(() => Date.now())
  const [from, setFrom] = useState(() => todayLagos())
  const [to, setTo] = useState(() => todayLagos())
  const [kind, setKind] = useState<FinanceKind>('vendor')
  const [query, setQuery] = useState('')
  const [pendingOpen, setPendingOpen] = useState(false)

  const period = useMemo(() => toPeriod(preset, from, to, anchor), [preset, from, to, anchor])
  const label = periodLabel(preset, from, to)

  const summary = useFinanceSummary(period)
  const people = useFinancePeople(kind, period, query.trim())
  // The hooks keep the previous period's figures while loading; never show them for invalid dates.
  const s = period ? summary.data : undefined
  const rows = period ? people.data : undefined

  const isCustomer = kind === 'customer'
  const columns: RecordColumn<PersonRow>[] = [
    {
      key: 'name',
      header: 'Name',
      cell: (r) => (
        <div>
          <p className="font-bold">{r.name}</p>
          {r.email && <p className="text-xs text-muted-foreground">{r.email}</p>}
        </div>
      ),
    },
    { key: 'orders', header: 'Orders', align: 'right', cell: (r) => r.orders },
    {
      key: 'main',
      header: isCustomer ? 'Spent' : 'Earned',
      align: 'right',
      cell: (r) => <span className="font-bold">{formatKobo((isCustomer ? r.spent_kobo : r.earned_kobo) ?? 0)}</span>,
    },
    {
      key: 'pending',
      header: isCustomer ? 'Of which not yet released' : 'Paid, not yet released',
      align: 'right',
      cell: (r) => <span className="text-muted-foreground">{formatKobo(r.pending_kobo)}</span>,
    },
    ...(isCustomer
      ? []
      : [
          { key: 'paid', header: 'Paid out', align: 'right' as const, cell: (r: PersonRow) => formatKobo(r.paid_out_kobo ?? 0) },
          { key: 'owed', header: 'Owed now', align: 'right' as const, cell: (r: PersonRow) => formatKobo(r.balance_kobo ?? 0) },
        ]),
  ]

  function exportPeople() {
    if (!rows) return
    downloadCsv(
      `${kind}s-${label.replaceAll(' ', '-').toLowerCase()}.csv`,
      isCustomer
        ? ['Name', 'Email', 'Orders', 'Spent (NGN)', 'Not yet released (NGN)']
        : ['Name', 'Email', 'Orders', 'Earned (NGN)', 'Paid, not yet released (NGN)', 'Paid out (NGN)', 'Owed now (NGN)'],
      rows.map((r) =>
        isCustomer
          ? [r.name, r.email, r.orders, naira(r.spent_kobo), naira(r.pending_kobo)]
          : [r.name, r.email, r.orders, naira(r.earned_kobo), naira(r.pending_kobo), naira(r.paid_out_kobo), naira(r.balance_kobo)],
      ),
    )
  }

  return (
    <PageWrapper>
      <PageHeader
        title="Financial Tracker"
        description={`Earnings count once an order's payment is released. ${label}.`}
        actions={
          <Button variant="outline" className="h-auto min-h-11 gap-1.5 whitespace-normal" onClick={() => setPendingOpen(true)} disabled={!period}>
            <Clock className="h-4 w-4 shrink-0" aria-hidden />
            Paid but not yet released
            {s && <span className="tnum font-bold">{formatKobo(s.pending.customer_paid_kobo)}</span>}
          </Button>
        }
      />
      <ReadOnlyNotice permission="finance:edit" />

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
          if (preset === 'custom' && period) {
            void summary.refetch()
            void people.refetch()
          }
        }}
      />

      {!period && <InlineError message="Choose a From date that is on or before the To date." />}

      {period && summary.isError && (
        <InlineError message="Couldn't load the totals." onRetry={() => void summary.refetch()} />
      )}
      {period && (summary.isLoading || s) && (
        <div className={summary.isPlaceholderData ? 'flex flex-col gap-3 opacity-60' : 'flex flex-col gap-3'} aria-busy={summary.isFetching}>
          <StatGrid cols={4}>
            <StatCard
              tone="blue"
              label="AVDAN earned"
              loading={summary.isLoading}
              value={s ? formatKobo(s.released.avdan_total_kobo) : '—'}
              hint={s ? `${formatKobo(s.released.avdan_product_kobo)} markup + ${formatKobo(s.released.avdan_delivery_kobo)} delivery` : undefined}
            />
            <StatCard label="Vendors earned" loading={summary.isLoading} value={s ? formatKobo(s.released.vendors_kobo) : '—'} hint={s ? `${s.released.orders} released orders` : undefined} />
            <StatCard label="Riders earned" loading={summary.isLoading} value={s ? formatKobo(s.released.riders_kobo) : '—'} />
            <StatCard label="Customers paid" hint="On released orders" loading={summary.isLoading} value={s ? formatKobo(s.released.customer_paid_kobo) : '—'} />
          </StatGrid>
          <StatGrid cols={3}>
            <StatCard label="Paid out to vendors" loading={summary.isLoading} value={s ? formatKobo(s.payouts.vendors_paid_out_kobo) : '—'} />
            <StatCard label="Paid out to riders" loading={summary.isLoading} value={s ? formatKobo(s.payouts.riders_paid_out_kobo) : '—'} />
            <StatCard label="Withdrawals awaiting payout" loading={summary.isLoading} value={s ? formatKobo(s.payouts.awaiting_payout_kobo) : '—'} hint="Requested, not yet paid (right now)" />
          </StatGrid>
          <p className="text-xs text-muted-foreground">{REVENUE_NOTE}</p>
        </div>
      )}

      <FilterTabs label="People" value={kind} onChange={setKind} options={KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }))} />
      <FilterBar>
        <SearchInput value={query} onChange={setQuery} placeholder={`Search ${KIND_LABEL[kind].toLowerCase()}`} />
        <Button variant="outline" className="min-h-11 gap-1.5 sm:ml-auto" onClick={exportPeople} disabled={!rows?.length}>
          <Download className="h-4 w-4" aria-hidden /> Export CSV
        </Button>
      </FilterBar>

      {period && (
        <RecordTable
          label={`${KIND_LABEL[kind]} financial summary`}
          columns={columns}
          rows={rows ?? []}
          rowKey={(r) => r.user_id}
          loading={people.isLoading}
          error={people.isError && "Couldn't load this list."}
          onRetry={() => void people.refetch()}
          onRowClick={(r) => router.push(`${ROUTES.finance}/${kind}/${r.user_id}?preset=${preset}${preset === 'custom' ? `&from=${from}&to=${to}` : ''}`)}
          empty={{ title: `No ${KIND_LABEL[kind].toLowerCase()} activity in this period` }}
          filtered={query.trim() !== ''}
          onClearFilters={() => setQuery('')}
        />
      )}
      <p className="text-xs text-muted-foreground">Select a row to see the orders behind the numbers.</p>

      {period && <PendingReleaseDialog open={pendingOpen} onOpenChange={setPendingOpen} period={period} label={label} />}
    </PageWrapper>
  )
}
