'use client'

import { useState } from 'react'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'

import {
  StatsCard,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  Button,
  Skeleton,
  EmptyState,
} from '@avdan/ui'
import {
  ShoppingBag,
  Bike,
  TrendingUp,
  DollarSign,
  AlertTriangle,
  Package,
} from 'lucide-react'
import { formatKobo } from '@/lib/format'
import { usePlatformOverview } from '../hooks/use-platform-overview'
import { useOrderVolume } from '../hooks/use-order-volume'
import type { VolumeRange } from '../types'

// CSS custom properties, not literal hex — resolved from tokens.css at paint time, so these
// charts stay correct in dark mode instead of freezing to a light-mode-only palette.
const BRAND_PRIMARY = 'hsl(var(--primary))'
const BORDER_COLOR = 'hsl(var(--border))'
const POPOVER_COLOR = 'hsl(var(--popover))'

const RANGE_LABEL: Record<VolumeRange, string> = {
  '24h': '24 hours',
  '7d': '7 days',
  '30d': '30 days',
}

/** Axis label for a bucket: the local hour over 24 hours, otherwise MM-DD. */
function tickLabel(range: VolumeRange, bucket: string): string {
  return range === '24h'
    ? new Date(bucket).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' })
    : bucket.slice(5, 10)
}

export function AnalyticsPage() {
  const [range, setRange] = useState<VolumeRange>('30d')

  const { data: overview, isLoading: overviewLoading, isError: overviewError, refetch } = usePlatformOverview()
  const {
    data: volumeData,
    isLoading: volumeLoading,
    isError: volumeError,
    refetch: refetchVolume,
  } = useOrderVolume(range)

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-foreground">Analytics</h1>
          <p className="text-sm text-muted-foreground">Platform-wide metrics and trends</p>
        </div>
        <div className="flex items-center gap-2">
          {(['24h', '7d', '30d'] as VolumeRange[]).map((r) => (
            <Button
              key={r}
              variant={range === r ? 'default' : 'outline'}
              size="sm"
              onClick={() => setRange(r)}
            >
              {RANGE_LABEL[r]}
            </Button>
          ))}
        </div>
      </div>

      {overviewError && !overview && (
        <EmptyState
          title="Couldn't load the platform numbers"
          description="Check your connection and try again."
          action={{ label: 'Retry', onClick: () => void refetch() }}
        />
      )}

      {/* Overview Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatsCard
          title="Active Orders"
          value={overview?.active_orders ?? '—'}
          icon={<ShoppingBag className="h-5 w-5" />}
          loading={overviewLoading}
        />
        <StatsCard
          title="Orders Today"
          value={overview?.orders_today ?? '—'}
          icon={<Package className="h-5 w-5" />}
          loading={overviewLoading}
        />
        <StatsCard
          title="Riders Online"
          value={overview?.riders_online ?? '—'}
          icon={<Bike className="h-5 w-5" />}
          loading={overviewLoading}
        />
        <StatsCard
          title="Revenue Today"
          value={overview ? formatKobo(overview.revenue_today_kobo) : '—'}
          icon={<TrendingUp className="h-5 w-5" />}
          loading={overviewLoading}
        />
        <StatsCard
          title="Total GMV"
          value={overview ? formatKobo(overview.gmv_total_kobo) : '—'}
          icon={<DollarSign className="h-5 w-5" />}
          loading={overviewLoading}
          tone="accent"
        />
        <StatsCard
          title="Pending Disputes"
          value={overview?.pending_disputes ?? '—'}
          icon={<AlertTriangle className="h-5 w-5" />}
          loading={overviewLoading}
          valueClassName={
            (overview?.pending_disputes ?? 0) > 0 ? 'text-destructive' : 'text-foreground'
          }
        />
      </div>

      {/* Order Volume Chart */}
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="font-display">Order Volume — {RANGE_LABEL[range]}</CardTitle>
          <CardDescription>Number of orders placed in the selected period</CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          {volumeLoading ? (
            <Skeleton className="h-full w-full" />
          ) : volumeError && !volumeData ? (
            <EmptyState
              title="Couldn't load this chart"
              action={{ label: 'Retry', onClick: () => void refetchVolume() }}
            />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={volumeData?.data ?? []}
                margin={{ top: 5, right: 20, bottom: 5, left: 0 }}
              >
                <defs>
                  <linearGradient id="colorOrdersAnalytics" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={BRAND_PRIMARY} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={BRAND_PRIMARY} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={BORDER_COLOR} />
                <XAxis
                  dataKey="period"
                  tick={{ fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: string) => tickLabel(range, v)}
                />
                <YAxis tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    background: POPOVER_COLOR,
                    border: `1px solid ${BORDER_COLOR}`,
                    borderRadius: 8,
                  }}
                />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="order_count"
                  name="Orders"
                  stroke={BRAND_PRIMARY}
                  fillOpacity={1}
                  fill="url(#colorOrdersAnalytics)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Revenue Chart */}
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="font-display">Order value — {RANGE_LABEL[range]}</CardTitle>
          <CardDescription>Value of orders placed, leaving out unpaid, cancelled and rejected ones</CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          {volumeLoading ? (
            <Skeleton className="h-full w-full" />
          ) : volumeError && !volumeData ? (
            <EmptyState
              title="Couldn't load this chart"
              action={{ label: 'Retry', onClick: () => void refetchVolume() }}
            />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={volumeData?.data ?? []}
                margin={{ top: 5, right: 20, bottom: 5, left: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={BORDER_COLOR} />
                <XAxis
                  dataKey="period"
                  tick={{ fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: string) => tickLabel(range, v)}
                />
                <YAxis
                  tick={{ fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: number) => `₦${(v / 100000).toFixed(0)}k`}
                />
                <Tooltip
                  contentStyle={{
                    background: POPOVER_COLOR,
                    border: `1px solid ${BORDER_COLOR}`,
                    borderRadius: 8,
                  }}
                  formatter={(value: unknown) => [formatKobo(Number(value)), 'Order value']}
                />
                <Legend />
                <Bar dataKey="volume_kobo" name="Order value" fill={BRAND_PRIMARY} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
