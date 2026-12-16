'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, Boxes, CheckCircle2, ChevronRight, Clock, ShoppingBag, Truck, TrendingUp, Wallet } from 'lucide-react'
import { Button, EmptyState, Skeleton, cn } from '@avdan/ui'

import { PageHeader } from '@/components/ui-vendor'
import { ROUTES } from '@/config/routes'
import { formatPrice, formatRelativeTime } from '@/lib/format'
import { useAttention } from '@/modules/attention/hooks/use-attention'
import { BranchPrompt } from '@/modules/branches/components/branch-prompt'
import { StatusPill } from '@/modules/orders/components/status-pill'
import { OrderStatsPanel } from '@/modules/orders/components/order-stats-panel'
import { useCatalog } from '@/modules/catalog/hooks/use-catalog'
import { LOW_STOCK, stockState } from '@/modules/inventory/lib/inventory'
import { useTabCounts } from '@/modules/orders/hooks/use-tab-counts'
import { firstName, shortId } from '@/modules/orders/lib/status'
import { ordersService } from '@/modules/orders/services/orders.service'
import { dashboardService } from '../services/dashboard.service'

// Quick filters over the recent-orders list. Each is one API status.
const ORDER_FILTERS = [
  { label: 'All', status: undefined },
  { label: 'Paid', status: 'PAID' },
  { label: 'Awaiting payment', status: 'PENDING' },
  { label: 'Payout pending', status: 'PAYMENT_RELEASE_PENDING' },
  { label: 'Cancelled', status: 'CANCELLED' },
  { label: 'Completed', status: 'COMPLETED' },
] as const

function Metric({
  label,
  value,
  hint,
  icon,
  loading,
  tone = 'plain',
}: {
  label: string
  value: string | number
  hint: string
  icon: React.ReactNode
  loading: boolean
  tone?: 'plain' | 'brand' | 'warn'
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border p-4 shadow-card sm:p-5',
        tone === 'brand' ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className={cn('text-sm font-medium', tone === 'brand' ? 'text-primary-foreground/85' : 'text-muted-foreground')}>{label}</p>
        <span aria-hidden className={cn('shrink-0', tone === 'brand' ? 'text-primary-foreground/85' : 'text-muted-foreground')}>
          {icon}
        </span>
      </div>
      {loading ? (
        <Skeleton className="mt-2 h-8 w-24" />
      ) : (
        <p className={cn('mt-1 break-words font-display text-2xl font-bold tabular-nums', tone === 'warn' && Number(value) > 0 && 'text-warning')}>
          {value}
        </p>
      )}
      <p className={cn('mt-1 text-xs', tone === 'brand' ? 'text-primary-foreground/80' : 'text-muted-foreground')}>{hint}</p>
    </div>
  )
}

function Panel({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 sm:px-5">
        <h2 className="font-display text-base font-semibold text-foreground">{title}</h2>
        {action}
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  )
}

