'use client'

import { ActionDialog, InlineError, Notice } from '@avdan/ui'
import { useUpdateVendorStatus } from '../hooks/use-update-vendor-status'
import { useVendorProfile } from '../hooks/use-vendor-profile'

export type VendorStatusAction = 'approve' | 'suspend' | 'reject' | 'delete' | 'restore'

export interface VendorStatusTarget {
  id: string
  name: string
  action: VendorStatusAction
}

const COPY: Record<VendorStatusAction, { title: string; confirm: string; status: string }> = {
  approve: { title: 'Approve vendor', confirm: 'Approve', status: 'active' },
  suspend: { title: 'Suspend vendor', confirm: 'Suspend', status: 'suspended' },
  reject: { title: 'Reject vendor', confirm: 'Reject', status: 'rejected' },
  delete: { title: 'Delete vendor', confirm: 'Delete', status: 'deleted' },
  restore: { title: 'Restore vendor', confirm: 'Restore', status: 'restored' },
}

/** Approve / suspend / reject / delete / restore, shared by the list and the profile. Mount only while open. */
export function VendorStatusDialog({ target, onClose }: { target: VendorStatusTarget; onClose: () => void }) {
  const { mutate, isPending, error } = useUpdateVendorStatus()
  const { action, name } = target
  const approving = action === 'approve'
  // What is still missing comes from the profile, so the warning is the same wherever you approve from.
  const profile = useVendorProfile(target.id)
  const missing = profile.data?.missing ?? []

  return (
    <ActionDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={COPY[action].title}
      description={
        approving
          ? `Approve ${name}? They will be able to list products and receive orders. Say why in the note.`
          : action === 'delete'
            ? `Delete ${name}? Their orders and history stay on record and a Super Admin can restore them. It won't go through while they have orders in progress, money in escrow or an unpaid payout.`
            : action === 'restore'
              ? `Restore ${name}? They come back suspended, so nothing goes live until someone approves them again.`
              : `${COPY[action].confirm} ${name}? Give a reason.`
      }
      confirmLabel={approving && missing.length > 0 ? 'Approve anyway' : COPY[action].confirm}
      destructive={action === 'suspend' || action === 'reject' || action === 'delete'}
      reason={{ label: 'Note (required)', minLength: 3, maxLength: 500 }}
      loading={isPending}
      disabled={approving && !profile.data}
      error={error?.message}
      onConfirm={({ reason }) =>
        mutate({ id: target.id, status: COPY[action].status, reason }, { onSuccess: onClose })
      }
    >
      {approving && profile.isLoading && <p className="text-sm text-muted-foreground">Checking their profile…</p>}
      {approving && profile.isError && !profile.data && (
        <InlineError message="Couldn't check what they have filled in." onRetry={() => void profile.refetch()} />
      )}
      {approving && missing.length > 0 && (
        <Notice tone="gold">
          <strong>Still missing:</strong> {missing.join(', ')}. Without a pickup pin, customers are charged only the flat delivery fee.
        </Notice>
      )}
    </ActionDialog>
  )
}
