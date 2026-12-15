'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { Search } from 'lucide-react'

import { ROUTES } from '@/config/routes'
import { Crumbs, PageHead } from '@/components/common/page-head'
import { RemovableChip } from '@/components/common/chip'
import { FilterPill } from '@/components/common/filter-pill'
import { LocationFields } from '@/modules/products/components/product-filters'
import { ProductPagination } from '@/modules/products/components/product-pagination'
import { nearParams } from '@/modules/location/components/location-filter'
import { useVendors } from '../hooks/use-vendors'
import { VendorGrid } from './vendor-grid'

const LIMIT = 12

export function VendorsPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const page = Math.max(1, Number(searchParams.get('page') ?? '1'))
  const q = searchParams.get('q') ?? ''
  const state = searchParams.get('state') ?? undefined
  const lga = searchParams.get('lga') ?? undefined
  const near = searchParams.get('near') ?? undefined

  const [text, setText] = useState(q)
  useEffect(() => setText(q), [q])

  const setParams = useCallback(
    (patch: Record<string, string | undefined>, keepPage = false) => {
      const p = new URLSearchParams(searchParams.toString())
      for (const [k, v] of Object.entries(patch)) {
        if (v) p.set(k, v)
        else p.delete(k)
      }
      if (!keepPage) p.delete('page')
      const qs = p.toString()
      router.push(qs ? `${ROUTES.vendors}?${qs}` : ROUTES.vendors)
    },
    [searchParams, router],
  )

  // Typing searches after a short pause rather than on every key.
  useEffect(() => {
    if (text.trim() === q) return
    const t = setTimeout(() => setParams({ q: text.trim() || undefined }), 350)
    return () => clearTimeout(t)
  }, [text, q, setParams])

  const { data, isLoading, error } = useVendors({
    status: 'active',
    page: String(page),
    page_size: String(LIMIT),
    ...(q ? { search: q } : {}),
    ...(state ? { state } : {}),
    ...(lga ? { lga } : {}),
    ...nearParams(near),
  })

  const where = [state, lga].filter(Boolean).join(' · ') || (near ? 'Nearest first' : undefined)
  const active = Boolean(q || where)
  const totalPages = data ? Math.max(1, Math.ceil(data.total / LIMIT)) : 1

  return (
    <div>
      <Crumbs items={[{ label: 'Home', href: ROUTES.home }, { label: 'Explore stores' }]} />
      <PageHead title="Explore stores" />

      <div className="mb-6 flex flex-wrap items-center gap-2.5">
        <label className="relative min-w-0 flex-1 basis-64 lg:max-w-md">
          <span className="sr-only">Store name</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Search stores"
            className="h-11 w-full rounded-full border border-border bg-background pl-10 pr-4 text-[0.95rem] placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <FilterPill label="Location" value={where} panelClassName="w-80 max-sm:fixed max-sm:inset-x-4 max-sm:left-4 max-sm:w-auto">
          <LocationFields
            location={{
              state,
              lga,
              near,
              onChange: (patch) => setParams(patch as Record<string, string | undefined>),
            }}
          />
        </FilterPill>
        {active && (
          <button type="button" onClick={() => router.push(ROUTES.vendors)} className="min-h-11 px-2 text-[0.9375rem] font-bold text-info hover:underline hover:underline-offset-4">
            Clear all
          </button>
        )}
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <b className="mr-2 text-[0.95rem]" aria-live="polite">
          {data ? `${data.total.toLocaleString()} store${data.total === 1 ? '' : 's'}` : ''}
        </b>
        {q && <RemovableChip label={`“${q}”`} onRemove={() => setParams({ q: undefined })} />}
        {where && <RemovableChip label={where} onRemove={() => setParams({ state: undefined, lga: undefined, near: undefined })} />}
      </div>

      <VendorGrid vendors={data?.items} loading={isLoading} error={error} onBrowseAll={active ? () => router.push(ROUTES.vendors) : undefined} />

      <ProductPagination
        page={page}
        totalPages={totalPages}
        onPageChange={(p) => setParams({ page: p === 1 ? undefined : String(p) }, true)}
        total={data?.total}
        pageSize={LIMIT}
        noun="stores"
      />
    </div>
  )
}
