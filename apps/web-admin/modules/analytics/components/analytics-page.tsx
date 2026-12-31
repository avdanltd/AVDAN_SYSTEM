'use client'

import Link from 'next/link'
import { useCan } from '@/modules/auth/hooks/use-session'
import { useState } from 'react'
import { Download, RefreshCw } from 'lucide-react'

import { Button, FilterTabs, InlineError, PageHeader, StatCard, lagosDateKey } from '@avdan/ui'

import { PageWrapper } from '@/components/layout/page-wrapper'
import { ROUTES } from '@/config/routes'
import { formatKobo } from '@/lib/format'
import { downloadCsv } from '@/modules/finance/lib/csv'
import { useOrderVolume } from '../hooks/use-order-volume'
import { usePlatformOverview } from '../hooks/use-platform-overview'
import type { VolumeRange } from '../types'
import { bucketLabel } from './bucket-label'
import { ChartPanel, nairaTick } from './chart-panel'
import { REVENUE_NOTE } from './revenue-note'
import { StatGrid } from './stat-grid'

const RANGES: { value: VolumeRange; label: string }[] = [
  { value: '24h', label: '24 hours' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
]

export function AnalyticsPage() {
  const canSeeMoney = useCan('analytics:money')
  const [range, setRange] = useState<VolumeRange>('30d')
  const overview = usePlatformOverview()
  const volume = useOrderVolume(range)

  const o = overview.data
  const points = volume.data?.data
  const label = RANGES.find((r) => r.value === range)?.label ?? ''
  const orders = points?.reduce((sum, d) => sum + d.order_count, 0)
  const value = points?.reduce((sum, d) => sum + d.volume_kobo, 0)
  const labelled = (pick: (d: NonNullable<typeof points>[number]) => number) =>
    points?.map((d) => ({ label: bucketLabel(d.period, range === '24h'), value: pick(d) }))

  function handleExport() {
    if (!volume.data) return
    downloadCsv(
      `avdan-analytics-${range}-${lagosDateKey()}.csv`,
      canSeeMoney
        ? ['Period (Lagos)', 'Orders', 'Order value (kobo)', 'Released revenue (kobo)']
        : ['Period (Lagos)', 'Orders'],
      volume.data.data.map((d) =>
        canSeeMoney ? [d.period, d.order_count, d.volume_kobo, d.released_revenue_kobo] : [d.period, d.order_count],
      ),
    )
  }

  return (
    <PageWrapper>
      <PageHeader
        title="Analytics"
        description="Marketplace activity and performance."
        actions={
          <>
            <Button variant="outline" className="min-h-11" onClick={handleExport} disabled={!volume.data}>
              <Download className="mr-2 h-4 w-4" aria-hidden />
              Export CSV
            </Button>
            <Button
              variant="outline"
              className="min-h-11"
              onClick={() => {
                void overview.refetch()
                void volume.refetch()
              }}
            >
              <RefreshCw className="mr-2 h-4 w-4" aria-hidden />
              Refresh
            </Button>
          </>
        }
      />

      <FilterTabs label="Period" options={RANGES} value={range} onChange={setRange} />

      {(volume.isLoading || volume.data) && (
        <StatGrid cols={3}>
          <StatCard label="Orders placed" value={orders ?? '—'} hint={`Last ${label}`} loading={volume.isLoading} />
          {canSeeMoney && (<StatCard
            label="Order value"
            value={value !== undefined ? formatKobo(value) : '—'}
            hint="Without unpaid, cancelled, rejected"
            loading={volume.isLoading}
          />)}
          {canSeeMoney && (<StatCard
            tone="blue"
            label="AVDAN revenue"
            value={volume.data ? formatKobo(volume.data.released_revenue_kobo) : '—'}
            hint={`Released in the last ${label}`}
            loading={volume.isLoading}
          />)}
        </StatGrid>
      )}

      <div className="grid gap-3 lg:grid-cols-2">
        <ChartPanel
          title="Order volume"
          description={`Orders placed, last ${label}`}
          points={labelled((d) => d.order_count)}
          type="area"
          seriesName="Orders"
          loading={volume.isLoading}
          failed={volume.isError}
          onRetry={() => void volume.refetch()}
        />
        {canSeeMoney && (<ChartPanel
          title="Released revenue"
          description={`AVDAN's actual earnings, last ${label}`}
          points={labelled((d) => d.released_revenue_kobo)}
          type="bar"
          seriesName="Revenue"
          format={formatKobo}
          tick={nairaTick}
          loading={volume.isLoading}
          failed={volume.isError}
          onRetry={() => void volume.refetch()}
        />)}
      </div>
      {canSeeMoney && <p className="text-xs text-muted-foreground">{REVENUE_NOTE}</p>}
      {canSeeMoney && (<ChartPanel
        title="Order value"
        description="Value of orders placed, leaving out unpaid, cancelled and rejected ones"
        points={labelled((d) => d.volume_kobo)}
        type="bar"
        seriesName="Order value"
        format={formatKobo}
        tick={nairaTick}
        loading={volume.isLoading}
        failed={volume.isError}
        onRetry={() => void volume.refetch()}
      />)}

      <h2 className="mt-1 text-base font-bold">Right now</h2>
      {overview.isError && (
        <InlineError
          message={o ? 'Could not refresh these figures. Showing the last loaded ones.' : 'Could not load the platform numbers.'}
          onRetry={() => void overview.refetch()}
        />
      )}
      {(overview.isLoading || o) && (
        <StatGrid cols={3}>
          <StatCard label="Active orders" value={o?.active_orders ?? '—'} loading={overview.isLoading} href={ROUTES.activeOrders} linkAs={Link} />
          <StatCard label="Orders today" value={o?.orders_today ?? '—'} loading={overview.isLoading} />
          <StatCard label="Riders online" value={o?.riders_online ?? '—'} loading={overview.isLoading} href={ROUTES.onlineRiders} linkAs={Link} />
          <StatCard label="Pending disputes" value={o?.pending_disputes ?? '—'} loading={overview.isLoading} href={ROUTES.disputes} linkAs={Link} />
          <StatCard
            label="Revenue today"
            value={o ? formatKobo(o.released_revenue_today_kobo) : '—'}
            hint="Released to AVDAN"
            loading={overview.isLoading}
            href={ROUTES.revenue}
            linkAs={Link}
          />
          <StatCard label="Total GMV" value={o ? formatKobo(o.gmv_total_kobo) : '—'} hint="All time" loading={overview.isLoading} href={ROUTES.gmv} linkAs={Link} />
        </StatGrid>
      )}
    </PageWrapper>
  )
}