function NeedsAttention() {
  const { data: attention, isLoading } = useAttention()
  const counts = useTabCounts()
  const { data: catalog, isLoading: catalogLoading } = useCatalog()
  const lowCount = (catalog?.products ?? []).filter((p) => stockState(p) === 'low').length
  const rows = [
    { label: 'Orders to accept', n: attention?.orders ?? 0, href: ROUTES.orders, icon: ShoppingBag, tone: 'text-destructive' },
    { label: 'Product to revise', n: attention?.products ?? 0, href: `${ROUTES.products}?show=rejected`, icon: Boxes, tone: 'text-warning' },
    { label: `Running low (${LOW_STOCK} or fewer left)`, n: lowCount, href: `${ROUTES.inventory}?filter=low`, icon: AlertTriangle, tone: 'text-warning' },
    { label: 'Ready for pickup', n: counts.ready ?? 0, href: `${ROUTES.orders}?tab=ready`, icon: Truck, tone: 'text-success' },
  ]
  return (
    <Panel title="Needs attention">
      {isLoading || catalogLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : rows.every((r) => r.n === 0) ? (
        <p className="py-6 text-center text-sm text-muted-foreground">All clear. New tasks will appear here.</p>
      ) : (
        <ul className="space-y-2">
          {rows.map(({ label, n, href, icon: Icon, tone }) => (
            <li key={label}>
              <Link
                href={href}
                className="flex min-h-11 items-center gap-3 rounded-xl border border-border px-3 py-2 hover:bg-secondary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-[3px]"
              >
                <Icon className={cn('h-5 w-5 shrink-0', tone)} aria-hidden />
                <span className="flex-1 text-sm font-medium text-foreground">{label}</span>
                <b className="tabular-nums text-foreground">{n}</b>
                <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

export function DashboardPage() {
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined)
  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsError,
    refetch: refetchStats,
  } = useQuery({ queryKey: ['vendor-stats'], queryFn: dashboardService.getStats })

  const {
    data: recentData,
    isLoading: ordersLoading,
    isError: ordersError,
    isFetching: ordersFetching,
    refetch: refetchOrders,
  } = useQuery({
    queryKey: ['vendor-orders', 'recent', statusFilter ?? 'all'],
    queryFn: () => ordersService.getOrders({ page_size: '10', ...(statusFilter ? { status: statusFilter } : {}) }),
    refetchInterval: 30_000,
  })

  const recent = recentData?.items ?? []
  const fresh = !statsLoading && stats?.total_orders === 0

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" description="Your store at a glance." className="mb-0" />

      <BranchPrompt />

      {statsError ? (
        <EmptyState
          icon={<TrendingUp className="h-6 w-6" />}
          title="Couldn't load your metrics"
          description="Something went wrong fetching your dashboard numbers."
          action={{ label: 'Retry', onClick: () => void refetchStats() }}
          className="py-10"
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 min-[1100px]:grid-cols-4">
          <Metric tone="brand" label="Total revenue" value={stats ? formatPrice(stats.total_revenue_kobo) : '—'} hint="Your prices" icon={<Wallet className="h-5 w-5" />} loading={statsLoading} />
          <Metric label="Total orders" value={stats?.total_orders ?? 0} hint="All orders" icon={<ShoppingBag className="h-5 w-5" />} loading={statsLoading} />
          <Metric tone="warn" label="Active orders" value={stats?.active_orders ?? 0} hint="In progress" icon={<Clock className="h-5 w-5" />} loading={statsLoading} />
          <Metric label="Completed" value={stats?.completed_orders ?? 0} hint="Paid out" icon={<CheckCircle2 className="h-5 w-5" />} loading={statsLoading} />
        </div>
      )}

      <div className="grid gap-4 min-[1100px]:grid-cols-[minmax(0,1fr)_22rem] min-[1100px]:items-start">
        <OrderStatsPanel />
        <NeedsAttention />
      </div>

      <Panel
        title="Recent orders"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="recent-status">
              Filter recent orders by status
            </label>
            <select
              id="recent-status"
              value={statusFilter ?? ''}
              onChange={(e) => setStatusFilter(e.target.value || undefined)}
              className="min-h-11 rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-[3px]"
            >
              {ORDER_FILTERS.map((f) => (
                <option key={f.label} value={f.status ?? ''}>
                  {f.label}
                </option>
              ))}
            </select>
            <Button asChild variant="outline" className="min-h-11">
              <Link href={ROUTES.orders}>View all</Link>
            </Button>
          </div>
        }
      >
        {ordersError ? (
          <EmptyState
            icon={<ShoppingBag className="h-6 w-6" />}
            title="Couldn't load recent orders"
            description="Something went wrong. Please try again."
            action={{ label: 'Retry', onClick: () => void refetchOrders() }}
            className="py-8"
          />
        ) : ordersLoading ? (
          <div className="space-y-2" aria-busy="true" aria-label="Loading recent orders">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : recent.length === 0 ? (
          statusFilter ? (
            <EmptyState
              icon={<ShoppingBag className="h-6 w-6" />}
              title="No orders with this status"
              description="Choose another status to see orders."
              action={{ label: 'Clear filter', onClick: () => setStatusFilter(undefined) }}
              className="py-8"
            />
          ) : (
            <EmptyState
              icon={<ShoppingBag className="h-6 w-6" />}
              title="No recent orders"
              description={fresh ? 'Your latest orders will appear here once customers order.' : 'Your latest orders will appear here.'}
              className="py-8"
            />
          )
        ) : (
          <div className={cn(ordersFetching && 'opacity-90')}>
            <div className="hidden grid-cols-[1.1fr_1fr_1fr_1.3fr_1fr_1.5rem] gap-3 border-b border-border px-2 pb-2 text-xs font-semibold text-muted-foreground md:grid">
              <span>Order</span>
              <span>Customer</span>
              <span>Placed</span>
              <span>Status</span>
              <span className="text-right">Your total</span>
              <span />
            </div>
            <ul className="divide-y divide-border">
              {recent.map((o) => (
                <li key={o.id}>
                  <Link
                    href={ROUTES.order(o.id)}
                    className="grid min-h-12 grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 rounded-lg px-2 py-3 hover:bg-secondary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring md:grid-cols-[1.1fr_1fr_1fr_1.3fr_1fr_1.5rem]"
                  >
                    <span className="font-mono text-sm font-bold text-foreground">#{shortId(o.id)}</span>
                    <span className="text-sm text-foreground max-md:order-3 max-md:col-span-1">{firstName(o.customer_name)}</span>
                    <time dateTime={o.created_at} className="text-sm text-muted-foreground max-md:order-4 max-md:text-right">
                      {formatRelativeTime(o.created_at)}
                    </time>
                    <span className="max-md:order-2 max-md:justify-self-end">
                      <StatusPill status={o.status} />
                    </span>
                    <span className="text-right text-sm font-semibold tabular-nums text-foreground max-md:order-5 max-md:col-span-2 max-md:text-left">
                      {formatPrice(o.total_kobo)}
                    </span>
                    <ChevronRight className="hidden h-4 w-4 text-muted-foreground md:block" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Panel>

      <Panel title="Store performance">
        {statsError ? (
          <p className="text-sm text-muted-foreground">Unavailable until your metrics load.</p>
        ) : (
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted-foreground">Commission rate</dt>
              <dd className="text-xl font-bold tabular-nums text-foreground">
                {statsLoading || !stats ? '—' : `${Math.round(stats.commission_rate * 1000) / 10}%`}
              </dd>
              <p className="text-xs text-muted-foreground">Applied to commission sales</p>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Rejection rate</dt>
              <dd className="text-xl font-bold tabular-nums text-foreground">
                {statsLoading || !stats || stats.total_orders === 0 ? '—' : `${stats.rejection_rate_pct.toFixed(1)}%`}
              </dd>
              <p className="text-xs text-muted-foreground">Orders declined by your store</p>
            </div>
          </dl>
        )}
      </Panel>
    </div>
  )
}
