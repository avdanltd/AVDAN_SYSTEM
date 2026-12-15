'use client'

import { Pagination as SharedPagination } from '@avdan/ui'

interface PaginationProps {
  page: number
  pages: number
  total: number
  onPageChange: (page: number) => void
}

/** Table footer pager: result count on the left, the shared AVDAN pager on the right. */
export function Pagination({ page, pages, total, onPageChange }: PaginationProps) {
  return <SharedPagination variant="bar" page={page} totalPages={pages} total={total} onPageChange={onPageChange} />
}
