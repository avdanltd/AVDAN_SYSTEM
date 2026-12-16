'use client'

import { useEffect, useId, useState, type ReactNode } from 'react'

import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { ResponsiveDialog } from './responsive-dialog'

export interface ActionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  /** Extra content above the confirmation fields. */
  children?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
  loading?: boolean
  /** Blocks confirm for the caller's own reasons (e.g. amounts that do not add up). */
  disabled?: boolean
  /** Server error, kept in the dialog so nothing typed is lost. */
  error?: string | null
  /** The exact text that must be typed before confirming, e.g. "CONFIRM". */
  requireText?: string
  /** Ask for a reason; its trimmed value is passed to onConfirm. */
  reason?: { label: string; placeholder?: string; minLength?: number; maxLength?: number }
  onConfirm: (values: { reason: string }) => void
  wide?: boolean
}

/** Every confirm step: plain, with a reason, and/or a typed CONFIRM. Cannot be closed while saving. */
export function ActionDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
  disabled = false,
  error,
  requireText,
  reason,
  onConfirm,
  wide,
}: ActionDialogProps) {
  const id = useId()
  const [typed, setTyped] = useState('')
  const [why, setWhy] = useState('')

  useEffect(() => {
    if (open) return
    setTyped('')
    setWhy('')
  }, [open])

  const blocked =
    disabled ||
    loading ||
    (requireText !== undefined && typed !== requireText) ||
    (reason !== undefined && why.trim().length < (reason.minLength ?? 1))

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => {
        if (!loading) onOpenChange(next)
      }}
      title={title}
      description={description}
      wide={wide}
      footer={
        <>
          <Button variant="outline" className="min-h-11" disabled={loading} onClick={() => onOpenChange(false)}>
            {cancelLabel}
          </Button>
          <Button
            type="submit"
            form={id}
            variant={destructive ? 'destructive' : 'default'}
            className="min-h-11"
            disabled={blocked}
          >
            {loading ? 'Please wait…' : confirmLabel}
          </Button>
        </>
      }
    >
      <form
        id={id}
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!blocked) onConfirm({ reason: why.trim() })
        }}
      >
        {children}
        {reason && (
          <div className="space-y-1.5">
            <label htmlFor={`${id}-reason`} className="block text-[13px] font-bold">
              {reason.label}
            </label>
            <Textarea
              id={`${id}-reason`}
              value={why}
              onChange={(e) => setWhy(e.target.value)}
              placeholder={reason.placeholder}
              maxLength={reason.maxLength}
            />
          </div>
        )}
        {requireText !== undefined && (
          <div className="space-y-1.5">
            <label htmlFor={`${id}-confirm`} className="block text-[13px] font-bold">
              Type {requireText} to continue
            </label>
            <Input
              id={`${id}-confirm`}
              className="h-11"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
            />
          </div>
        )}
        {error && (
          <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-bold text-destructive">
            {error}
          </p>
        )}
      </form>
    </ResponsiveDialog>
  )
}
