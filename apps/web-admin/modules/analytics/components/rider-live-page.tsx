'use client'

import Link from 'next/link'
import { ArrowLeft, MapPin, RefreshCw } from 'lucide-react'

import {
  Button,
  InlineError,
  Notice,
  OrderStatusPill,
  PageHeader,
  Panel,
  RecordStatusPill,
  Skeleton,
  StatCard,
  StateView,
} from '@avdan/ui'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { ApiClientError } from '@/lib/api-client'
import { formatDate, formatRelativeTime } from '@/lib/format'
import { ROUTES } from '@/config/routes'
import { useRiderLive } from '../hooks/use-drilldowns'
import { describeLeg, mapsLink } from './format-distance'
import type { Party } from '../types'

function MapsLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-info hover:underline">
      <MapPin className="h-4 w-4" aria-hidden /> {children}
    </a>
  )
}

function Place({ label, party, distance }: { label: string; party: Party; distance: string }) {
  const map = mapsLink(party.lat, party.lng)
  return (
    <div className="min-w-0 rounded-xl border border-border p-3.5 text-sm">
      <p className="text-xs font-bold text-muted-foreground">{label}</p>
      <p className="mt-1 font-bold">{party.name ?? '—'}</p>
      {party.phone && (
        <a href={`tel:${party.phone}`} className="inline-flex min-h-6 items-center text-info hover:underline max-lg:min-h-11">
          {party.phone}
        </a>
      )}
      <p className="text-muted-foreground [overflow-wrap:anywhere]">{party.address ?? 'Address not recorded'}</p>
      <p className="mt-2">
        <span className="text-muted-foreground">Distance from rider: </span>
        <span className="font-bold">{distance}</span>
      </p>
      {map && <MapsLink href={map}>Open in Maps</MapsLink>}
    </div>
  )
}

export function RiderLivePage({ id }: { id: string }) {
  const { data, isLoading, error, refetch, isFetching } = useRiderLive(id)

  const back = (
    <Link href={ROUTES.onlineRiders} className="-mb-2 inline-flex min-h-11 w-fit items-center gap-1 text-sm font-bold text-info hover:underline">
      <ArrowLeft className="h-4 w-4" aria-hidden /> Riders online
    </Link>
  )

  if (isLoading) {
    return (
      <PageWrapper>
        {back}
        <div aria-busy="true" aria-label="Loading rider" className="flex flex-col gap-4">
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      </PageWrapper>
    )
  }

  if (!data) {
    const notFound = error instanceof ApiClientError && error.status === 404
    return (
      <PageWrapper>
        {back}
        <StateView
          art={notFound ? 'search' : 'error'}
          title={notFound ? 'Rider not found' : "Couldn't load this rider"}
          message={notFound ? 'This rider does not exist or has been removed.' : 'Check your connection and try again.'}
          action={notFound ? undefined : { label: 'Retry', onClick: () => void refetch() }}
        />
      </PageWrapper>
    )
  }

  const { rider } = data
  const position = mapsLink(rider.lat, rider.lng)

  return (
    <PageWrapper>
      {back}
      <PageHeader
        title={rider.name ?? 'Unnamed rider'}
        description="Rider live view"
        actions={
          <Button variant="outline" className="min-h-11" disabled={isFetching} onClick={() => void refetch()}>
            <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden /> Refresh
          </Button>
        }
      />
      {error && <InlineError message="Couldn't refresh this rider. Showing the last loaded position." onRetry={() => void refetch()} />}

      <Panel>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <RecordStatusPill status={data.online ? (data.assignment_count ? 'on_delivery' : 'available') : 'offline'} />
          {rider.phone && (
            <a href={`tel:${rider.phone}`} className="inline-flex min-h-11 items-center text-info hover:underline">
              {rider.phone}
            </a>
          )}
          {rider.vehicle_type && <span className="capitalize text-muted-foreground">{rider.vehicle_type}</span>}
          {position && <MapsLink href={position}>Where they are now</MapsLink>}
        </div>
        <div className="mt-3 grid gap-3.5 sm:grid-cols-2">
          <StatCard label="Current assignments" value={data.assignment_count} />
          <StatCard
            label="Position updated"
            value={rider.lat == null ? 'Not shared' : formatRelativeTime(rider.last_seen)}
            hint={rider.lat == null ? undefined : `${formatDate(rider.last_seen)} WAT`}
          />
        </div>
      </Panel>

      {rider.lat == null && (
        <Notice tone="gold" icon={<MapPin className="h-4 w-4" />}>
          This rider hasn&apos;t shared a location yet, so distances can&apos;t be shown.
        </Notice>
      )}

      {data.assignments.length === 0 ? (
        <StateView title="No current assignment" message="Assignments appear here when this rider takes an order." />
      ) : (
        data.assignments.map((a) => (
          <Panel key={a.order_id} className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <Link href={ROUTES.order(a.order_id)} className="inline-flex min-h-11 items-center font-mono text-sm font-bold text-info hover:underline">
                Order #{a.order_id.slice(0, 8).toUpperCase()}
              </Link>
              <OrderStatusPill status={a.status} />
              <span className="text-xs text-muted-foreground">Placed {formatDate(a.created_at)}</span>
            </div>
            <div className="mt-2 grid gap-3 md:grid-cols-2">
              <Place label="Pickup (vendor)" party={a.vendor} distance={describeLeg(a.to_vendor)} />
              <Place label="Delivery (customer)" party={a.customer} distance={describeLeg(a.to_customer)} />
            </div>
          </Panel>
        ))
      )}
    </PageWrapper>
  )
}
