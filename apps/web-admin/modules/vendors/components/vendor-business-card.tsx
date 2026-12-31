'use client'

import { useState } from 'react'
import { ActionDialog, Button, InlineError, Input, Label, Notice, Panel, ResponsiveDialog, SearchInput, cn } from '@avdan/ui'
import { useCan } from '@/modules/auth/hooks/use-session'
import { useBranchActions, useBusinesses } from '../hooks/use-branches'
import type { VendorProfile } from '../types'

const choice = (selected: boolean) =>
  cn(
    'min-h-11 w-full rounded-[10px] border px-3 py-2 text-left text-sm',
    selected ? 'border-info bg-info-muted' : 'border-border hover:bg-secondary',
  )

/** Which business this vendor belongs to, with the other branches, and the tools to fix it by hand. */
export function VendorBusinessCard({ vendor }: { vendor: VendorProfile }) {
  const { link, unlink } = useBranchActions()
  const isAdmin = useCan('vendors:edit')
  const [linkOpen, setLinkOpen] = useState(false)
  const [unlinkOpen, setUnlinkOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState('')
  const [newName, setNewName] = useState('')
  const businesses = useBusinesses(search.trim())

  const biz = vendor.business
  const req = vendor.link_request
  const creating = picked === 'new'

  function closeLink() {
    setLinkOpen(false)
    link.reset()
  }

  return (
    <Panel className="space-y-3 text-sm">
      <h2 className="text-base font-bold">Business &amp; branches</h2>
      {biz ? (
        <>
          <p>
            Shown to customers as a branch of <strong>{biz.name}</strong>.
          </p>
          <ul className="divide-y divide-border">
            {biz.branches.map((b) => (
              <li key={b.vendor_id} className="flex justify-between gap-3 py-2">
                <span className={cn(b.is_you && 'font-bold')}>
                  {b.name}
                  {b.is_you && ' (this vendor)'}
                </span>
                <span className="text-right text-muted-foreground">{b.place || 'location not set'}</span>
              </li>
            ))}
          </ul>
          {isAdmin && (
            <Button variant="outline" className="min-h-11" onClick={() => setUnlinkOpen(true)}>
              Unlink from {biz.name}
            </Button>
          )}
        </>
      ) : (
        <>
          <p className="text-muted-foreground">Not part of a business: shown to customers on its own.</p>
          {req?.status === 'pending' && (
            <Notice tone="gold">
              This store says it is a branch of {req.target_name}. Decide on the Vendors page, under “Branch link requests”.
            </Notice>
          )}
          {req?.status === 'rejected' && <p className="text-xs text-muted-foreground">Last request rejected: {req.reason}</p>}
          {isAdmin && (
            <Button
              variant="outline"
              className="min-h-11"
              onClick={() => {
                setPicked('')
                setSearch('')
                setNewName(vendor.name)
                setLinkOpen(true)
              }}
            >
              Link to a business…
            </Button>
          )}
        </>
      )}

      <ResponsiveDialog
        open={linkOpen}
        onOpenChange={(open) => !open && !link.isPending && closeLink()}
        title={`Link ${vendor.name}`}
        description="Pick the business this store is a branch of, or start a new business from it. Customers will see the branches as one brand."
        footer={
          <>
            <Button variant="outline" className="min-h-11" onClick={closeLink} disabled={link.isPending}>
              Cancel
            </Button>
            <Button
              className="min-h-11"
              disabled={!picked || link.isPending || (creating && newName.trim().length < 2)}
              onClick={() =>
                link.mutate(
                  { vendorId: vendor.id, businessId: creating ? null : picked, name: creating ? newName.trim() : undefined },
                  { onSuccess: closeLink },
                )
              }
            >
              {link.isPending ? 'Linking…' : 'Link'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <SearchInput value={search} onChange={setSearch} placeholder="Search businesses" className="w-full basis-auto" />
          {businesses.isError && <InlineError message="Could not load businesses." onRetry={() => void businesses.refetch()} />}
          <div className="space-y-1.5">
            {(businesses.data ?? []).map((b) => (
              <button key={b.id} type="button" aria-pressed={picked === b.id} onClick={() => setPicked(b.id)} className={choice(picked === b.id)}>
                <span className="font-bold">{b.name}</span>{' '}
                <span className="text-muted-foreground">
                  · {b.branch_count} branch{b.branch_count === 1 ? '' : 'es'}: {b.branches.map((x) => x.place || x.name).join(', ')}
                </span>
              </button>
            ))}
            <button type="button" aria-pressed={creating} onClick={() => setPicked('new')} className={choice(creating)}>
              Start a new business from this vendor
            </button>
          </div>
          {creating && (
            <div className="space-y-1.5">
              <Label htmlFor="new-biz">Business name</Label>
              <Input id="new-biz" className="h-11" value={newName} onChange={(e) => setNewName(e.target.value)} />
            </div>
          )}
          {link.error && (
            <Notice tone="red" urgent>
              {link.error.message}
            </Notice>
          )}
        </div>
      </ResponsiveDialog>

      <ActionDialog
        open={unlinkOpen}
        onOpenChange={(open) => {
          setUnlinkOpen(open)
          if (!open) unlink.reset()
        }}
        title="Unlink vendor"
        description={`Customers will see ${vendor.name} on its own again. Its products, orders and money are not affected.`}
        confirmLabel="Unlink"
        destructive
        loading={unlink.isPending}
        error={unlink.error?.message}
        onConfirm={() => unlink.mutate(vendor.id, { onSuccess: () => setUnlinkOpen(false) })}
      />
    </Panel>
  )
}
