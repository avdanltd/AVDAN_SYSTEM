'use client'

import { useCallback } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Package, ShoppingBag } from 'lucide-react'
import { EmptyState, OrderStatusBadge, Skeleton, cn } from '@avdan/ui'
import { Crumbs, PageHead } from '@/components/common/page-head'
import { ProductPagination } from '@/modules/products/components/product-pagination'
import { ROUTES } from '@/config/routes'
import { useOrders } from '../hooks/use-orders'
import type { Order } from '../services/orders.service'

const ACTIVE = [
  'PENDING', 'PAID', 'VENDOR_ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP',
  'PICKED_UP', 'IN_TRANSIT_TO_HUB', 'ARRIVED_AT_HUB', 'AT_HUB', 'QA_IN_PROGRESS', 'QA_PASSED',
  'OUT_FOR_DELIVERY', 'VENDOR_REMEDIATION',
]
// DELIVERED and PAYMENT_RELEASE_PENDING both read as "done" to the buyer; escrow bookkeeping
// between the two is invisible to them.
const COMPLETED = ['DELIVERED', 'PAYMENT_RELEASE_PENDING', 'PAYMENT_RELEASED', 'COMPLETED']
const CANCELLED = ['CANCELLED', 'VENDOR_REJECTED', 'QA_FAILED', 'FAILED_DELIVERY']
const ISSUES = ['DISPUTED', 'DISPUTE_RESOLVED', 'REFUND_INITIATED']

const TABS = [
  { key: 'all', label: 'All', match: () => true },
  { key: 'active', label: 'Active', match: (s: string) => ACTIVE.includes(s) },
  { key: 'completed', label: 'Completed', match: (s: string) => COMPLETED.includes(s) },
  { key: 'cancelled', label: 'Cancelled', match: (s: string) => CANCELLED.includes(s) },
  { key: 'issues', label: 'Refunds & disputes', match: (s: string) => ISSUES.includes(s) },
] as const

const EMPTY: Record<string, string> = {
  all: 'You have not placed an order yet.',
  active: 'Orders on their way will appear here.',
  completed: 'Delivered orders will appear here.',
  cancelled: 'Cancelled and rejected orders appear here.',
  issues: 'Orders with a refund or dispute appear here.',
}

const LIMIT = 12

function formatPrice(kobo: number): string {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(kobo / 100)
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-NG', { year: 'numeric', month: 'short', day: 'numeric' })
}

function OrderCard({ order }: { order: Order }) {
  const first = order.items?.[0]
  const more = (order.items?.length ?? 0) - 1
  return (
    <article className="flex flex-col gap-3 rounded-[20px] border border-border bg-background p-5 transition-colors hover:border-info/50 max-sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <b className="font-mono text-[0.9rem]">#{order.id.slice(0, 8).toUpperCase()}</b>
        <OrderStatusBadge status={order.status} />
      </div>
      <Link href={ROUTES.order(order.id)} className="flex min-w-0 items-center gap-3.5 rounded-xl">
        <span className="relative grid h-[68px] w-[68px] shrink-0 place-items-center overflow-hidden rounded-xl bg-secondary text-muted-foreground/50">
          {first?.product_image_url ? <Image src={first.product_image_url} alt="" fill sizes="68px" className="object-cover" /> : <Package className="h-6 w-6" aria-hidden />}
        </span>
        <span className="min-w-0">
          <b className="block truncate">{order.vendor_name ?? 'Store order'}</b>
          {first && (
            <small className="block truncate text-muted-foreground">
              {first.product_name}
              {more > 0 ? ` + ${more} more` : ''}
            </small>
          )}
          <small className="block text-muted-foreground">{formatDate(order.created_at)}</small>
        </span>
      </Link>
      <div className="mt-auto flex items-baseline justify-between gap-2 border-t border-border pt-3">
        <b className="text-[1.15rem] tracking-[-0.02em]">{formatPrice(order.total_kobo + order.delivery_fee_kobo)}</b>
        <span className="flex items-center gap-1">
          {ACTIVE.includes(order.status) && order.status !== 'PENDING' && (
            <Link href={ROUTES.orderTrack(order.id)} className="inline-flex min-h-11 items-center px-2 font-bold text-info hover:underline hover:underline-offset-4">
              Track
            </Link>
          )}
          <Link href={ROUTES.order(order.id)} className="inline-flex min-h-11 items-center px-2 font-bold text-info hover:underline hover:underline-offset-4">
            View order
          </Link>
        </span>
      </div>
    </article>
  )
}

