'use client'

import { useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'

import { Button, InlineError, PageHeader, RecordStatusPill, RecordTable, formatAgo, type RecordColumn } from '@avdan/ui'

import { PageWrapper } from '@/components/layout/page-wrapper'
import { ROUTES } from '@/config/routes'
import { useOnlineRiders } from '../hooks/use-drilldowns'
import type { OnlineRider } from '../types'
import { BackLink } from './back-link'

const COLUMNS: RecordColumn<OnlineRider>[] = [
  { key: 'name', header: 'Rider', cell: (r) => <span className="font-bold">{r.name ?? 'Unnamed rider'}</span> },
  {
    key: 'phone',
    header: 'Phone',
    cell: (r) =>
      r.phone ? (
        <a href={`tel:${r.phone}`} className="inline-flex min-h-11 items-center font-bold text-info hover:underline">
          {r.phone}
        </a>
      ) : (
        '—'
      ),
  },
  { key: 'vehicle', header: 'Vehicle', cell: (r) => <span className="capitalize">{r.vehicle_type ?? '—'}</span> },
  {
    key: 'availability',
    header: 'Availability',
    cell: (r) =>
      r.active_assignments > 0 ? (
        <RecordStatusPill status="on_delivery" label="On delivery" />
      ) : (
        <RecordStatusPill status="available" />
      ),
  },
  { key: 'assignments', header: 'Active deliveries', align: 'right', cell: (r) => r.active_assignments },
  { key: 'location', header: 'Location', cell: (r) => (r.lat != null && r.lng != null ? 'Shared' : 'Not shared yet') },
  { key: 'seen', header: 'Last update', cell: (r) => <span className="text-xs text-muted-foreground">{formatAgo(r.last_seen)}</span> },
]

export function OnlineRidersPage() {
  const router = useRouter()
  const { data, isLoading, isError, refetch } = useOnlineRiders()

  return (
    <PageWrapper>
      <BackLink href={ROUTES.home} label="Dashboard" />
      <PageHeader
        title="Riders online"
        description={`${data ? `${data.length} online now. ` : ''}Select a rider to see where they are and their deliveries.`}
        actions={
          <Button variant="outline" className="min-h-11" onClick={() => void refetch()}>
            <RefreshCw className="mr-2 h-4 w-4" aria-hidden />
            Refresh
          </Button>
        }
      />
      {isError && data && <InlineError message="Could not refresh. Showing the last loaded list." onRetry={() => void refetch()} />}
      <RecordTable
        label="Online riders"
        columns={COLUMNS}
        rows={data ?? []}
        rowKey={(r) => r.id}
        loading={isLoading}
        error={!data && isError}
        onRetry={() => void refetch()}
        empty={{ title: 'No riders online', message: 'Riders will appear when they go online.' }}
        onRowClick={(r) => router.push(ROUTES.rider(r.id))}
      />
    </PageWrapper>
  )
}
