'use client'

import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { useRouter } from 'next/navigation'
import {
  Button,
  FilterBar,
  FilterSelect,
  PageHeader,
  RecordStatusPill,
  RecordTable,
  SearchInput,
  formatNaira,
  type RecordColumn,
} from '@avdan/ui'
import { ReadOnlyNotice } from '@/components/common/read-only-notice'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { useCan } from '@/modules/auth/hooks/use-session'
import { useAdminProducts } from '../hooks/use-admin-products'
import { useProductCounts } from '../hooks/use-product-counts'
import { PRODUCT_STATUS_LABELS } from '../status'
import type { AdminProduct } from '../types'
import { listedOption } from './option-pricing'
import { ProductEditor } from './product-editor'
import { ProductPhoto } from './product-photo'
import { RejectProductDialog } from './reject-product-dialog'

const STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Awaiting approval' },
  { value: 'APPROVED', label: 'Live' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: '__all__', label: 'All' },
]

interface ProductsPageProps {
  /** Show only this vendor's products (the page reached by clicking a vendor). */
  vendorId?: string
  vendorName?: string
  /** No page padding or heading: the list sits inside the landing page's "Awaiting approval" tab. */
  embedded?: boolean
  /** Tells the landing page to get out of the way while one product is open. */
  onReviewingChange?: (reviewing: boolean) => void
}

