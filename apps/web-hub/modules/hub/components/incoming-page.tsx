'use client'

import type { IncomingDelivery } from '@avdan/types'
import { Bike, Clock, Phone } from 'lucide-react'

import { Button, InlineError, PageBody, PageHeader, Panel, Skeleton, StateView, StatusPill, formatAgo } from '@avdan/ui'
import { useIncoming } from '../hooks/use-incoming'
import { ATTENTION_STATUSES, itemCountLabel, shortId } from '../lib/hub-status'
import { HubGate } from './hub-gate'
import { ParcelQueue } from './parcel-queue'
import { RefreshButton } from './refresh-button'

const STAGES = [
  { key: 'at_hub', title: 'Arrived at the hub' },
  { key: 'to_hub', title: 'On the way here' },
  { key: 'to_vendor', title: 'Heading to the vendor' },
] as const

// A position older than this is shown as stale rather than presented as live.
const STALE_AFTER_MS = 90_000

function RiderCard({ row }: { row: IncomingDelivery }) {
  const seen = row.location_updated_at
  const stale = seen !== null && Date.now() - new Date(seen).getTime() > STALE_AFTER_MS
  const eta =
    row.stage === 'at_hub' ? 'Here' : row.eta_seconds === null ? 'No ETA' : `~${Math.max(1, Math.round(row.eta_seconds / 60))} min`

  return (
    <Panel as="article" className="flex flex-col gap-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-info-muted text-info">
            <Bike className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span className="block font-bold [overflow-wrap:anywhere]">{row.rider_name ?? 'Assigned rider'}</span>
            <span className="block text-xs text-muted-foreground">#{shortId(row.order_id)}</span>
          </span>
        </div>
        <StatusPill tone={row.stage === 'at_hub' ? 'green' : row.eta_seconds === null ? 'neutral' : 'blue'} icon={<Clock className="h-3.5 w-3.5" aria-hidden />}>
          {eta}
        </StatusPill>
      </div>
      <div className="border-t border-border pt-3">
        <p className="font-bold [overflow-wrap:anywhere]">{row.vendor_name ?? 'Vendor unavailable'}</p>
        <p className="text-xs text-muted-foreground">{itemCountLabel(row.item_count)}</p>
      </div>
      <StatusPill tone={seen === null ? 'neutral' : stale ? 'amber' : 'green'} dot className="self-start">
        {seen === null ? 'Location unavailable' : stale ? `Last seen ${formatAgo(seen)}` : 'Live location'}
      </StatusPill>
      {row.rider_phone ? (
        <Button asChild variant="outline" className="mt-auto min-h-11 font-bold">
          <a href={`tel:${row.rider_phone}`} aria-label={`Call ${row.rider_name ?? 'rider'}`}>
            <Phone aria-hidden />
            Call rider
          </a>
        </Button>
      ) : (
        <Button variant="outline" className="mt-auto min-h-11 font-bold" disabled>
          <Phone aria-hidden />
          Phone unavailable
        </Button>
      )}
    </Panel>
  )
}

function Riders() {
  const { data, isLoading, error, refetch } = useIncoming()

  if (isLoading) {
    return (
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-60 w-full rounded-2xl" />
        ))}
      </div>
    )
  }
  if (!data) {
    return <StateView art="error" title="Could not load incoming riders" message="Check your connection and try again." action={{ label: 'Try again', onClick: () => void refetch() }} />
  }
  return (
    <>
      {error && <InlineError message="Could not refresh. Showing the last positions loaded." onRetry={() => void refetch()} />}
      {data.length === 0 ? (
        <StateView art="transit" title="Nothing on the way" message="Riders assigned to parcels for this hub will appear here." />
      ) : (
        STAGES.map((stage) => {
          const riders = data.filter((r) => r.stage === stage.key)
          if (riders.length === 0) return null
          return (
            <section key={stage.key} className="space-y-3">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-lg font-bold">{stage.title}</h2>
                <span className="text-xs text-muted-foreground">{riders.length} {riders.length === 1 ? 'rider' : 'riders'}</span>
              </div>
              <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                {riders.map((row) => (
                  <RiderCard key={row.order_id} row={row} />
                ))}
              </div>
            </section>
          )
        })
      )}
    </>
  )
}

export function IncomingPage() {
  return (
    <PageBody>
      <PageHeader title="Incoming" description="Monitor assigned riders and parcels travelling to your hub." actions={<RefreshButton />} />
      <HubGate>
        <ParcelQueue
          id="attention"
          title="Needs attention"
          description="Arrived parcels and inspections awaiting action"
          statuses={ATTENTION_STATUSES}
          emptyMessage="Nothing needs you right now."
          hideWhenEmpty
        />
        <Riders />
      </HubGate>
    </PageBody>
  )
}
