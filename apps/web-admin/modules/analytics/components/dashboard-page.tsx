'use client'

import Link from 'next/link'
import { AlertTriangle, Bike, ChevronRight, Download, PackageCheck, RefreshCw, Store, Truck, Wallet } from 'lucide-react'

import { Button, InlineError, Notice, PageHeader, Panel, RecordStatusPill, Skeleton, StatCard, StateView, formatAgo, formatDateTime, lagosDateKey } from '@avdan/ui'

import { PageWrapper } from '@/components/layout/page-wrapper'
import { ROUTES } from '@/config/routes'
import { formatKobo } from '@/lib/format'
import { useAttention } from '@/modules/attention/hooks/use-attention'
import type { Attention } from '@/modules/attention/services/attention.service'
import { useCan, useSession } from '@/modules/auth/hooks/use-session'
import { useAdminDisputes } from '@/modules/disputes/hooks/use-admin-disputes'
import { downloadCsv } from '@/modules/finance/lib/csv'
import { useOrderVolume } from '../hooks/use-order-volume'
import { usePlatformOverview } from '../hooks/use-platform-overview'
import { bucketLabel } from './bucket-label'
import { ChartPanel, nairaTick } from './chart-panel'
import { REVENUE_NOTE } from './revenue-note'
import { StatGrid } from './stat-grid'

const QUEUES: { key: keyof Attention; label: string; href: string; icon: typeof Truck }[] = [
  { key: 'dispatch', label: 'Awaiting dispatch', href: ROUTES.dispatch, icon: Truck },
  { key: 'payouts', label: 'Payout requests', href: ROUTES.payouts, icon: Wallet },
  { key: 'disputes', label: 'Open disputes', href: ROUTES.disputes, icon: AlertTriangle },
  { key: 'vendors', label: 'Vendor approvals', href: ROUTES.vendors, icon: Store },
  { key: 'products', label: 'Product approvals', href: ROUTES.products, icon: PackageCheck },
]

const ROW = 'flex min-h-14 items-center gap-3 border-t border-border py-2.5 first:border-t-0 hover:bg-secondary focus-visible:-outline-offset-2'

