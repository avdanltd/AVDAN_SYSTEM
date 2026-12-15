'use client'

import { useRef, useState } from 'react'
import { ChevronRight, Clock, Search, Store } from 'lucide-react'
import { Button, ConfirmDialog, Input, Label, Skeleton, Textarea, cn } from '@avdan/ui'
import type { BusinessSuggestion } from '@avdan/types'

import { useBranchActions, useBusinessSuggestions, useDebounced, useMyBusiness } from '../hooks/use-branches'
import { EmptyState, Notice, PageHeader } from '@/components/ui-vendor'

type Pick = { kind: 'business' | 'vendor' | 'brand'; id?: string; name: string }

const NOTE_MAX = 1000

/**
 * "Is your store a branch of a business?" Each branch stays its own store (own login, products,
 * orders and money); AVDAN links them so customers discover one brand. Every request is reviewed
 * by AVDAN before anything changes.
 */
export function BranchesPage() {
  const { data, isLoading, isError, refetch } = useMyBusiness()
  const { request, cancel, leave } = useBranchActions()
  const [leaveOpen, setLeaveOpen] = useState(false)

  let content
  if (isLoading) {
    content = (
      <div className="space-y-3 rounded-2xl border border-border p-5" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    )
  } else if (isError || !data) {
    content = (
      <EmptyState
        art="error"
        title="We could not load your branch details"
        message="There was a problem reaching AVDAN. Please try again."
        action={{ label: 'Retry', onClick: () => void refetch() }}
      />
    )
  } else if (data.business) {
    const { business } = data
    content = (
      <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6" aria-labelledby="branch-linked">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="branch-linked" className="text-xl font-bold text-foreground">{business.name}</h2>
          <span className="rounded-full bg-success-muted px-2.5 py-1 text-xs font-bold text-foreground">Linked</span>
        </div>
        <p className="text-sm text-muted-foreground">You are a branch of {business.name}.</p>
        <ul className="divide-y divide-border rounded-xl border border-border">
          {business.branches.map((b) => (
            <li key={b.vendor_id} className="flex items-center gap-3 p-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary" aria-hidden>
                <Store className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className={cn('truncate text-sm text-foreground', b.is_you ? 'font-bold' : 'font-medium')}>
                  {b.name}
                  {b.is_you && ' (this store)'}
                </p>
                <p className="truncate text-xs text-muted-foreground">{b.place || 'Location not set'}</p>
              </div>
            </li>
          ))}
        </ul>
        {leave.isError && <Notice tone="red" urgent>Could not leave the business. {leave.error.message}</Notice>}
        <Button type="button" variant="outline" className="min-h-11 border-destructive/50 text-destructive hover:bg-destructive/10" onClick={() => setLeaveOpen(true)}>
          Leave business
        </Button>
      </section>
    )
  } else if (data.request?.status === 'pending') {
    content = (
      <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6" aria-labelledby="branch-pending">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="branch-pending" className="text-xl font-bold text-foreground">{data.request.target_name}</h2>
          <span className="inline-flex items-center gap-1 rounded-full bg-warning-muted px-2.5 py-1 text-xs font-bold text-foreground">
            <Clock className="h-3.5 w-3.5" aria-hidden /> Pending
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          AVDAN is reviewing your request to join this business. You may be asked for proof, so keep an eye on your messages.
        </p>
        {data.request.note && (
          <p className="rounded-xl bg-muted/60 p-3 text-sm text-foreground">
            <span className="font-bold">Your note: </span>
            {data.request.note}
          </p>
        )}
        {cancel.isError && <Notice tone="red" urgent>Could not cancel the request. {cancel.error.message}</Notice>}
        <Button type="button" variant="outline" className="min-h-11" onClick={() => cancel.mutate()} disabled={cancel.isPending}>
          {cancel.isPending ? 'Cancelling…' : 'Cancel request'}
        </Button>
      </section>
    )
  } else {
    content = (
      <LinkForm
        rejection={data.request?.status === 'rejected' ? (data.request.reason ?? 'No reason was given.') : null}
        submitting={request.isPending}
        error={request.isError ? request.error.message : null}
        onSubmit={(payload, onDone) => request.mutate(payload, { onSuccess: onDone })}
      />
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader className="mb-0" title="Branches" description="Link your store to the business it belongs to, if it has other stores on AVDAN." />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        {content}
        <aside className="space-y-2 rounded-2xl border border-border bg-card p-5 shadow-card">
          <h2 className="text-lg font-bold text-foreground">One brand, separate stores</h2>
          <p className="text-sm text-muted-foreground">
            Customers can discover nearby branches together. Each store keeps its own sign-in, products, orders and earnings.
            AVDAN reviews every link request.
          </p>
        </aside>
      </div>

      <ConfirmDialog
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        title="Leave this business?"
        description="Your store will show to customers on its own again. Your products, orders and money are not affected, and the other branches stay linked."
        confirmLabel="Leave business"
        destructive
        loading={leave.isPending}
        onConfirm={() => leave.mutate(undefined, { onSuccess: () => setLeaveOpen(false), onError: () => setLeaveOpen(false) })}
      />
    </div>
  )
}

function LinkForm({
  rejection,
  submitting,
  error,
  onSubmit,
}: {
  rejection: string | null
  submitting: boolean
  error: string | null
  onSubmit: (payload: { business_id?: string; vendor_id?: string; brand_name?: string; note?: string }, onDone: () => void) => void
}) {
  const [q, setQ] = useState('')
  const [pick, setPick] = useState<Pick | null>(null)
  const [brand, setBrand] = useState('')
  const [unlisted, setUnlisted] = useState(false)
  const [note, setNote] = useState('')
  const term = useDebounced(q)
  const suggestions = useBusinessSuggestions(term)
  const listRef = useRef<HTMLUListElement>(null)
  const searching = q.trim().length >= 2 && (term.trim() !== q.trim() || suggestions.isFetching)

  const chosen: Pick | null = unlisted ? (brand.trim() ? { kind: 'brand', name: brand.trim() } : null) : pick

  function choose(s: BusinessSuggestion) {
    setPick({ kind: s.kind === 'vendor' ? 'vendor' : 'business', id: s.id, name: s.name })
  }

  function reset() {
    setPick(null)
    setUnlisted(false)
    setQ('')
    setBrand('')
    setNote('')
  }

  function send(e: React.FormEvent) {
    e.preventDefault()
    if (!chosen || submitting) return
    onSubmit(
      {
        ...(chosen.kind === 'business' ? { business_id: chosen.id } : {}),
        ...(chosen.kind === 'vendor' ? { vendor_id: chosen.id } : {}),
        ...(chosen.kind === 'brand' ? { brand_name: chosen.name } : {}),
        note: note.trim() || undefined,
      },
      reset,
    )
  }

  const stepKey = (e: React.KeyboardEvent<HTMLElement>) => {
    const items = Array.from(listRef.current?.querySelectorAll<HTMLElement>('button') ?? [])
    const i = items.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      items[Math.min(items.length - 1, i + 1)]?.focus()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (i <= 0) document.getElementById('branch-search')?.focus()
      else items[i - 1]?.focus()
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6" aria-labelledby="branch-link">
      <h2 id="branch-link" className="text-xl font-bold text-foreground">Link your store</h2>

      {rejection && (
        <Notice tone="gold">
          <span className="font-bold">Previous request declined.</span> {rejection} Add more detail in your note.
        </Notice>
      )}

      {pick || unlisted ? (
        <form onSubmit={send} className="space-y-4">
          {unlisted ? (
            <div className="space-y-1.5">
              <Label htmlFor="branch-brand">Business name</Label>
              <Input id="branch-brand" className="min-h-11" value={brand} maxLength={120} onChange={(e) => setBrand(e.target.value)} placeholder="Name of the business" disabled={submitting} autoFocus />
              <Button type="button" variant="link" className="min-h-11 px-0" onClick={() => setUnlisted(false)} disabled={submitting}>
                Back to search
              </Button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 p-3">
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Business</p>
                <p className="truncate text-sm font-bold text-foreground">{pick?.name}</p>
              </div>
              <Button type="button" variant="link" className="min-h-11" onClick={() => setPick(null)} disabled={submitting}>
                Change
              </Button>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="branch-note">Note to AVDAN (optional)</Label>
            <Textarea id="branch-note" rows={3} maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} disabled={submitting} placeholder="Tell us how your store is connected: who owns the business, other branch locations…" />
            <p className="text-xs text-muted-foreground">{note.length}/{NOTE_MAX}</p>
          </div>
          {error && <Notice tone="red" urgent>Could not send your request. {error}</Notice>}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" className="min-h-11" disabled={submitting || !chosen}>
              {submitting ? 'Sending…' : error ? 'Try again' : 'Send request'}
            </Button>
            <Button type="button" variant="outline" className="min-h-11" onClick={reset} disabled={submitting}>
              Start over
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="branch-search">Search by business name</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                id="branch-search"
                className="min-h-11 pl-9"
                value={q}
                autoComplete="off"
                placeholder="e.g. Bokku Mart"
                aria-controls="branch-results"
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === 'ArrowDown' && stepKey(e)}
              />
            </div>
          </div>

          <div id="branch-results" aria-live="polite">
            {q.trim().length < 2 ? (
              <p className="text-sm text-muted-foreground">Independent store? You can leave this section empty. Your store shows on its own.</p>
            ) : searching ? (
              <div className="space-y-2" aria-busy="true">
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-11 w-full" />
              </div>
            ) : suggestions.isError ? (
              <Notice tone="red" urgent action={<Button type="button" variant="outline" className="min-h-11" onClick={() => void suggestions.refetch()}>Retry</Button>}>
                We could not search right now.
              </Notice>
            ) : (suggestions.data ?? []).length === 0 ? (
              <Notice tone="blue">No businesses found. Try another name.</Notice>
            ) : (
              <ul ref={listRef} className="space-y-2" onKeyDown={stepKey}>
                {(suggestions.data ?? []).map((s) => (
                  <li key={`${s.kind}-${s.id}`}>
                    <button
                      type="button"
                      onClick={() => choose(s)}
                      className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-border px-3 py-2 text-left hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
                    >
                      <Store className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-foreground">{s.name}</span>
                        {s.detail && <span className="block truncate text-xs text-muted-foreground">{s.detail}</span>}
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Button type="button" variant="link" className="min-h-11 px-0" onClick={() => { setUnlisted(true); setBrand(q.trim()) }}>
            My business isn&apos;t listed
          </Button>
        </div>
      )}
    </section>
  )
}
