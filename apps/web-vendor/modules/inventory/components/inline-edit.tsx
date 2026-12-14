'use client'

import { useState, type FormEvent, type ReactNode } from 'react'
import { Pencil } from 'lucide-react'
import { Button, Input } from '@avdan/ui'

interface Field {
  key: string
  label: string
  value: number
}

/** A value that turns into one or more number boxes when tapped, saved without leaving the list. */
export function InlineEdit({
  children,
  label,
  fields,
  note,
  saving,
  step = 1,
  onSave,
}: {
  children: ReactNode
  label: string
  fields: Field[]
  note?: string
  saving: boolean
  step?: number
  onSave: (values: Record<string, number>, done: () => void) => void
}) {
  const [draft, setDraft] = useState<Record<string, string> | null>(null)

  if (!draft) {
    return (
      <button
        type="button"
        onClick={() => setDraft(Object.fromEntries(fields.map((f) => [f.key, String(f.value)])))}
        className="group flex items-center gap-1.5 rounded-md text-left hover:text-primary"
        aria-label={label}
      >
        {children}
        <Pencil className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden />
      </button>
    )
  }

  const values = Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, v.trim() === '' ? NaN : Number(v)]))
  const valid = Object.values(values).every((n) => Number.isFinite(n) && n >= 0 && (step !== 1 || Number.isInteger(n)))

  function submit(e: FormEvent) {
    e.preventDefault()
    if (valid) onSave(values, () => setDraft(null))
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {fields.map((f, i) => (
          <label key={f.key} className="text-xs text-muted-foreground">
            {f.label}
            <Input
              type="number"
              inputMode="decimal"
              min={0}
              step={step}
              autoFocus={i === 0}
              value={draft[f.key] ?? ''}
              onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
              className="mt-0.5 h-8 w-24"
            />
          </label>
        ))}
      </div>
      {note && <p className="max-w-48 text-xs text-muted-foreground">{note}</p>}
      <div className="flex gap-1">
        <Button type="submit" size="sm" disabled={!valid || saving}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setDraft(null)}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
