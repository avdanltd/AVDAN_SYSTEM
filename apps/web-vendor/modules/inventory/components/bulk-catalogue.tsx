'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, Search, Upload } from 'lucide-react'
import { Button, ConfirmDialog, Input, Skeleton, Switch, cn, toast } from '@avdan/ui'
import { EmptyState, InlineError, Notice, PageHeader, StatusPill, formatNaira, useVendorAccount } from '@/components/ui-vendor'
import { ROUTES } from '@/config/routes'
import { useCatalog } from '@/modules/catalog/hooks/use-catalog'
import { ProductPhoto } from '@/modules/catalog/components/product-parts'
import { validateImport, type ImportResult } from '@/modules/catalog/lib/csv-import'
import { CSV_MAX_BYTES } from '@/modules/catalog/lib/csv'
import { koboToNairaText, nairaTextToKobo, parseWholeCount } from '@/modules/catalog/lib/money'
import { sortProducts, type CatalogSort } from '@/modules/catalog/lib/product-status'
import { exportCsv, isVariantProduct, type Staged } from '@/modules/catalog/lib/staged-changes'
import type { Product } from '@/modules/catalog/types'
import { useBulkApply } from '../hooks/use-bulk-apply'
import { BulkReviewDialog, ImportDialog, SetStockDialog } from './bulk-dialogs'

/**
 * Desktop bulk editor. Edits are staged locally (nothing is written until "Save"), reviewed, and
 * then applied one product at a time. Rows are matched by product ID.
 */
