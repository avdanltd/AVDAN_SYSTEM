'use client'

import { useCallback, useRef } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { PackageSearch, RefreshCw } from 'lucide-react'
import { Button, EmptyState, Skeleton, cn } from '@avdan/ui'
import { PageHeader } from '@/components/ui-vendor'
import { useOrderTab } from '../hooks/use-order-tab'
import { useTabCounts } from '../hooks/use-tab-counts'
import { TABS, type TabDef, type TabKey } from '../lib/status'
import { OrderCard } from './order-card'

const GRID = 'grid grid-cols-1 gap-4 md:grid-cols-2 min-[1100px]:grid-cols-3 min-[1500px]:grid-cols-4'

function TabPanel({ tab, returnTo }: { tab: TabDef; returnTo: string }) {
  const { items, total, hasMore, loadMore, isLoading, isError, partialError, isFetching, refetch } = useOrderTab(tab.statuses)

  if (isLoading) {
    return (
      <div className={GRID} aria-busy="true" aria-label="Loading orders">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-72 rounded-2xl" />
        ))}
      </div>
    )
  }

  if (isError) {
    return (
      <EmptyState
        icon={<PackageSearch className="h-6 w-6" />}
        title="Couldn't load orders"
        description="Check your connection and try again."
        action={{ label: 'Retry', onClick: refetch }}
        className="py-16"
      />
    )
  }

  if (items.length === 0 && total === 0) {
    return <EmptyState icon={<PackageSearch className="h-6 w-6" />} title={tab.emptyTitle} description={tab.emptyText} className="py-16" />
  }

  return (
    <div className="space-y-4">
      {partialError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <span>Some orders did not load.</span>
          <Button size="sm" variant="outline" className="min-h-11" onClick={refetch}>
            Retry
          </Button>
        </div>
      )}
      <div className={cn(GRID, isFetching && 'opacity-95')}>
        {items.map((order) => (
          <OrderCard key={order.id} order={order} returnTo={returnTo} />
        ))}
      </div>
      <div className="flex flex-col items-center gap-2 pt-2">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Showing {items.length} of {total} {total === 1 ? 'order' : 'orders'}
        </p>
        {hasMore && (
          <Button variant="outline" className="min-h-11" onClick={loadMore} disabled={isFetching}>
            {isFetching ? 'Loading…' : 'Show more'}
          </Button>
        )}
      </div>
    </div>
  )
}

export function OrdersPage() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const queryClient = useQueryClient()
  const counts = useTabCounts()
  const refs = useRef<Record<string, HTMLButtonElement | null>>({})

  const active: TabKey = TABS.some((t) => t.key === params.get('tab')) ? (params.get('tab') as TabKey) : 'new'
  const current = TABS.find((t) => t.key === active) ?? (TABS[0] as TabDef)
  const returnTo = `${pathname}${active === 'new' ? '' : `?tab=${active}`}`

  const select = useCallback(
    (key: TabKey) => {
      router.replace(key === 'new' ? pathname : `${pathname}?tab=${key}`, { scroll: false })
    },
    [router, pathname],
  )

  function onKey(e: React.KeyboardEvent, index: number) {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : step ? (index + step + TABS.length) % TABS.length : -1
    if (to < 0) return
    e.preventDefault()
    const target = TABS[to]
    if (!target) return
    select(target.key)
    refs.current[target.key]?.focus()
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orders"
        description="Updates every 30 seconds."
        className="mb-0"
        actions={
          <Button
            variant="outline"
            className="min-h-11"
            onClick={() => void queryClient.invalidateQueries({ queryKey: ['vendor-orders'] })}
            aria-label="Refresh orders"
          >
            <RefreshCw className="h-4 w-4" aria-hidden />
          </Button>
        }
      />

      <div role="tablist" aria-label="Order queues" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {TABS.map((t, i) => {
          const on = t.key === active
          const n = counts[t.key]
          return (
            <button
              key={t.key}
              ref={(el) => {
                refs.current[t.key] = el
              }}
              role="tab"
              id={`orders-tab-${t.key}`}
              aria-selected={on}
              aria-controls="orders-panel"
              tabIndex={on ? 0 : -1}
              type="button"
              onClick={() => select(t.key)}
              onKeyDown={(e) => onKey(e, i)}
              onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-[3px]',
                on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:bg-secondary',
              )}
            >
              {t.label}
              {n !== undefined && n > 0 && (
                <span
                  className={cn('min-w-5 rounded-full px-1.5 text-xs tabular-nums', on ? 'bg-primary-foreground/20' : 'bg-secondary')}
                  aria-label={`${n} orders`}
                >
                  {n > 99 ? '99+' : n}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <div id="orders-panel" role="tabpanel" aria-labelledby={`orders-tab-${active}`}>
        <TabPanel key={active} tab={current} returnTo={returnTo} />
      </div>
    </div>
  )
}
