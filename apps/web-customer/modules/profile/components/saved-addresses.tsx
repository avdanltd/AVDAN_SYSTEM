'use client'

import { useState } from 'react'
import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react'
import { AddressFields, Button, ConfirmDialog, Dialog, DialogContent, DialogDescription, DialogTitle, toast } from '@avdan/ui'
import { useAddressesStore, type SavedAddress } from '../store/addresses.store'

const BLANK = { street: '', city: '', state: '', lga: '', landmark: '' }

/** The profile's address book: add, edit and remove delivery addresses. */
export function SavedAddresses() {
  const { items, save, remove } = useAddressesStore()
  const [editing, setEditing] = useState<SavedAddress | 'new' | null>(null)
  const [draft, setDraft] = useState(BLANK)
  const [deleting, setDeleting] = useState<SavedAddress | null>(null)
  const valid = draft.street.trim() && draft.city.trim() && draft.state

  function open(a: SavedAddress | 'new') {
    setDraft(a === 'new' ? BLANK : { street: a.street, city: a.city, state: a.state, lga: a.lga, landmark: a.landmark })
    setEditing(a)
  }

  function onSave() {
    if (!valid) return
    save({ ...draft, id: editing && editing !== 'new' ? editing.id : undefined })
    toast.success(editing === 'new' ? 'Address added' : 'Address updated')
    setEditing(null)
  }

  return (
    <section className="space-y-4 rounded-[20px] border border-border bg-background p-6 max-sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[1.3rem] font-bold tracking-[-0.02em]">Saved addresses</h2>
        <Button variant="outline" className="h-11 rounded-xl font-bold" onClick={() => open('new')}>
          <Plus className="mr-1.5 h-4 w-4" aria-hidden />
          Add address
        </Button>
      </div>

      {items.length === 0 ? (
        <p className="text-muted-foreground">No saved address yet. Add one and pick it at checkout.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((a) => (
            <li key={a.id} className="flex items-start gap-3 rounded-xl border border-border p-4">
              <MapPin className="mt-0.5 h-[18px] w-[18px] shrink-0 text-info" aria-hidden />
              <div className="min-w-0 flex-1">
                <b className="block">{a.street}</b>
                <span className="text-[0.92rem] text-muted-foreground">{[a.city, a.lga, a.state].filter(Boolean).join(', ')}</span>
                {a.landmark && <span className="block text-[0.88rem] text-muted-foreground">Near {a.landmark}</span>}
              </div>
              <button type="button" aria-label={`Edit ${a.street}`} onClick={() => open(a)} className="grid h-11 w-11 place-items-center rounded-xl hover:bg-secondary">
                <Pencil className="h-[18px] w-[18px]" />
              </button>
              <button type="button" aria-label={`Delete ${a.street}`} onClick={() => setDeleting(a)} className="grid h-11 w-11 place-items-center rounded-xl text-muted-foreground hover:bg-secondary hover:text-destructive">
                <Trash2 className="h-[18px] w-[18px]" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogTitle>{editing === 'new' ? 'Add address' : 'Edit address'}</DialogTitle>
          <DialogDescription>Where should a rider bring your orders?</DialogDescription>
          <AddressFields idPrefix="saved" value={draft} onChange={(next) => setDraft({ ...BLANK, ...next })} />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" className="h-12 rounded-xl font-bold" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button className="h-12 rounded-xl font-bold" disabled={!valid} onClick={onSave}>
              Save address
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this address?"
        description={deleting ? `${deleting.street}, ${deleting.city} will be removed from your saved addresses.` : ''}
        confirmLabel="Delete address"
        cancelLabel="Keep it"
        destructive
        onConfirm={() => {
          if (deleting) remove(deleting.id)
          setDeleting(null)
          toast.success('Address deleted')
        }}
      />
    </section>
  )
}