export function BulkCatalogue({ onExit }: { onExit: () => void }) {
  const account = useVendorAccount()
  const { data, isLoading, error, refetch, isFetching } = useCatalog()
  const products = useMemo(() => data?.products ?? [], [data])
  const [staged, setStaged] = useState<Staged>({})
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<CatalogSort>('name')
  const [descending, setDescending] = useState(false)
  const [dialog, setDialog] = useState<null | 'review' | 'import' | 'stock'>(null)
  const [imported, setImported] = useState<{ name: string; result: ImportResult } | null>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const apply = useBulkApply(staged, setStaged)
  const fileRef = useRef<HTMLInputElement>(null)

  const dirtyCount = Object.keys(staged).length
  useEffect(() => {
    if (dirtyCount === 0) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirtyCount])

  const needle = query.trim().toLowerCase()
  const rows = sortProducts(products.filter((p) => !needle || p.name.toLowerCase().includes(needle)), sort, descending)
  const readOnly = account.isReadOnly

  function patch(id: string, mutate: (c: Staged[string]) => Staged[string]) {
    setStaged((s) => {
      const next = mutate({ ...(s[id] ?? {}) })
      const { [id]: _drop, ...rest } = s
      void _drop
      return Object.keys(next).length > 0 ? { ...rest, [id]: next } : rest
    })
  }
  const setPrice = (p: Product, text: string) =>
    patch(p.id, (c) => {
      if (nairaTextToKobo(text) === p.price_kobo) delete c.price
      else c.price = text
      return c
    })
  const setStock = (p: Product, text: string) =>
    patch(p.id, (c) => {
      if (parseWholeCount(text) === p.stock_qty) delete c.stock
      else c.stock = text
      return c
    })
  const setActive = (p: Product, active: boolean) =>
    patch(p.id, (c) => {
      if (active === p.available) delete c.active
      else c.active = active
      return c
    })

  const chosen = products.filter((p) => selected.has(p.id))
  const allVisibleSelected = rows.length > 0 && rows.every((p) => selected.has(p.id))
  const leave = () => (dirtyCount > 0 ? setConfirmDiscard(true) : onExit())

  function exportFile() {
    const target = chosen.length > 0 ? chosen : products
    const url = URL.createObjectURL(new Blob([exportCsv(target)], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'avdan-catalogue.csv'
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`Exported ${target.length} ${target.length === 1 ? 'product' : 'products'}`)
  }

  async function readFile(file: File | undefined) {
    if (!file) return
    if (file.size > CSV_MAX_BYTES) {
      setImported({ name: file.name, result: { staged: {}, errors: [{ row: 0, field: 'file', reason: 'This file is too large. Export the catalogue again and import in smaller parts.' }], unchangedRows: 0, changedRows: 0 } })
      return
    }
    setImported({ name: file.name, result: validateImport(await file.text(), products) })
  }

  if (isLoading) return <Skeleton className="h-96 rounded-2xl" aria-busy="true" aria-label="Loading the catalogue" />
  if (error) return <InlineError message="Could not load your catalogue." onRetry={() => void refetch()} retrying={isFetching} />
  if (products.length === 0) return <EmptyState art="store" title="Add your first product" message="Bulk editing starts once you have products." action={{ label: 'Back to inventory', onClick: onExit }} />

  const headBtn = (key: CatalogSort, label: string) => (
    <button
      type="button"
      className="min-h-11 text-left font-bold hover:text-primary"
      onClick={() => (key === sort ? setDescending((d) => !d) : (setSort(key), setDescending(false)))}
      aria-label={`Sort by ${label}`}
    >
      {label}
      {sort === key && <span aria-hidden>{descending ? ' ↓' : ' ↑'}</span>}
    </button>
  )
  const GRID = 'grid grid-cols-[2.5rem_minmax(0,2fr)_1fr_1fr_6rem_8rem] items-center gap-3 px-4'

  return (
    <div className="space-y-4">
      <PageHeader
        title="Bulk catalogue"
        description="Edit rows, or import a catalogue CSV. Each product saves separately."
        actions={
          <>
            <Button variant="outline" className="min-h-11" disabled={readOnly} onClick={() => { setImported(null); setDialog('import') }}>
              <Upload className="mr-2 h-4 w-4" aria-hidden /> Import CSV
            </Button>
            <Button variant="outline" className="min-h-11" onClick={exportFile}>
              <Download className="mr-2 h-4 w-4" aria-hidden /> Export CSV
            </Button>
          </>
        }
      />
      {readOnly && <Notice tone="gold">Your store is suspended, so changes cannot be saved.</Notice>}
      <Notice tone="blue">Price changes need approval and hide the product until it is approved. Products with sizes or colours are edited in the product editor and per-option stock.</Notice>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-0 max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" className="h-11 pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search the catalogue" aria-label="Search the catalogue" />
        </div>
        <button type="button" className="min-h-11 text-sm font-medium text-primary" onClick={leave}>
          ← Back to inventory
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4" role="toolbar" aria-label="Bulk actions">
        <div className="flex flex-wrap items-center gap-2">
          <b className="tnum">{selected.size} selected</b>
          <Button variant="outline" className="min-h-11" disabled={selected.size === 0 || readOnly} onClick={() => chosen.forEach((p) => setActive(p, true))}>Set active</Button>
          <Button variant="outline" className="min-h-11" disabled={selected.size === 0 || readOnly} onClick={() => chosen.forEach((p) => setActive(p, false))}>Hide</Button>
          <Button variant="outline" className="min-h-11" disabled={selected.size === 0 || readOnly} onClick={() => setDialog('stock')}>Set stock</Button>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" className="min-h-11" disabled={dirtyCount === 0} onClick={() => setConfirmDiscard(true)}>Discard</Button>
          <Button className="min-h-11" disabled={dirtyCount === 0 || readOnly} onClick={() => { apply.reset(); setDialog('review') }}>
            Review changes ({dirtyCount})
          </Button>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-border bg-card" aria-label="Catalogue grid">
        <div className={cn(GRID, 'border-b border-border bg-secondary/50 text-sm')}>
          <input
            type="checkbox"
            className="h-5 w-5"
            aria-label="Select all shown products"
            checked={allVisibleSelected}
            onChange={() => setSelected((s) => { const n = new Set(s); rows.forEach((p) => { if (allVisibleSelected) n.delete(p.id); else n.add(p.id) }); return n })}
          />
          {headBtn('name', 'Name')}
          {headBtn('price', 'Price (₦)')}
          {headBtn('stock', 'Stock')}
          <b>Active</b>
          <b>Review</b>
        </div>
        {rows.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted-foreground">No products match this search.</p>}
        <ul>
          {rows.map((p) => {
            const c = staged[p.id]
            const variant = isVariantProduct(p)
            const priceText = c?.price ?? koboToNairaText(p.price_kobo)
            const stockText = c?.stock ?? String(p.stock_qty)
            const priceBad = c?.price !== undefined && nairaTextToKobo(c.price) === null
            const stockBad = c?.stock !== undefined && parseWholeCount(c.stock) === null
            const priceKobo = c?.price !== undefined ? nairaTextToKobo(c.price) : null
            return (
              <li key={p.id} className={cn(GRID, 'border-b border-border py-2 last:border-b-0', c && 'bg-info-muted/50')}>
                <input
                  type="checkbox"
                  className="h-5 w-5"
                  aria-label={`Select ${p.name}`}
                  checked={selected.has(p.id)}
                  onChange={() => setSelected((s) => { const n = new Set(s); if (n.has(p.id)) n.delete(p.id); else n.add(p.id); return n })}
                />
                <div className="flex min-w-0 items-center gap-3">
                  <ProductPhoto product={p} className="h-10 w-10 rounded-lg" />
                  <div className="min-w-0">
                    <b className="block truncate">{p.name}</b>
                    <small className="block truncate text-muted-foreground" title={p.id}>ID {p.id.slice(0, 8)}</small>
                  </div>
                </div>
                {variant ? (
                  <>
                    <span className="tnum">From {formatNaira(p.price_kobo)}</span>
                    <a
                      className="text-sm text-primary underline"
                      href={`${ROUTES.products}?editor=${encodeURIComponent(p.id)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Opens the product editor in a new tab so your staged edits stay here"
                    >
                      {p.stock_qty} · Variants (new tab)
                    </a>
                  </>
                ) : (
                  <>
                    <Input className="h-11" inputMode="decimal" aria-label={`${p.name} price in naira`} aria-invalid={priceBad} value={priceText} disabled={readOnly} onChange={(e) => setPrice(p, e.target.value)} />
                    <Input className="h-11" inputMode="numeric" aria-label={`${p.name} stock`} aria-invalid={stockBad} value={stockText} disabled={readOnly} onChange={(e) => setStock(p, e.target.value)} />
                  </>
                )}
                <Switch checked={c?.active ?? p.available} disabled={readOnly} onCheckedChange={(v) => setActive(p, v)} aria-label={`Availability of ${p.name}`} />
                <div className="flex flex-wrap gap-1">
                  {priceBad || stockBad ? (
                    <StatusPill tone="red">Invalid</StatusPill>
                  ) : priceKobo !== null && priceKobo !== p.price_kobo && p.approval_status !== 'PENDING' ? (
                    <StatusPill tone="amber">Re-approval</StatusPill>
                  ) : c ? (
                    <StatusPill tone="blue">Edited</StatusPill>
                  ) : (
                    <StatusPill tone={p.approval_status === 'APPROVED' ? 'neutral' : p.approval_status === 'REJECTED' ? 'red' : 'blue'}>
                      {p.approval_status === 'PENDING' ? 'Awaiting' : p.approval_status === 'REJECTED' ? 'Rejected' : 'Approved'}
                    </StatusPill>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <input ref={fileRef} type="file" accept=".csv,text/csv" className="sr-only" aria-hidden tabIndex={-1} onChange={(e) => { void readFile(e.target.files?.[0]); e.target.value = '' }} />

      <ImportDialog
        open={dialog === 'import'}
        onClose={() => setDialog(null)}
        imported={imported}
        onChoose={() => fileRef.current?.click()}
        onExport={exportFile}
        onLoad={() => {
          if (!imported || imported.result.errors.length > 0) return
          setStaged((s) => ({ ...s, ...imported.result.staged }))
          setDialog(null)
          toast.success(`${imported.result.changedRows} ${imported.result.changedRows === 1 ? 'product' : 'products'} loaded into the editor`)
        }}
      />
      <SetStockDialog
        open={dialog === 'stock'}
        skipped={chosen.filter(isVariantProduct).length}
        onClose={() => setDialog(null)}
        onApply={(n) => {
          chosen.filter((p) => !isVariantProduct(p)).forEach((p) => setStock(p, String(n)))
          setDialog(null)
        }}
      />
      <BulkReviewDialog
        open={dialog === 'review'}
        onClose={() => setDialog(null)}
        products={products}
        staged={staged}
        run={apply.run}
        onSave={() => void apply.start()}
        onDone={() => { setDialog(null); apply.reset() }}
      />

      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title="Discard edits?"
        description={`Your ${dirtyCount} unsaved catalogue ${dirtyCount === 1 ? 'change' : 'changes'} will be lost.`}
        confirmLabel="Discard"
        destructive
        onConfirm={() => {
          setStaged({})
          setConfirmDiscard(false)
          onExit()
        }}
      />
    </div>
  )
}
