'use client'

import { useState } from 'react'

import { ROLE_DESCRIPTIONS } from '@avdan/types'
import { Button, FilterSelect, Notice, ResponsiveDialog } from '@avdan/ui'
import { useChangeRole } from '../hooks/use-change-role'
import { STAFF_ROLE_VALUES, roleLabel } from '../roles'
import type { AdminUser } from '../types'

const OPTIONS = STAFF_ROLE_VALUES.map((value) => ({ value, label: roleLabel(value) }))

/** Move a staff member to another admin role. The change is recorded in the activity log and
 *  ends their sign-ins, so the new role applies from their next sign-in. Mount only while open. */
export function ChangeRoleDialog({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const { mutate, isPending, error } = useChangeRole()
  const [role, setRole] = useState<string>(user.role)
  const who = user.name ?? user.email ?? 'this person'

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && !isPending && onClose()}
      title="Change role"
      description={`${who} is a ${roleLabel(user.role)}. Pick the role they should have now.`}
      footer={
        <>
          <Button variant="outline" className="min-h-11" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button
            className="min-h-11"
            disabled={isPending || role === user.role}
            onClick={() => mutate({ id: user.id, role }, { onSuccess: onClose })}
          >
            {isPending ? 'Saving…' : 'Change role'}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <FilterSelect label="Role" value={role} onChange={setRole} options={OPTIONS} className="w-full" />
        <p className="text-xs text-muted-foreground" aria-live="polite">{ROLE_DESCRIPTIONS[role]}</p>
        {error && (
          <Notice tone="red" urgent>
            {error.message}
          </Notice>
        )}
      </div>
    </ResponsiveDialog>
  )
}
