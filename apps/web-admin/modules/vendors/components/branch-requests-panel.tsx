'use client'

import { useState } from 'react'
import Link from 'next/link'
import type { BranchRequest } from '@avdan/types'
import { ActionDialog, Button, InlineError, Input, Label, Panel, StatusPill, formatDateTime } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { useCan } from '@/modules/auth/hooks/use-session'
import { useBranchActions, useBranchRequests } from '../hooks/use-branches'

/**
 * Vendors saying "we are a branch of X", waiting for a decision. The hints under each one point
 * at things that match (name, owner, payout holder, email domain); they never decide. If in doubt,
 * open the vendor and message them for proof before approving.
 */
export function BranchRequestsPanel() {
  const isAdmin = useCan('vendors:edit')
  const { data, isError, refetch } = useBranchRequests()
  const { approve, reject } = useBranchActions()
  const [approving, setApproving] = useState<BranchRequest | null>(null)
  const [rejecting, setRejecting] = useState<BranchRequest | null>(null)
  const [name, setName] = useState('')

  if (isError && !data) return <InlineError message="Could not load branch link requests." onRetry={() => void refetch()} />

  const requests = data ?? []
  if (requests.length === 0) return null

  function closeApprove() {
    setApproving(null)
    approve.reset()
  }

  function closeReject() {
    setRejecting(null)
    reject.reset()
  }

  return (
    <Panel className="space-y-3 border-warning/40">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold">Branch link requests</h2>
          <StatusPill tone="amber">{requests.length} awaiting review</StatusPill>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Vendors who say they are a branch of another business. Vet each one before linking: customers will see them as one brand.
        </p>
      </div>
      {requests.map((r) => (
        <div key={r.id} className="rounded-xl border border-border p-3 text-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1 basis-64">
              <p className="font-bold">
                {r.vendor_name}
                <span className="font-normal text-muted-foreground"> says it is a branch of </span>
                {r.target_name}
              </p>
              <p className="text-xs text-muted-foreground">
                {r.vendor_place || 'Location not set'} · store {r.vendor_status} · asked {formatDateTime(r.created_at)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" className="min-h-11">
                <Link href={ROUTES.vendor(r.vendor_id)}>Open vendor</Link>
              </Button>
              {isAdmin && (
                <>
                  <Button className="min-h-11" onClick={() => { setApproving(r); setName(r.target_name ?? '') }}>
                    Approve
                  </Button>
                  <Button variant="outline" className="min-h-11" onClick={() => setRejecting(r)}>
                    Reject
                  </Button>
                </>
              )}
            </div>
          </div>
          {r.note && <p className="mt-2 rounded-lg bg-secondary p-2 text-xs [overflow-wrap:anywhere]">“{r.note}”</p>}
          <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
            {r.hints.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </div>
      ))}

      <ActionDialog
        open={approving !== null}
        onOpenChange={(open) => !open && closeApprove()}
        title="Approve branch link"
        description={
          approving
            ? `${approving.vendor_name} will be shown to customers as a branch of ${approving.target_name}. The vendor and the other branches are told.`
            : undefined
        }
        confirmLabel="Approve & link"
        loading={approve.isPending}
        error={approve.error?.message}
        onConfirm={() => approving && approve.mutate({ id: approving.id, name: name.trim() }, { onSuccess: closeApprove })}
      >
        <div className="space-y-1.5">
          <Label htmlFor="biz-name">Business name customers see</Label>
          <Input id="biz-name" className="h-11" value={name} onChange={(e) => setName(e.target.value)} />
          <p className="text-xs text-muted-foreground">Only used when this creates the business; leave it to keep the existing name.</p>
        </div>
      </ActionDialog>

      <ActionDialog
        open={rejecting !== null}
        onOpenChange={(open) => !open && closeReject()}
        title="Reject branch link"
        description={rejecting ? `${rejecting.vendor_name} will see your reason and can ask again.` : undefined}
        confirmLabel="Reject"
        destructive
        reason={{ label: 'Reason (required, at least 3 characters)', minLength: 3 }}
        loading={reject.isPending}
        error={reject.error?.message}
        onConfirm={({ reason }) => rejecting && reject.mutate({ id: rejecting.id, reason }, { onSuccess: closeReject })}
      />
    </Panel>
  )
}
