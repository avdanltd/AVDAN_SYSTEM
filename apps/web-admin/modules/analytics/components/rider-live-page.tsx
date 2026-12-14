'use client'

import Link from 'next/link'
import { ArrowLeft, MapPin } from 'lucide-react'

import { Badge, Card, CardContent, CardHeader, CardTitle, Skeleton, OrderStatusBadge } from '@avdan/ui'
import type { OrderStatus } from '@avdan/types'
import { formatDate, formatRelativeTime } from '@/lib/format'
import { ROUTES } from '@/config/routes'
import { useRiderLive } from '../hooks/use-drilldowns'
import { describeLeg, mapsLink } from './format-distance'
import type { Party } from '../types'

function Place({ label, party, distance }: { label: string; party: Party; distance: string }) {
  const map = mapsLink(party.lat, party.lng)
  return (
    <div className="rounded-md border border-border p-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium">{party.name ?? '—'}</p>
      {party.phone && (
        <a href={`tel:${party.phone}`} className="text-xs text-primary hover:underline">
          {party.phone}
        </a>
      )}
      <p className="mt-1 text-sm text-muted-foreground">{party.address ?? 'Address not recorded'}</p>
      <p className="mt-2 text-sm">
        <span className="text-muted-foreground">Rider is </span>
        <span className="font-medium">{distance}</span>
        <span className="text-muted-foreground"> from here</span>
      </p>
      {map && (
        <a href={map} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline">
          <MapPin className="h-3 w-3" /> Open in Maps
        </a>
      )}
    </div>
  )
}

export function RiderLivePage({ id }: { id: string }) {
  const { data, isLoading, isError } = useRiderLive(id)

  return (
    <div className="flex flex-col gap-4 p-6">
      <div>
        <Link href={ROUTES.onlineRiders} className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Riders online
        </Link>
        {isLoading ? (
          <Skeleton className="h-8 w-48" />
        ) : isError || !data ? (
          <p className="text-sm text-destructive">Couldn&apos;t load this rider.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-2xl font-semibold text-foreground">{data.rider.name ?? 'Unnamed rider'}</h1>
              <Badge variant={data.online ? 'default' : 'secondary'}>{data.online ? 'Online' : 'Offline'}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {data.rider.phone && (
                <a href={`tel:${data.rider.phone}`} className="text-primary hover:underline">
                  {data.rider.phone}
                </a>
              )}
              {data.rider.vehicle_type && <span className="capitalize"> · {data.rider.vehicle_type}</span>}
              <span> · position updated {formatRelativeTime(data.rider.last_seen)}</span>
              {mapsLink(data.rider.lat, data.rider.lng) && (
                <>
                  {' · '}
                  <a href={mapsLink(data.rider.lat, data.rider.lng) ?? '#'} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                    Where they are now
                  </a>
                </>
              )}
            </p>
          </>
        )}
      </div>

      {data && (
        <>
          <Card className="shadow-card">
            <CardContent className="p-4">
              <p className="text-sm">
                {data.assignment_count === 0 ? (
                  <span className="font-medium">No current assignment.</span>
                ) : (
                  <>
                    <span className="font-medium">
                      {data.assignment_count} current assignment{data.assignment_count === 1 ? '' : 's'}.
                    </span>
                  </>
                )}
                {data.rider.lat == null && (
                  <span className="text-muted-foreground"> This rider hasn&apos;t shared a location yet, so distances can&apos;t be shown.</span>
                )}
              </p>
            </CardContent>
          </Card>

          {data.assignments.map((a) => (
            <Card key={a.order_id} className="shadow-card">
              <CardHeader className="pb-3">
                <CardTitle className="flex flex-wrap items-center gap-3 font-display text-base">
                  <Link href={ROUTES.order(a.order_id)} className="font-mono text-sm text-primary hover:underline">
                    Order {a.order_id.slice(0, 12)}…
                  </Link>
                  <OrderStatusBadge status={a.status as OrderStatus} />
                  <span className="text-xs font-normal text-muted-foreground">placed {formatDate(a.created_at)}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 md:grid-cols-2">
                <Place label="Pickup (vendor)" party={a.vendor} distance={describeLeg(a.to_vendor)} />
                <Place label="Delivery (customer)" party={a.customer} distance={describeLeg(a.to_customer)} />
              </CardContent>
            </Card>
          ))}
        </>
      )}
    </div>
  )
}
