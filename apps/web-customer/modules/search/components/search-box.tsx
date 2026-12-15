'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Clock, Search, Store } from 'lucide-react'

import { cn } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { useSearch } from '../hooks/use-search'
import { usePopularSearches } from '../hooks/use-popular-searches'

const RECENT_KEY = 'avdan_recent_searches'
const MAX_RECENT = 5

function readRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY)
    const list: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string').slice(0, MAX_RECENT) : []
  } catch {
    return []
  }
}

function saveRecent(term: string) {
  try {
    const next = [term, ...readRecent().filter((t) => t.toLowerCase() !== term.toLowerCase())].slice(0, MAX_RECENT)
    localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {
    // Private mode or full storage: recent searches are a convenience, never required.
  }
}

function naira(kobo: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(kobo / 100)
}

/** Header search with live product and store matches, plus this browser's recent searches. */
export function SearchBox({ className }: { className?: string }) {
  const router = useRouter()
  const wrapRef = useRef<HTMLFormElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [recent, setRecent] = useState<string[]>([])

  const term = query.trim()
  const { data, isFetching } = useSearch(term, 'all')
  const products = (data?.products ?? []).slice(0, 4)
  const vendors = (data?.vendors ?? []).slice(0, 3)
  const typed = term.length >= 2
  const popular = usePopularSearches()

  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  function go(value: string) {
    const q = value.trim()
    if (!q) return
    saveRecent(q)
    setOpen(false)
    router.push(`${ROUTES.search}?q=${encodeURIComponent(q)}&type=products`)
  }

  function done() {
    if (term) saveRecent(term)
    setOpen(false)
  }

  const rowClass =
    'flex min-h-12 w-full items-center gap-3 rounded-[10px] px-2.5 py-1.5 text-left text-[0.9375rem] text-foreground transition-colors hover:bg-accent'

  return (
    <form
      ref={wrapRef}
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        go(query)
      }}
      className={cn(
        'relative flex h-12 min-w-0 flex-1 items-center rounded-[13px] border border-border bg-secondary p-1 focus-within:border-info focus-within:ring-[3px] focus-within:ring-accent',
        className,
      )}
    >
      <input
        type="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
        }}
        onFocus={() => {
          setRecent(readRecent())
          setOpen(true)
        }}
        placeholder="Search products and stores"
        aria-label="Search for products and stores"
        aria-controls="search-suggestions"
        aria-expanded={open}
        autoComplete="off"
        className="h-full min-w-0 flex-1 bg-transparent px-3.5 text-[0.96rem] text-foreground outline-none focus-visible:outline-none placeholder:text-muted-foreground"
      />
      <button
        type="submit"
        aria-label="Search"
        className="grid h-full w-11 shrink-0 place-items-center rounded-[9px] bg-primary text-primary-foreground transition-colors hover:brightness-90 sm:w-[52px]"
      >
        <Search className="h-5 w-5" />
      </button>

      {open && (typed || recent.length > 0 || popular.length > 0) && (
        <div
          id="search-suggestions"
          className="absolute left-0 top-[calc(100%+8px)] z-50 flex max-h-[min(70dvh,640px)] w-full flex-col overflow-auto rounded-2xl border border-border bg-background p-2.5 shadow-[var(--shadow-modal)]"
        >
          {!typed && (
            <>
              {recent.length > 0 && (
                <>
                  <p className="px-2.5 py-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    Recent searches
                  </p>
                  {recent.map((r) => (
                    <button key={r} type="button" onClick={() => go(r)} className={rowClass}>
                      <Clock className="h-[18px] w-[18px] text-muted-foreground" />
                      {r}
                    </button>
                  ))}
                </>
              )}
              {popular.length > 0 && (
                <>
                  <p className="px-2.5 py-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    Popular searches
                  </p>
                  {popular.map((r) => (
                    <button key={r} type="button" onClick={() => go(r)} className={rowClass}>
                      <Search className="h-[18px] w-[18px] text-muted-foreground" />
                      {r}
                    </button>
                  ))}
                </>
              )}
            </>
          )}

          {typed && (
            <>
              <button type="submit" className={cn(rowClass, 'font-bold')}>
                <Search className="h-[18px] w-[18px] text-muted-foreground" />
                Search for “{term}”
              </button>

              {isFetching && products.length === 0 && vendors.length === 0 && (
                <p className="px-2.5 py-3 text-sm text-muted-foreground">Searching…</p>
              )}

              {products.length > 0 && (
                <>
                  <p className="px-2.5 pb-1 pt-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    Products
                  </p>
                  {products.map((p) => (
                    <Link key={p.id} href={ROUTES.product(p.id)} onClick={done} className={rowClass}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.image_urls?.[0] ?? '/logo.png'}
                        alt=""
                        className="h-10 w-10 shrink-0 rounded-lg bg-secondary object-cover"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{p.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">{p.vendor_name}</span>
                      </span>
                      <span className="shrink-0 text-sm font-bold">{naira(p.price_kobo)}</span>
                    </Link>
                  ))}
                </>
              )}

              {vendors.length > 0 && (
                <>
                  <p className="px-2.5 pb-1 pt-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    Stores
                  </p>
                  {vendors.map((v) => (
                    <Link key={v.id} href={ROUTES.vendor(v.slug)} onClick={done} className={rowClass}>
                      <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-accent text-accent-foreground">
                        {v.logo_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={v.logo_url} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <Store className="h-5 w-5" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{v.name}</span>
                        {(v.city || v.state) && (
                          <span className="block truncate text-xs text-muted-foreground">
                            {[v.city, v.state].filter(Boolean).join(', ')}
                          </span>
                        )}
                      </span>
                    </Link>
                  ))}
                </>
              )}

              {!isFetching && products.length === 0 && vendors.length === 0 && (
                <p className="px-2.5 py-3 text-sm text-muted-foreground">
                  No matches yet. Try a different word or check the spelling.
                </p>
              )}
            </>
          )}
        </div>
      )}
    </form>
  )
}
