'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'

import { DataTable, Badge, type Column } from '@avdan/ui'
import { formatRelativeTime } from '@/lib/format'
import { ROUTES } from '@/config/routes'
import { useOnlineRiders } from '../hooks/use-drilldowns'
import type { OnlineRider } from '../types'

const COLUMNS: Column<OnlineRider>[] = [
  {
    key: 'name',
    header: 'Rider',
    cell: (r) => (
      <div>
        <p className="text-sm font-medium">{r.name ?? 'Unnamed rider'}</p>
        {r.phone && (
          <a href={`tel:${r.phone}`} onClick={(e) => e.stopPropagation()} className="text-xs text-primary hover:underline">
            {r.phone}
          </a>
        )}
      </div>
    ),
  },
  { key: 'vehicle', header: 'Vehicle', cell: (r) => <span className="text-sm capitalize">{r.vehicle_type ?? '—'}</span> },
  {
    key: 'assignments',
    header: 'Active deliveries',
    cell: (r) =>
      r.active_assignments > 0 ? (
        <Badge variant="secondary">{r.active_assignments}</Badge>
      ) : (
        <span className="text-sm text-muted-foreground">Free</span>
      ),
  },
  {
    key: 'location',
    header: 'Location',
    cell: (r) =>
      r.lat != null && r.lng != null ? (
        <span className="text-xs text-muted-foreground">Shared</span>
      ) : (
        <span className="text-xs text-muted-foreground">Not shared yet</span>
      ),
  },
  { key: 'seen', header: 'Last update', cell: (r) => <span className="text-xs text-muted-foreground">{formatRelativeTime(r.last_seen)}</span> },
]

export function OnlineRidersPage() {
  const router = useRouter()
  const { data, isLoading, isError, refetch } = useOnlineRiders()
  const riders = data ?? []

  return (
    <div className="flex flex-col gap-4 p-6">
      <div>
        <Link href={ROUTES.home} className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Dashboard
        </Link>
        <h1 className="font-display text-2xl font-semibold text-foreground">Riders online</h1>
        <p className="text-sm text-muted-foreground">
          {riders.length} online now. Select a rider to see where they are and their deliveries.
        </p>
      </div>
      <div className="rounded-lg border border-border bg-background shadow-card">
        <DataTable
          columns={COLUMNS}
          data={riders}
          keyExtractor={(r) => r.id}
          loading={isLoading}
          error={isError}
          errorMessage="Couldn't load online riders."
          onRetry={() => refetch()}
          emptyMessage="No riders are online right now."
          onRowClick={(r) => router.push(ROUTES.rider(r.id))}
        />
      </div>
    </div>
  )
}
