'use client'

import Link from 'next/link'
import { Skeleton } from '@avdan/ui'

import { Crumbs, PageHead } from '@/components/common/page-head'
import { ROUTES } from '@/config/routes'
import { useCategories } from '../hooks/use-categories'
import { categoryRank } from '../lib/category-art'
import { CategoryThumb } from './category-thumb'

export function AllCategoriesPage() {
  const { data: categories, isLoading } = useCategories()
  const top = (categories ?? [])
    .filter((c) => !c.parent_id)
    .sort((a, b) => categoryRank(a) - categoryRank(b) || a.name.localeCompare(b.name))

  return (
    <div>
      <Crumbs items={[{ label: 'Home', href: ROUTES.home }, { label: 'Categories' }]} />
      <PageHead title="All categories" intro="Browse everything sold across AVDAN stores." />

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 min-[701px]:grid-cols-3 min-[1001px]:grid-cols-4 min-[1001px]:gap-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-40 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 min-[701px]:grid-cols-3 min-[1001px]:grid-cols-4 min-[1001px]:gap-5">
          {top.map((cat) => (
            <Link
              key={cat.id}
              href={ROUTES.category(cat.slug)}
              className="group flex flex-col items-center gap-3 rounded-2xl border border-border bg-background p-5 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-info hover:shadow-md"
            >
              <CategoryThumb category={cat} className="h-24 w-24 rounded-2xl" />
              <p className="text-[0.9375rem] font-bold text-foreground">{cat.name}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