export function ProductsPage({ vendorId, vendorName, embedded = false, onReviewingChange }: ProductsPageProps = {}) {
  const router = useRouter()
  const isAdmin = useCan('products:edit')
  const [page, setPage] = useState(1)
  // A vendor's own page opens on everything they have; the all-vendors queue opens on what is waiting.
  const [status, setStatus] = useState(vendorId ? '__all__' : 'PENDING')
  const [query, setQuery] = useState('')
  // Wait for a short pause in typing before asking the server, so each keystroke isn't a request.
  const [search, setSearch] = useState('')
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(query.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [query])
  const [selected, setSelected] = useState<AdminProduct | null>(null)
  const [rejecting, setRejecting] = useState<AdminProduct | null>(null)

  // The open product has its own history entry, so the browser's Back returns to the list.
  useEffect(() => {
    const onPop = () => {
      setSelected(null)
      onReviewingChange?.(false)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [onReviewingChange])

  function openProduct(product: AdminProduct) {
    window.history.pushState(null, '', `?review=${product.id}`)
    setSelected(product)
    onReviewingChange?.(true)
  }

  const params: Record<string, string> = { page: String(page), page_size: '20' }
  if (status !== '__all__') params.approval_status = status
  if (search) params.search = search
  if (vendorId) params.vendor_id = vendorId

  const { data: productCounts } = useProductCounts(vendorId)
  const { data, isLoading, isError, refetch } = useAdminProducts(params)

  const products = data?.items ?? []
  const total = data?.total ?? 0
  const pageSize = data?.page_size || 20

  const columns: RecordColumn<AdminProduct>[] = [
    {
      key: 'name',
      header: 'Product',
      primary: true,
      cell: (row) => (
        <div className="flex items-center gap-3">
          <ProductPhoto url={row.image_urls[0]} alt="" className="h-11 w-11" />
          <div className="min-w-0">
            <p className="font-bold">{row.name}</p>
            <p className="text-xs text-muted-foreground">{row.category_name ?? 'No category'}</p>
          </div>
        </div>
      ),
    },
    { key: 'vendor', header: 'Vendor', cell: (row) => row.vendor_name },
    {
      key: 'vendor_price',
      header: 'Vendor price',
      align: 'right',
      cell: (row) => {
        // Sizes priced by hand: the cheapest to customers need not be the cheapest to us.
        const size = row.approval_status === 'APPROVED' ? listedOption(row) : null
        return size ? (
          <>
            {formatNaira(size.vendor)}
            <span className="block text-xs text-muted-foreground">for {size.label}</span>
          </>
        ) : (
          formatNaira(row.vendor_price_kobo)
        )
      },
    },
    {
      key: 'price',
      header: 'Shown price',
      align: 'right',
      cell: (row) =>
        row.approval_status === 'APPROVED' ? (
          <span className="inline-flex flex-wrap justify-end gap-x-1 font-bold [&>span]:whitespace-nowrap">
            <span>{formatNaira(row.price_kobo)}</span>
            {row.compare_at_price_kobo ? (
              <span className="text-xs font-normal text-muted-foreground line-through">
                {formatNaira(row.compare_at_price_kobo)}
              </span>
            ) : null}
          </span>
        ) : (
          <span className="text-muted-foreground">Not set</span>
        ),
    },
    {
      key: 'gain',
      header: 'Platform gain',
      align: 'right',
      cell: (row) =>
        row.approval_status === 'APPROVED' ? (
          <span className="text-success">{formatNaira(row.markup_kobo)}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (row) => (
        <div>
          <RecordStatusPill status={row.approval_status} label={PRODUCT_STATUS_LABELS[row.approval_status]} />
          {row.approval_status === 'REJECTED' && row.rejection_reason && (
            <p className="mt-1 max-w-48 text-xs text-muted-foreground">{row.rejection_reason}</p>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      actions: true,
      cell: (row) => (
        <>
          <Button size="sm" variant={isAdmin ? 'default' : 'outline'} className="min-h-11" onClick={() => openProduct(row)}>
            {!isAdmin ? 'View' : row.approval_status === 'APPROVED' ? 'Edit' : 'Review'}
          </Button>
          {isAdmin && row.approval_status !== 'REJECTED' && (
            <Button size="sm" variant="outline" className="min-h-11" onClick={() => setRejecting(row)}>
              Reject
            </Button>
          )}
        </>
      ),
    },
  ]

  const list = (
    <>
      {!embedded && (
        <>
          <div>
            {vendorId && (
              <Button variant="ghost" className="-ml-3 min-h-11 text-info" onClick={() => router.push('/products')}>
                <ArrowLeft className="mr-1.5 h-4 w-4" /> All vendors
              </Button>
            )}
            <PageHeader
              className="mb-0"
              title={vendorName ? `${vendorName} · Products` : 'Products'}
              description="Set the price customers see; the difference from the vendor's price is the platform's gain."
            />
          </div>
          <ReadOnlyNotice permission="products:edit" />
        </>
      )}

      <FilterBar>
        <SearchInput value={query} onChange={setQuery} placeholder="Search by product or vendor name" label="Search products" />
        <FilterSelect
          label="Product status"
          value={status}
          onChange={(v) => {
            setStatus(v)
            setPage(1)
          }}
          options={STATUS_OPTIONS.map((o) => ({
            value: o.value,
            label: productCounts ? `${o.label} (${productCounts[o.value] ?? 0})` : o.label,
          }))}
        />
      </FilterBar>

      <RecordTable
        label="Product listings"
        columns={columns}
        rows={products}
        rowKey={(row) => row.id}
        onRowClick={openProduct}
        loading={isLoading}
        error={isError && "Couldn't load products."}
        onRetry={() => void refetch()}
        filtered={search !== ''}
        onClearFilters={() => setQuery('')}
        empty={
          status === 'PENDING'
            ? { title: 'Nothing is waiting for approval', message: 'New and resubmitted products will appear here.' }
            : { title: 'No products found', message: 'Nothing has this status.' }
        }
        pagination={{
          page,
          pages: Math.ceil(total / pageSize),
          total,
          pageSize,
          noun: 'products',
          onPageChange: setPage,
        }}
      />

      <RejectProductDialog product={rejecting} onClose={() => setRejecting(null)} />
    </>
  )

  const content = selected ? (
    <ProductEditor key={selected.id} product={selected} onBack={() => window.history.back()} onChanged={setSelected} />
  ) : (
    list
  )

  return embedded ? content : <PageWrapper>{content}</PageWrapper>
}
