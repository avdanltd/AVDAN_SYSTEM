'use client'

import { useState } from 'react'
import { Button, Input } from '@avdan/ui'
import { Notice, ResponsiveDialog, StatusPill, formatNaira } from '@/components/ui-vendor'
import { CSV_HEADER, buildPlan, type Staged } from '@/modules/catalog/lib/staged-changes'
import type { ImportResult } from '@/modules/catalog/lib/csv-import'
import { parseWholeCount } from '@/modules/catalog/lib/money'
import type { OperationStatus } from '@/modules/catalog/lib/run-operations'
import type { Product } from '@/modules/catalog/types'
import type { BulkRun } from '../hooks/use-bulk-apply'

export function ImportDialog({
  open,
  onClose,
  imported,
  onChoose,
  onExport,
  onLoad,
}: {
  open: boolean
  onClose: () => void
  imported: { name: string; result: ImportResult } | null
  onChoose: () => void
  onExport: () => void
  onLoad: () => void
}) {
  const r = imported?.result
  const clean = Boolean(r) && r!.errors.length === 0 && r!.changedRows > 0
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={imported ? 'Import preview' : 'Import catalogue CSV'}
      wide
      footer={
        <>
          <Button variant="outline" className="min-h-11" onClick={onClose}>Cancel</Button>
          {imported ? (
            <>
              <Button variant="outline" className="min-h-11" onClick={onChoose}>Choose another file</Button>
              <Button className="min-h-11" disabled={!clean} onClick={onLoad}>Load into editor</Button>
            </>
          ) : (
            <Button className="min-h-11" onClick={onChoose}>Choose a CSV file</Button>
          )}
        </>
      }
    >
      <div className="space-y-3 text-sm">
        <p>
          Start from an export. Keep the product IDs and enter prices in naira. Leave price and stock blank for products with sizes or colours. Columns:
        </p>
        <code className="block rounded-lg bg-secondary px-3 py-2">{CSV_HEADER.join(',')}</code>
        <button type="button" className="min-h-11 text-primary underline" onClick={onExport}>Download current CSV</button>
        {imported && r && (
          <div className="space-y-2" aria-live="polite">
            <Notice tone={r.errors.length > 0 ? 'red' : r.changedRows === 0 ? 'gold' : 'blue'} urgent={r.errors.length > 0}>
              <b>{imported.name}</b>: {r.changedRows} {r.changedRows === 1 ? 'product' : 'products'} to change, {r.unchangedRows} unchanged, {r.errors.length} {r.errors.length === 1 ? 'error' : 'errors'}.
              {r.errors.length > 0 && ' Fix the file and choose it again. Nothing is loaded until every row is valid.'}
              {r.errors.length === 0 && r.changedRows === 0 && ' Nothing in this file differs from your catalogue.'}
            </Notice>
            {r.errors.length > 0 && (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-muted-foreground">
                    <th className="py-1 pr-2 font-medium">Row</th>
                    <th className="py-1 pr-2 font-medium">Field</th>
                    <th className="py-1 font-medium">Problem</th>
                  </tr>
                </thead>
                <tbody>
                  {r.errors.slice(0, 200).map((e, i) => (
                    <tr key={i} className="border-t border-border align-top">
                      <td className="tnum py-1 pr-2">{e.row || '—'}</td>
                      <td className="py-1 pr-2">{e.field}</td>
                      <td className="py-1">{e.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {r.errors.length > 200 && <p className="text-xs text-muted-foreground">Showing the first 200 of {r.errors.length} errors.</p>}
          </div>
        )}
      </div>
    </ResponsiveDialog>
  )
}

export function SetStockDialog({ open, skipped, onClose, onApply }: { open: boolean; skipped: number; onClose: () => void; onApply: (n: number) => void }) {
  const [text, setText] = useState('')
  const n = parseWholeCount(text)
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Set stock for selected products"
      footer={
        <>
          <Button variant="outline" className="min-h-11" onClick={onClose}>Cancel</Button>
          <Button className="min-h-11" disabled={n === null} onClick={() => n !== null && onApply(n)}>Apply to selection</Button>
        </>
      }
    >
      <div className="space-y-3">
        {skipped > 0 && <Notice tone="blue">{skipped} selected {skipped === 1 ? 'product has' : 'products have'} sizes or colours and keep their own stock counts.</Notice>}
        <label className="block space-y-1.5 text-sm font-bold">
          Stock per product
          <Input className="h-11 font-normal" inputMode="numeric" autoFocus value={text} onChange={(e) => setText(e.target.value)} aria-invalid={text !== '' && n === null} />
        </label>
        {text !== '' && n === null && <p role="alert" className="text-xs font-medium text-destructive">Use a whole number of 0 or more.</p>}
      </div>
    </ResponsiveDialog>
  )
}

const STATUS_LABEL: Record<OperationStatus, { tone: 'neutral' | 'blue' | 'green' | 'amber' | 'red'; text: string }> = {
  queued: { tone: 'neutral', text: 'Waiting' },
  running: { tone: 'blue', text: 'Saving…' },
  done: { tone: 'green', text: 'Saved' },
  failed: { tone: 'red', text: 'Failed' },
  unknown: { tone: 'amber', text: 'Unconfirmed' },
  skipped: { tone: 'amber', text: 'Not attempted' },
}
const FIELD_LABEL = { price: 'Price', stock: 'Stock', active: 'Availability' } as const

export function BulkReviewDialog({
  open,
  onClose,
  products,
  staged,
  run,
  onSave,
  onDone,
}: {
  open: boolean
  onClose: () => void
  products: Product[]
  staged: Staged
  run: BulkRun
  onSave: () => void
  onDone: () => void
}) {
  const byId = new Map(products.map((p) => [p.id, p]))
  const plan = buildPlan(products, staged)
  const nameOf = (id: string) => byId.get(id)?.name ?? 'Unknown product'
  const results = Object.values(run.results)
  const saved = results.filter((r) => r.status === 'done').length
  const failed = results.filter((r) => r.status !== 'done' && r.status !== 'queued' && r.status !== 'running').length
  const busy = run.phase === 'checking' || run.phase === 'running'
  const finished = run.phase === 'finished'
  const allSaved = finished && run.operations.length > 0 && failed === 0 && saved === run.operations.length
  const remaining = Object.keys(staged).length

  const show = (op: { productId: string; field: 'price' | 'stock' | 'active'; value: number | boolean }) => {
    const p = byId.get(op.productId)
    if (op.field === 'price') return `${p ? formatNaira(p.price_kobo) : '—'} → ${formatNaira(op.value as number)}`
    if (op.field === 'stock') return `${p?.stock_qty ?? '—'} → ${op.value}`
    return op.value ? 'Active' : 'Hidden'
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(o) => !o && !busy && (allSaved ? onDone() : onClose())}
      title={allSaved ? 'Changes saved' : finished ? 'Partial save' : 'Review changes'}
      wide
      footer={
        allSaved ? (
          <Button className="min-h-11" onClick={onDone}>Done</Button>
        ) : (
          <>
            <Button variant="outline" className="min-h-11" disabled={busy} onClick={finished ? onDone : onClose}>{finished ? 'Close' : 'Back'}</Button>
            <Button className="min-h-11" disabled={busy || plan.problems.length > 0 || (plan.operations.length === 0 && !finished)} onClick={onSave}>
              {busy ? 'Saving…' : finished ? `Retry ${remaining} remaining ${remaining === 1 ? 'product' : 'products'}` : `Save ${plan.operations.length} ${plan.operations.length === 1 ? 'change' : 'changes'}`}
            </Button>
          </>
        )
      }
    >
      <div className="space-y-3 text-sm" aria-live="polite">
        {run.refreshFailed && <Notice tone="red" urgent>Could not refresh your catalogue, so nothing was saved. Try again.</Notice>}
        {run.problems.length > 0 && (
          <Notice tone="red" urgent>
            The catalogue changed since you staged these edits. Nothing was saved.
            <ul className="mt-1 list-disc pl-5">
              {run.problems.map((pr, i) => (
                <li key={i}>{nameOf(pr.productId)}: {pr.reason}</li>
              ))}
            </ul>
          </Notice>
        )}
        {finished && run.operations.length > 0 && (
          <Notice tone={allSaved ? 'green' : 'red'} urgent={!allSaved}>
            {allSaved
              ? `${saved} ${saved === 1 ? 'update' : 'updates'} saved.`
              : `${saved} saved. ${failed} could not be saved. Only the unsaved edits are still in the grid. Retry sends just those.`}
          </Notice>
        )}

        {!finished && (
          <>
            <Notice tone={plan.problems.length > 0 ? 'red' : 'blue'}>
              {Object.keys(staged).length} {Object.keys(staged).length === 1 ? 'product' : 'products'} · {plan.operations.length} {plan.operations.length === 1 ? 'change' : 'changes'}
              {plan.unchangedFields > 0 && ` · ${plan.unchangedFields} unchanged ${plan.unchangedFields === 1 ? 'field' : 'fields'} skipped`}
              {plan.problems.length > 0 && ` · ${plan.problems.length} ${plan.problems.length === 1 ? 'error' : 'errors'}`}
            </Notice>
            {plan.problems.length > 0 && (
              <ul className="space-y-1 text-destructive">
                {plan.problems.map((pr, i) => (
                  <li key={i}><b>{nameOf(pr.productId)}</b>{pr.field ? ` · ${FIELD_LABEL[pr.field]}` : ''}: {pr.reason}</li>
                ))}
              </ul>
            )}
            {plan.reapproval.length > 0 && (
              <Notice tone="gold">{plan.reapproval.length} {plan.reapproval.length === 1 ? 'product has' : 'products have'} a price change. They are hidden from customers until AVDAN approves them again.</Notice>
            )}
            {plan.dealsLost.length > 0 && <Notice tone="gold">Repricing removes the platform deal on {plan.dealsLost.map(nameOf).join(', ')}.</Notice>}
          </>
        )}

        <ul className="divide-y divide-border">
          {(finished || busy ? run.operations : plan.operations).map((op) => {
            const r = run.results[op.key]
            const label = r ? STATUS_LABEL[r.status] : null
            return (
              <li key={op.key} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="min-w-0">
                  <b className="block truncate">{nameOf(op.productId)}</b>
                  <small className="text-muted-foreground">{FIELD_LABEL[op.field]} · {show(op)}</small>
                  {r?.message && r.status !== 'done' && <small className="block text-destructive">{r.message}</small>}
                </span>
                {label && <StatusPill tone={label.tone}>{label.text}</StatusPill>}
              </li>
            )
          })}
        </ul>
      </div>
    </ResponsiveDialog>
  )
}
