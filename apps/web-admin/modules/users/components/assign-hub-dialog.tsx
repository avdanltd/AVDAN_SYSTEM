'use client'

import { useState } from 'react'
import {
  Button,
  FilterSelect,
  InlineError,
  Notice,
  ResponsiveDialog,
  Skeleton,
} from '@avdan/ui'
import { useAssignHub, useHubs } from '../hooks/use-hubs'
import type { AdminUser } from '../types'

interface AssignHubDialogProps {
  user: AdminUser
  onClose: () => void
}

const NONE = '__none__'

export function AssignHubDialog({ user, onClose }: AssignHubDialogProps) {
  const { data: hubs = [], isLoading, isError, refetch } = useHubs()
  const { mutate, isPending, error } = useAssignHub()
  // Nothing is preselected: the API does not say which hub they have, so saving must be a choice.
  const [selected, setSelected] = useState('')

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && !isPending && onClose()}
      title="Assign hub"
      description={`Assign ${user.name ?? user.email ?? 'this agent'} to an agent hub. They will only see inbound orders for that hub.`}
      footer={
        <>
          <Button variant="outline" className="min-h-11" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button
            className="min-h-11"
            disabled={isPending || !selected}
            onClick={() => mutate({ userId: user.id, hubId: selected === NONE ? null : selected }, { onSuccess: onClose })}
          >
            {isPending ? 'Saving…' : 'Save'}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {isLoading ? (
          <Skeleton className="h-11 w-full" />
        ) : isError ? (
          <InlineError message="Could not load hubs." onRetry={() => void refetch()} />
        ) : hubs.length === 0 ? (
          <p className="text-sm text-muted-foreground">No hubs exist yet. Create one from the Hubs section first.</p>
        ) : (
          <FilterSelect
            label="Hub"
            className="w-full"
            value={selected}
            onChange={setSelected}
            options={[
              { value: '', label: 'Choose a hub…' },
              { value: NONE, label: 'No hub (unassign)' },
              ...hubs.map((h) => ({ value: h.id, label: `${h.name} (capacity ${h.capacity})` })),
            ]}
          />
        )}
        {error && (
          <Notice tone="red" urgent>
            {error.message}
          </Notice>
        )}
      </div>
    </ResponsiveDialog>
  )
}
