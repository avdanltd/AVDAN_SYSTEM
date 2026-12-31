'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Button,
  FilterBar,
  FilterTabs,
  InlineError,
  PageHeader,
  RecordTable,
  SearchInput,
  StatCard,
  type RecordColumn,
} from '@avdan/ui'
import { ReadOnlyNotice } from '@/components/common/read-only-notice'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { ROUTES } from '@/config/routes'
import { useProductCounts } from '../hooks/use-product-counts'
import { useProductVendors } from '../hooks/use-product-vendors'
import type { ProductVendorSummary } from '../types'
import { ProductPhoto } from './product-photo'
import { ProductsPage } from './products-page'

/**
 * Products start from the vendor, not one endless list: each vendor with how many products are
 * live, waiting and rejected (vendors with something waiting first). Click one to review that
 * vendor's catalogue. "Awaiting approval" keeps the old all-vendors queue for working through
 * what is new, whoever it belongs to.
 */
export function ProductsLandingPage() {
  const router = useRouter()
  const [tab, setTab] = useState<'vendors' | 'queue'>('vendors')
  const [reviewing, setReviewing] = useState(false)
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(query.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [query])

  const params: Record<string, string> = { page: String(page), page_size: '20' }
  if (search) params.search = search
  const { data, isLoading, isError, refetch } = useProductVendors(params)
  const counts = useProductCounts()
  const total = data?.total ?? 0
  const pageSize = data?.page_size || 20
  // A figure that failed to load shows a dash, never a zero.
  const count = (key: string) => (counts.data ? (counts.data[key] ?? 0).toLocaleString('en-NG') : '—')

  const openVendor = (row: ProductVendorSummary) => router.push(ROUTES.productsOfVendor(row.vendor_id))

  const columns: RecordColumn<ProductVendorSummary>[] = [
    {
      key: 'vendor',
      header: 'Vendor',
      primary: true,
      cell: (row) => (
        <div className="flex items-center gap-3">
          {row.logo_url ? (
            <ProductPhoto url={row.logo_url} alt="" className="h-10 w-10" />
          ) : (
            <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-info-muted text-xs font-bold text-info">
              {row.name.slice(0, 2).toUpperCase()}
            </span>
          )}
          <span className="font-bold">{row.name}</span>
        </div>
      ),
    },
    { key: 'total', header: 'Products', align: 'right', cell: (row) => row.total },
    { key: 'live', header: 'Live', align: 'right', cell: (row) => <span className="text-success">{row.live}</span> },
    {
      key: 'pending',
      header: 'Awaiting approval',
      align: 'right',
      cell: (row) =>
        row.pending > 0 ? (
          <span className="rounded-full bg-warning-muted px-2.5 py-0.5 text-xs font-bold text-warning">{row.pending} waiting</span>
        ) : (
          <span className="text-muted-foreground">0</span>
        ),
    },
    { key: 'rejected', header: 'Rejected', align: 'right', cell: (row) => <span className="text-muted-foreground">{row.rejected}</span> },
    {
      key: 'actions',
      header: 'Actions',
      actions: true,
      cell: (row) => (
        <Button size="sm" variant="outline" className="min-h-11" onClick={() => openVendor(row)}>
          View products
        </Button>
      ),
    },
  ]

  return (
    <PageWrapper>
      {!reviewing && (
        <>
          <PageHeader className="mb-0" title="Products" description="Review listings, confirm pricing and manage product visibility." />
          <ReadOnlyNotice permission="products:edit" />
          {counts.isError && <InlineError message="Couldn't load product totals." onRetry={() => void counts.refetch()} />}
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard label="All products" value={count('__all__')} hint="Across vendors" loading={counts.isLoading} />
            <StatCard label="Awaiting approval" value={count('PENDING')} hint="Requires review" loading={counts.isLoading} />
            <StatCard label="Live products" value={count('APPROVED')} hint="Available in the marketplace" loading={counts.isLoading} />
          </div>
          <FilterTabs
            label="Products view"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'vendors', label: 'By vendor' },
              { value: 'queue', label: 'Awaiting approval', count: counts.data ? (counts.data.PENDING ?? 0) : undefined },
            ]}
          />
        </>
      )}

      {tab === 'queue' ? (
        <ProductsPage embedded onReviewingChange={setReviewing} />
      ) : (
        <>
          <FilterBar>
            <SearchInput value={query} onChange={setQuery} placeholder="Search vendors" />
          </FilterBar>
          <RecordTable
            label="Products by vendor"
            columns={columns}
            rows={data?.items ?? []}
            rowKey={(row) => row.vendor_id}
            onRowClick={openVendor}
            loading={isLoading}
            error={isError && "Couldn't load vendors."}
            onRetry={() => void refetch()}
            filtered={search !== ''}
            onClearFilters={() => setQuery('')}
            empty={{ title: 'No products yet', message: 'No vendor has listed a product.' }}
            pagination={{ page, pages: Math.ceil(total / pageSize), total, pageSize, noun: 'vendors', onPageChange: setPage }}
          />
        </>
      )}
    </PageWrapper>
  )
}
