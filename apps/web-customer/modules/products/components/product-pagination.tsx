'use client'

import { Pagination } from '@avdan/ui'

interface ProductPaginationProps {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  total?: number
  pageSize?: number
  /** Plural noun for the count line; defaults to products. */
  noun?: string
}

/** Shopping lists use the shared AVDAN pager. */
export function ProductPagination({ page, totalPages, onPageChange, total, pageSize, noun = 'products' }: ProductPaginationProps) {
  return (
    <Pagination
      page={page}
      totalPages={totalPages}
      onPageChange={(p) => {
        onPageChange(p)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }}
      total={total}
      pageSize={pageSize}
      noun={noun}
    />
  )
}
