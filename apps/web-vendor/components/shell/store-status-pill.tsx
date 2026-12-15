'use client'

import { useState } from 'react'
import { ChevronDown, Loader2 } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { Button, cn, toast } from '@avdan/ui'
import { profileService, type VendorMeResponse } from '@/modules/profile/services/profile.service'
import { ResponsiveDialog, useVendorAccount } from '@/components/ui-vendor'

/**
 * Open or closed, in the top bar. Closing asks for confirmation (and says what stays unchanged);
 * reopening is a single action. There is no duration, countdown or automatic reopening.
 * Only an active store can switch: the server enforces that too.
 */
export function StoreStatusPill() {
  const queryClient = useQueryClient()
  const { vendor, isActive } = useVendorAccount()
  const [confirming, setConfirming] = useState(false)

  const change = useMutation({
    mutationFn: (isOpen: boolean) => profileService.setStoreOpen(isOpen),
    onSuccess: (updated) => {
      queryClient.setQueryData<VendorMeResponse>(['vendor-catalog'], (old) =>
        old ? { ...old, is_open: updated.is_open } : old,
      )
      setConfirming(false)
      toast.success(updated.is_open ? 'Your store is open — customers can order.' : 'Your store is closed — no new orders.')
    },
    onError: () => {
      setConfirming(false)
      toast.error('Store status could not be changed.')
      // Reconcile with the server's real state rather than trust the failed attempt.
      void queryClient.invalidateQueries({ queryKey: ['vendor-catalog'] })
    },
  })

  if (!vendor || !isActive) return null
  const open = vendor.is_open
  const pending = change.isPending

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => (open ? setConfirming(true) : change.mutate(true))}
        aria-label={`Store ${open ? 'open' : 'closed'}. ${open ? 'Tap to close' : 'Tap to open'}`}
        className={cn(
          'inline-flex min-h-11 items-center gap-2 rounded-full px-3.5 text-[13px] font-bold transition-colors disabled:opacity-70',
          open ? 'bg-success-muted text-success' : 'bg-destructive/10 text-destructive',
        )}
      >
        {pending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Updating
          </>
        ) : (
          <>
            <i aria-hidden className={cn('h-2 w-2 rounded-full bg-current', open && 'motion-safe:animate-pulse')} />
            {open ? 'Open' : 'Closed'}
            <ChevronDown className="h-3.5 w-3.5" aria-hidden />
          </>
        )}
      </button>

      <ResponsiveDialog
        open={confirming}
        onOpenChange={(o) => !pending && setConfirming(o)}
        title="Close your store?"
        description="Customers can still find your store. New orders pause until you reopen. Current orders stay active."
        footer={
          <>
            <Button variant="outline" className="min-h-11" onClick={() => setConfirming(false)} disabled={pending}>
              Cancel
            </Button>
            <Button variant="destructive" className="min-h-11" onClick={() => change.mutate(false)} disabled={pending}>
              {pending ? 'Closing…' : 'Close store'}
            </Button>
          </>
        }
      />
    </>
  )
}
