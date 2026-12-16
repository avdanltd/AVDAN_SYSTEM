'use client'

import { useState } from 'react'

import { Button, InlineError, RecordStatusPill, ResponsiveDialog, Skeleton } from '@avdan/ui'
import { formatKobo } from '@/lib/format'
import { useOnlineRiders } from '@/modules/analytics/hooks/use-drilldowns'
import { useAssignRider, useAvailableRiders } from '../hooks/use-dispatch'

interface AssignRiderDialogProps {
  orderId: string
  totalKobo: number
  vendorName?: string | null
  onOpenChange: (open: boolean) => void
}

const titleCase = (value: string) => value.charAt(0).toUpperCase() + value.slice(1)

export function AssignRiderDialog({ orderId, totalKobo, vendorName, onOpenChange }: AssignRiderDialogProps) {
  const { data: riders, isLoading, isError, refetch } = useAvailableRiders()
  const { data: online } = useOnlineRiders()
  const assign = useAssignRider()
  const [selected, setSelected] = useState<string | null>(null)

  // A rider who goes offline while the dialog is open drops out of the list and the selection.
  const chosen = riders?.find((r) => r.id === selected) ?? null
  const jobs = new Map(online?.map((r) => [r.id, r.active_assignments]))

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => {
        if (!assign.isPending) onOpenChange(open)
      }}
      title="Assign rider"
      description="Choose an available rider for pickup."
      footer={
        <>
          <Button variant="outline" className="min-h-11" onClick={() => onOpenChange(false)} disabled={assign.isPending}>
            Cancel
          </Button>
          <Button
            className="min-h-11"
            disabled={!chosen || assign.isPending}
            onClick={() => {
              if (chosen) assign.mutate({ orderId, riderId: chosen.id }, { onSuccess: () => onOpenChange(false) })
            }}
          >
            {assign.isPending ? 'Assigning…' : 'Assign rider'}
          </Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-muted-foreground">
        Order <span className="font-mono font-bold text-foreground">#{orderId.slice(0, 8).toUpperCase()}</span>
        {vendorName ? ` · pickup from ${vendorName}` : ''} · <span className="tnum">{formatKobo(totalKobo)}</span>
      </p>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      ) : isError && !riders ? (
        <InlineError message="Couldn't load riders." onRetry={() => void refetch()} />
      ) : !riders?.length ? (
        <p className="py-4 text-center text-sm text-muted-foreground">
          No available riders. Wait for an eligible rider to come online.
        </p>
      ) : (
        <fieldset className="space-y-2" disabled={assign.isPending}>
          <legend className="sr-only">Available riders</legend>
          {riders.map((rider) => {
            const active = jobs.get(rider.id)
            return (
              <label
                key={rider.id}
                className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-border px-3 py-2 has-[:checked]:border-info has-[:checked]:bg-info-muted"
              >
                <input
                  type="radio"
                  name="rider"
                  className="h-4 w-4 shrink-0"
                  checked={selected === rider.id}
                  onChange={() => setSelected(rider.id)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold">{rider.name ?? `Rider ${rider.id.slice(0, 8)}`}</span>
                  <span className="block text-xs text-muted-foreground">
                    {[rider.phone, rider.vehicle_type && titleCase(rider.vehicle_type), rider.lat != null ? 'Location shared' : 'No location']
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
                <RecordStatusPill
                  status={active ? 'on_delivery' : 'available'}
                  label={active ? `${active} active` : 'Available'}
                />
              </label>
            )
          })}
        </fieldset>
      )}

      {assign.error && <InlineError className="mt-3" message={assign.error.message} />}
    </ResponsiveDialog>
  )
}