function CardSkeleton() {
  return (
    <div className="space-y-3 rounded-[20px] border border-border p-5">
      <Skeleton className="h-4 w-28" />
      <div className="flex gap-3.5">
        <Skeleton className="h-[68px] w-[68px] rounded-xl" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-28" />
        </div>
      </div>
      <Skeleton className="h-6 w-24" />
    </div>
  )
}

export function OrdersPage() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const tabKey = searchParams.get('tab') ?? 'all'
  const tab = TABS.find((t) => t.key === tabKey) ?? TABS[0]
  const page = Math.max(1, Number(searchParams.get('page')) || 1)

  const setParams = useCallback(
    (patch: Record<string, string | undefined>) => {
      const next = new URLSearchParams(searchParams.toString())
      for (const [k, v] of Object.entries(patch)) {
        if (v) next.set(k, v)
        else next.delete(k)
      }
      const qs = next.toString()
      router.push(qs ? `${pathname}?${qs}` : pathname)
    },
    [searchParams, router, pathname],
  )

  // One order per store, newest first. Grouped client-side so every tab shows its own count.
  const { data, isLoading, error } = useOrders({ page_size: '100' })
  const all = data?.items ?? []
  const filtered = all.filter((o) => tab.match(o.status))
  const totalPages = Math.max(1, Math.ceil(filtered.length / LIMIT))
  const shown = filtered.slice((page - 1) * LIMIT, page * LIMIT)

  return (
    <div>
      <Crumbs items={[{ label: 'Home', href: ROUTES.home }, { label: 'My orders' }]} />
      <PageHead title="My orders" intro="Track each store’s delivery separately." />

      <div role="tablist" aria-label="Order groups" className="mb-6 flex flex-wrap gap-2">
        {TABS.map((t) => {
          const count = t.key === 'all' ? 0 : all.filter((o) => t.match(o.status)).length
          const on = t.key === tab.key
          return (
            <button
              key={t.key}
              role="tab"
              aria-selected={on}
              type="button"
              onClick={() => setParams({ tab: t.key === 'all' ? undefined : t.key, page: undefined })}
              className={cn(
                'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-[0.95rem] font-bold transition-colors',
                on ? 'border-info bg-accent text-info' : 'border-border text-foreground hover:bg-secondary',
              )}
            >
              {t.label}
              {t.key === 'active' && count > 0 && <span className="rounded-full bg-info px-1.5 text-[0.72rem] leading-5 text-white">{count}</span>}
            </button>
          )
        })}
      </div>

      {error ? (
        <EmptyState
          icon={<Package className="h-10 w-10" />}
          title="Could not load your orders"
          description="Check your connection and try again."
          action={{ label: 'Try again', onClick: () => window.location.reload() }}
        />
      ) : isLoading ? (
        <div className="grid gap-4 min-[900px]:grid-cols-2 min-[1191px]:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="h-10 w-10" />}
          title="No orders here"
          description={EMPTY[tab.key]}
          action={{ label: 'Browse products', onClick: () => router.push(ROUTES.products) }}
        />
      ) : (
        <>
          <div className="grid gap-4 min-[900px]:grid-cols-2 min-[1191px]:grid-cols-3">
            {shown.map((o) => (
              <OrderCard key={o.id} order={o} />
            ))}
          </div>
          <ProductPagination
            page={page}
            totalPages={totalPages}
            onPageChange={(p) => setParams({ page: p === 1 ? undefined : String(p) })}
            total={filtered.length}
            pageSize={LIMIT}
            noun="orders"
          />
        </>
      )}
    </div>
  )
}
