'use client'

import { useState } from 'react'
import { Check, Package } from 'lucide-react'
import {
  Button,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  cn,
} from '@avdan/ui'
import { ResponsiveDialog } from '@/components/ui-vendor'
import { useAcceptOrder } from '../hooks/use-accept-order'
import { useMarkReady } from '../hooks/use-mark-ready'
import { useRejectOrder } from '../hooks/use-reject-order'
import { canAcceptReject, canMarkReady, shortId } from '../lib/status'

const REJECT_REASONS = [
  { value: 'product_unavailable', label: 'Product unavailable' },
  { value: 'too_busy', label: 'Too busy right now' },
  { value: 'other', label: 'Other reason' },
] as const

interface OrderActionsProps {
  id: string
  status: string
  /** Stick to the bottom edge on a phone (order detail). */
  sticky?: boolean
  className?: string
}

/**
 * The only vendor commands: Accept or Reject a paid order, Mark ready while it is being prepared.
 * Every other state is view-only; the platform moves it from there. Nothing here is optimistic:
 * the buttons show progress and the lists refetch from the server.
 */
export function OrderActions({ id, status, sticky = false, className }: OrderActionsProps) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [touched, setTouched] = useState(false)

  const accept = useAcceptOrder()
  const reject = useRejectOrder()
  const ready = useMarkReady()
  const busy = accept.isPending || reject.isPending || ready.isPending

  const paid = canAcceptReject(status)
  const preparing = canMarkReady(status)
  if (!paid && !preparing && status !== 'READY_FOR_PICKUP') return null

  function submitReject() {
    setTouched(true)
    if (!reason) return
    const text = note.trim() ? `${reason}: ${note.trim()}` : reason
    reject.mutate(
      { id, reason: text },
      {
        onSuccess: () => {
          setOpen(false)
          setReason('')
          setNote('')
          setTouched(false)
        },
      },
    )
  }

  const bar = cn(
    'flex gap-2',
    sticky &&
      'fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-modal backdrop-blur md:static md:z-auto md:border-0 md:bg-transparent md:p-0 md:shadow-none',
    className,
  )

  return (
    <>
      <div className={bar}>
        {paid && (
          <>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 flex-1 text-destructive hover:text-destructive"
              onClick={() => setOpen(true)}
              disabled={busy}
            >
              Reject
            </Button>
            <Button type="button" className="min-h-11 flex-1" onClick={() => accept.mutate(id)} disabled={busy}>
              <Check className="mr-1.5 h-4 w-4" aria-hidden />
              {accept.isPending ? 'Accepting…' : 'Accept'}
            </Button>
          </>
        )}
        {preparing && (
          <Button type="button" className="min-h-11 flex-1" onClick={() => ready.mutate(id)} disabled={busy}>
            <Package className="mr-1.5 h-4 w-4" aria-hidden />
            {ready.isPending ? 'Updating…' : 'Mark ready'}
          </Button>
        )}
        {status === 'READY_FOR_PICKUP' && (
          <p className="flex min-h-11 flex-1 items-center justify-center text-sm font-semibold text-success">
            Waiting for rider pickup
          </p>
        )}
      </div>

      <ResponsiveDialog
        open={open}
        onOpenChange={(next) => {
          if (!reject.isPending) setOpen(next)
        }}
        title={`Reject order #${shortId(id)}`}
        description="Select a reason for rejecting this order. The customer will be notified."
        footer={
          <>
            <Button variant="outline" className="min-h-11" onClick={() => setOpen(false)} disabled={reject.isPending}>
              Cancel
            </Button>
            <Button variant="destructive" className="min-h-11" onClick={submitReject} disabled={reject.isPending}>
              {reject.isPending ? 'Rejecting…' : 'Reject order'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor={`reject-reason-${id}`}>Reason</Label>
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger
                id={`reject-reason-${id}`}
                className="min-h-11"
                aria-invalid={touched && !reason}
                aria-describedby={touched && !reason ? `reject-error-${id}` : undefined}
              >
                <SelectValue placeholder="Select a reason" />
              </SelectTrigger>
              <SelectContent>
                {REJECT_REASONS.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {touched && !reason && (
              <p id={`reject-error-${id}`} role="alert" className="text-sm text-destructive">
                Choose a reason.
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor={`reject-note-${id}`}>Additional note (optional)</Label>
            <Textarea
              id={`reject-note-${id}`}
              placeholder="Add a short explanation"
              value={note}
              maxLength={500}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
            />
          </div>
        </div>
      </ResponsiveDialog>
    </>
  )
}
