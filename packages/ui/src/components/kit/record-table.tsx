'use client'

import type { KeyboardEvent, MouseEvent, ReactNode } from 'react'

import { Skeleton } from '../ui/skeleton'
import { Pagination } from '../custom/pagination'
import { cn } from '../../lib/utils'
import { StateView, type StateArt } from './state-view'

export interface RecordColumn<T> {
  key: string
  header: string
  cell: (row: T) => ReactNode
  align?: 'left' | 'right'
  className?: string
  /** The card's title on narrow screens. Defaults to the first column. */
  primary?: boolean
  /** A row-actions column: no label on cards, and its header is for screen readers only. */
  actions?: boolean
}

export interface RecordTableProps<T> {
  columns: RecordColumn<T>[]
  rows: T[]
  rowKey: (row: T) => string
  /** Names the table for screen readers, e.g. "Orders". */
  label: string
  /** Optional heading strip above the rows. */
  title?: ReactNode
  onRowClick?: (row: T) => void
  loading?: boolean
  /** Truthy renders the failure state instead of rows; a string replaces the default message. */
  error?: boolean | string
  onRetry?: () => void
  /** Shown when there is genuinely nothing yet. */
  empty?: { title: string; message?: string; art?: StateArt }
  /** True when a search or filter is applied: an empty result then reads as "no match". */
  filtered?: boolean
  onClearFilters?: () => void
  pagination?: {
    page: number
    pages: number
    total?: number
    pageSize?: number
    noun?: string
    onPageChange: (page: number) => void
  }
  className?: string
}

/**
 * The one data table: a table from 1024px up, a card per record below it (two across on tablets)
 * with every field labelled. Clicking a row opens it; clicks on controls inside a row, or in a menu
 * or dialog opened from it, do not.
 */
export function RecordTable<T>({
  columns,
  rows,
  rowKey,
  label,
  title,
  onRowClick,
  loading = false,
  error = false,
  onRetry,
  empty,
  filtered = false,
  onClearFilters,
  pagination,
  className,
}: RecordTableProps<T>) {
  if (!loading && error) {
    return (
      <StateView
        art="error"
        title="Could not load this"
        message={typeof error === 'string' ? error : 'Check your connection and try again. Nothing is shown until the data is available.'}
        action={onRetry ? { label: 'Retry', onClick: onRetry } : undefined}
        className={className}
      />
    )
  }
  if (!loading && rows.length === 0) {
    return filtered ? (
      <StateView
        art="search"
        title="No matches"
        message="Nothing matches this search or filter."
        action={onClearFilters ? { label: 'Clear filters', onClick: onClearFilters } : undefined}
        className={className}
      />
    ) : (
      <StateView art={empty?.art ?? 'empty'} title={empty?.title ?? 'Nothing here yet'} message={empty?.message} className={className} />
    )
  }

  const primaryKey = (columns.find((c) => c.primary) ?? columns[0])?.key

  // A portal (menu, dialog) bubbles through React but sits outside the row in the DOM.
  const fromControl = (e: MouseEvent | KeyboardEvent) => {
    const target = e.target as HTMLElement
    if (!e.currentTarget.contains(target)) return true
    const control = target.closest('a,button,input,select,textarea,label')
    return control !== null && e.currentTarget.contains(control)
  }

  return (
    <div className={cn('min-w-0 overflow-hidden rounded-2xl border border-border bg-card', className)} aria-busy={loading}>
      {title && <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">{title}</div>}
      <div className="lg:overflow-x-auto">
        <table role="table" aria-label={label} className="tnum w-full border-collapse text-[13px] max-lg:block">
          <thead className="bg-secondary max-lg:hidden">
            <tr role="row">
              {columns.map((c) => (
                <th
                  key={c.key}
                  role="columnheader"
                  scope="col"
                  className={cn(
                    'px-3 py-3 text-left text-[11px] font-bold text-muted-foreground first:pl-[18px] last:pr-[18px]',
                    c.align === 'right' && 'text-right',
                    c.className,
                  )}
                >
                  {c.actions ? <span className="sr-only">{c.header}</span> : c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup" className="max-lg:grid max-lg:grid-cols-2 max-lg:gap-3 max-lg:p-3 max-sm:grid-cols-1 max-sm:p-2">
            {loading
              ? Array.from({ length: 5 }, (_, i) => (
                  <tr key={i} role="row" className="max-lg:block max-lg:rounded-xl max-lg:border max-lg:border-border max-lg:p-3">
                    {columns.map((c) => (
                      <td key={c.key} role="cell" className="border-t border-border px-3 py-4 max-lg:block max-lg:border-0 max-lg:py-1.5">
                        <Skeleton className="h-4 w-full" />
                      </td>
                    ))}
                  </tr>
                ))
              : rows.map((row) => (
                  <tr
                    key={rowKey(row)}
                    role="row"
                    tabIndex={onRowClick ? 0 : undefined}
                    onClick={onRowClick ? (e) => { if (!fromControl(e)) onRowClick(row) } : undefined}
                    onKeyDown={
                      onRowClick
                        ? (e) => {
                            if (e.key === 'Enter' && !fromControl(e)) onRowClick(row)
                          }
                        : undefined
                    }
                    className={cn(
                      'min-w-0 max-lg:block max-lg:rounded-xl max-lg:border max-lg:border-border max-lg:p-2.5',
                      onRowClick && 'cursor-pointer hover:bg-secondary focus-visible:-outline-offset-2',
                    )}
                  >
                    {columns.map((c) => {
                      const primary = c.key === primaryKey
                      return (
                        <td
                          key={c.key}
                          role="cell"
                          data-label={primary || c.actions ? undefined : c.header}
                          className={cn(
                            'border-t border-border px-3 py-[11px] align-middle [overflow-wrap:anywhere] first:pl-[18px] last:pr-[18px]',
                            c.align === 'right' && 'text-right',
                            'max-lg:flex max-lg:items-start max-lg:justify-between max-lg:gap-3 max-lg:!px-0.5 max-lg:py-2 max-lg:text-right',
                            'max-lg:before:shrink-0 max-lg:before:text-left max-lg:before:text-xs max-lg:before:text-muted-foreground max-lg:before:content-[attr(data-label)]',
                            primary && 'max-lg:order-first max-lg:block max-lg:border-t-0 max-lg:text-left max-lg:before:hidden',
                            c.actions && 'max-lg:justify-end max-lg:before:hidden',
                            c.className,
                          )}
                        >
                          <div className={cn('min-w-0', c.actions && 'flex flex-wrap items-center justify-end gap-1')}>{c.cell(row)}</div>
                        </td>
                      )
                    })}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      {pagination && (
        <Pagination
          variant="bar"
          page={pagination.page}
          totalPages={pagination.pages}
          total={pagination.total}
          pageSize={pagination.pageSize}
          noun={pagination.noun}
          onPageChange={pagination.onPageChange}
        />
      )}
    </div>
  )
}
