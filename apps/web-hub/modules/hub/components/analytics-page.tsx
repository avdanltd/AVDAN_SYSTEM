'use client'

import { useState } from 'react'
import { BarChart2, Check, Package, X } from 'lucide-react'

import { FilterTabs, InlineError, PageBody, PageHeader, Panel, Skeleton, StatCard, StateView, StatusPill, type PillTone } from '@avdan/ui'
import { useHubStats } from '../hooks/use-hub-stats'
import { HubGate } from './hub-gate'
import { RefreshButton } from './refresh-button'

const PERIODS = [
  { value: '1', label: 'Today' },
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
]

const BANDS: { range: string; label: string; tone: PillTone }[] = [
  { range: '90–100%', label: 'Excellent', tone: 'green' },
  { range: '70–89%', label: 'Good', tone: 'amber' },
  { range: 'Below 70%', label: 'Needs improvement', tone: 'red' },
]

function dwell(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) return 'Not available'
  if (minutes < 60) return `${Math.round(minutes)} min`
  return `${Math.floor(minutes / 60)} h ${Math.round(minutes % 60)} min`
}

function Analytics() {
  const [period, setPeriod] = useState('7')
  const { data: stats, isLoading, error, refetch } = useHubStats(Number(period))

  const tabs = <FilterTabs label="Period" value={period} onChange={setPeriod} options={PERIODS} />

  if (!stats && !isLoading) {
    return (
      <>
        {tabs}
        <StateView art="error" title="Could not load analytics" message="Check your connection and try again." action={{ label: 'Try again', onClick: () => void refetch() }} />
      </>
    )
  }
  if (!stats) {
    return (
      <>
        {tabs}
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 w-full rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-48 w-full rounded-2xl" />
      </>
    )
  }

  // With no finished inspection there is no rate: neither 0% nor "needs improvement".
  const decided = stats.qa_pass_count + stats.qa_fail_count
  const rate = decided > 0 ? stats.qa_pass_rate_pct : null
  const band = rate === null ? null : BANDS[rate >= 90 ? 0 : rate >= 70 ? 1 : 2]
  const rateText = rate === null ? '—' : `${rate.toFixed(0)}%`

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {tabs}
        <p className="text-xs text-muted-foreground">
          {stats.hub_name} · whole days, Lagos time
        </p>
      </div>
      {error && <InlineError message="Could not refresh. Showing the last figures loaded." onRetry={() => void refetch()} />}

      <div className="grid grid-cols-2 gap-4 max-sm:gap-2.5 xl:grid-cols-4">
        <StatCard label="Orders processed" value={stats.orders_processed} hint="Distinct orders" icon={<Package className="h-5 w-5" />} />
        <StatCard label="QA passed" value={stats.qa_pass_count} hint="Completed inspections" icon={<Check className="h-5 w-5 text-success" />} />
        <StatCard label="QA failed" value={stats.qa_fail_count} hint="Completed inspections" icon={<X className="h-5 w-5 text-destructive" />} />
        <StatCard label="QA pass rate" value={rateText} hint={band?.label ?? 'No completed inspections'} icon={<BarChart2 className="h-5 w-5" />} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel className="space-y-4">
          <div>
            <h2 className="text-lg font-bold">Inspection outcomes</h2>
            <p className="text-[13px] text-muted-foreground">Passed against failed</p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="tnum text-5xl font-bold tracking-[-0.04em]">{rateText}</p>
            {band && <StatusPill tone={band.tone}>{band.label}</StatusPill>}
          </div>
          <div aria-hidden className="flex h-5 overflow-hidden rounded-lg bg-secondary">
            {rate !== null && (
              <>
                <span className="bg-[#16835f]" style={{ width: `${rate}%` }} />
                <span className="bg-[#c14452]" style={{ width: `${100 - rate}%` }} />
              </>
            )}
          </div>
          <div className="flex justify-between gap-3 text-sm">
            <span className="flex items-center gap-2">
              <i aria-hidden className="h-2 w-2 rounded-full bg-[#16835f]" />
              Passed <strong className="tnum">{stats.qa_pass_count}</strong>
            </span>
            <span className="flex items-center gap-2">
              <i aria-hidden className="h-2 w-2 rounded-full bg-[#c14452]" />
              Failed <strong className="tnum">{stats.qa_fail_count}</strong>
            </span>
          </div>
        </Panel>
        <Panel className="space-y-4">
          <div>
            <h2 className="text-lg font-bold">Quality benchmark</h2>
            <p className="text-[13px] text-muted-foreground">Pass rate bands</p>
          </div>
          <ul className="space-y-3">
            {BANDS.map((b) => (
              <li key={b.label} className="flex items-center justify-between gap-3 text-sm font-bold">
                <StatusPill tone={b.tone}>{b.label}</StatusPill>
                {b.range}
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel>
        <h2 className="text-lg font-bold">Summary</h2>
        <dl className="divide-y divide-border text-sm">
          {[
            ['Distinct orders processed', stats.orders_processed],
            ['Completed inspections', decided],
            ['Average time at the hub', dwell(stats.avg_dwell_minutes)],
          ].map(([term, value]) => (
            <div key={term} className="flex justify-between gap-4 py-3">
              <dt className="text-muted-foreground">{term}</dt>
              <dd className="tnum text-right font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      </Panel>
    </>
  )
}

export function AnalyticsPage() {
  return (
    <PageBody>
      <PageHeader title="Analytics" description="Review inspection outcomes for your assigned hub." actions={<RefreshButton />} />
      <HubGate>
        <Analytics />
      </HubGate>
    </PageBody>
  )
}