export function DashboardPage() {
  const { user } = useSession()
  const canSeeMoney = useCan('dashboard:money')
  const canSeeDisputes = useCan('disputes:view')
  const permissions = user?.permissions ?? []
  const overview = usePlatformOverview()
  const volume = useOrderVolume('30d')
  const attention = useAttention()
  const disputes = useAdminDisputes({ page: '1', page_size: '5', status: 'open' }, canSeeDisputes)

  const o = overview.data
  const points = volume.data?.data
  const firstName = user?.name?.trim().split(/\s+/)[0]

  function refresh() {
    void overview.refetch()
    void volume.refetch()
    void attention.refetch()
    if (canSeeDisputes) void disputes.refetch()
  }

  function handleExport() {
    if (!o || !volume.data) return
    downloadCsv(`avdan-dashboard-${lagosDateKey()}.csv`, ['Metric', 'Value'], [
      ['Active Orders', o.active_orders],
      ['Orders Today', o.orders_today],
      ['Riders Online', o.riders_online],
      ...(canSeeMoney
        ? [
            ['Revenue released today (kobo)', o.released_revenue_today_kobo],
            ['Total GMV (kobo)', o.gmv_total_kobo],
            ['Ordered Today (kobo)', o.gmv_today_kobo],
          ]
        : []),
      ['Pending Disputes', o.pending_disputes],
      [],
      canSeeMoney
        ? ['Date', 'Order Count', 'Order value (kobo)', 'Released revenue (kobo)']
        : ['Date', 'Order Count'],
      ...volume.data.data.map((d) =>
        canSeeMoney
          ? [d.period.slice(0, 10), d.order_count, d.volume_kobo, d.released_revenue_kobo]
          : [d.period.slice(0, 10), d.order_count],
      ),
    ])
  }

  const queues = attention.data
    ? QUEUES.filter((q) => permissions.includes(`${q.key}:view`) && attention.data[q.key] > 0)
    : []
  const hasStats = overview.isLoading || Boolean(o)

  return (
    <PageWrapper>
      <PageHeader
        title={firstName ? `Welcome back, ${firstName}` : 'Dashboard'}
        description={
          <>
            What is happening across AVDAN.
            {o && overview.dataUpdatedAt > 0 && ` Last updated ${formatDateTime(overview.dataUpdatedAt)} (WAT).`}
          </>
        }
        actions={
          <>
            <Button variant="outline" className="min-h-11" onClick={handleExport} disabled={!o || !volume.data}>
              <Download className="mr-2 h-4 w-4" aria-hidden />
              Export CSV
            </Button>
            <Button variant="outline" className="min-h-11" onClick={refresh}>
              <RefreshCw className="mr-2 h-4 w-4" aria-hidden />
              Refresh
            </Button>
          </>
        }
      />

      {overview.isError && (
        o ? (
          <Notice tone="gold">
            The platform numbers could not be refreshed. Showing what loaded at {formatDateTime(overview.dataUpdatedAt)}.
          </Notice>
        ) : (
          <InlineError message="Could not load the platform numbers." onRetry={() => void overview.refetch()} />
        )
      )}

      {hasStats && (
        <StatGrid cols={4}>
          <StatCard
            label="Active orders"
            value={o?.active_orders ?? '—'}
            hint={o ? `${o.orders_today} orders today` : undefined}
            loading={overview.isLoading}
            href={ROUTES.activeOrders}
            linkAs={Link}
          />
          <StatCard
            label="Riders online"
            value={o?.riders_online ?? '—'}
            hint="Live availability"
            icon={<Bike className="h-4 w-4" aria-hidden />}
            loading={overview.isLoading}
            href={ROUTES.onlineRiders}
            linkAs={Link}
          />
          {canSeeMoney && (<StatCard
            tone="blue"
            label="Revenue today"
            value={o ? formatKobo(o.released_revenue_today_kobo) : '—'}
            hint="Released to AVDAN"
            loading={overview.isLoading}
            href={ROUTES.revenue}
            linkAs={Link}
          />)}
          {canSeeMoney && (<StatCard
            label="Total GMV"
            value={o ? formatKobo(o.gmv_total_kobo) : '—'}
            hint={o ? `${formatKobo(o.gmv_today_kobo)} ordered today` : undefined}
            loading={overview.isLoading}
            href={ROUTES.gmv}
            linkAs={Link}
          />)}
        </StatGrid>
      )}

      <div className="grid gap-3 lg:grid-cols-2">
        <ChartPanel
          title="Orders over time"
          description="Orders placed, last 30 days"
          total={points ? String(points.reduce((sum, d) => sum + d.order_count, 0)) : undefined}
          points={points?.map((d) => ({ label: bucketLabel(d.period), value: d.order_count }))}
          type="area"
          seriesName="Orders"
          loading={volume.isLoading}
          failed={volume.isError}
          onRetry={() => void volume.refetch()}
        />
        {canSeeMoney && (<ChartPanel
          title="AVDAN revenue"
          description="Released earnings, last 30 days"
          total={volume.data ? formatKobo(volume.data.released_revenue_kobo) : undefined}
          points={points?.map((d) => ({ label: bucketLabel(d.period), value: d.released_revenue_kobo }))}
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
        description="Orders placed in the last 30 days, leaving out unpaid, cancelled and rejected ones"
        total={points ? formatKobo(points.reduce((sum, d) => sum + d.volume_kobo, 0)) : undefined}
        points={points?.map((d) => ({ label: bucketLabel(d.period), value: d.volume_kobo }))}
        type="bar"
        seriesName="Order value"
        format={formatKobo}
        tick={nairaTick}
        loading={volume.isLoading}
        failed={volume.isError}
        onRetry={() => void volume.refetch()}
      />)}

      <div className="grid gap-3 lg:grid-cols-2">
        <Panel className="min-w-0">
          <h2 className="text-base font-bold">Needs your attention</h2>
          <p className="mb-2 text-xs text-muted-foreground">Work queues across the marketplace</p>
          {attention.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : !attention.data ? (
            <InlineError message="Could not load the work queues." onRetry={() => void attention.refetch()} />
          ) : queues.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Everything is up to date. No work is waiting.</p>
          ) : (
            <ul>
              {queues.map((q) => (
                <li key={q.key}>
                  <Link href={q.href} className={ROW}>
                    <q.icon className="h-5 w-5 shrink-0 text-warning" aria-hidden />
                    <span className="min-w-0 flex-1 text-sm font-bold">{q.label}</span>
                    <span className="tnum rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-bold text-destructive">
                      {attention.data[q.key]}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {canSeeDisputes && (<Panel className="min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold">Recent disputes</h2>
              <p className="mb-2 text-xs text-muted-foreground">Open and under review</p>
            </div>
            <Link href={ROUTES.disputes} className="inline-flex min-h-11 items-center text-sm font-bold text-info hover:underline">
              All disputes
            </Link>
          </div>
          {disputes.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : !disputes.data ? (
            <InlineError message="Could not load disputes." onRetry={() => void disputes.refetch()} />
          ) : disputes.data.items.length === 0 ? (
            <StateView className="border-0 py-4" title="No open disputes" message="You are all caught up." />
          ) : (
            <ul>
              {disputes.data.items.map((d) => (
                <li key={d.id}>
                  <Link href={ROUTES.dispute(d.id)} className={ROW}>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold capitalize">{d.reason.replace(/_/g, ' ')}</span>
                      <span className="block text-xs text-muted-foreground [overflow-wrap:anywhere]">
                        #{d.id.slice(0, 8)} · order #{d.order_id.slice(0, 8)} · {d.raised_by} · {formatAgo(d.created_at)}
                      </span>
                    </span>
                    <RecordStatusPill status={d.status} />
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>)}
      </div>
    </PageWrapper>
  )
}
