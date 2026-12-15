'use client'

import Link from 'next/link'
import { CategoryIcon } from '@avdan/ui'

import { ROUTES } from '@/config/routes'
import { useCategories } from '@/modules/categories/hooks/use-categories'
import { categoryArt } from '@/modules/categories/lib/category-art'
import { nestCategories } from '@/modules/categories/lib/nest'

export function CategoryRow() {
  const { data, isLoading } = useCategories()
  const tops = nestCategories(data).map((n) => n.category)

  return (
    <section className="categories section" id="categories" style={{ marginTop: 40 }}>
      <div className="heading">
        <h2>Shop by category</h2>
        <Link href={ROUTES.categories} className="textlink">
          View all
        </Link>
      </div>
      <div className="catrow">
        {isLoading &&
          Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="cat" aria-hidden>
              <span className="medallion" style={{ ['--tone' as string]: 'hsl(var(--secondary))' }} />
              <span style={{ height: 16, width: 70, borderRadius: 6, background: 'hsl(var(--secondary))' }} />
            </div>
          ))}
        {tops.map((c) => {
          const art = categoryArt(c)
          return (
            <Link key={c.id} href={ROUTES.category(c.slug)} className="cat">
              <span className="medallion" style={{ ['--tone' as string]: art?.tint ?? 'hsl(var(--accent))' }}>
                {art ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={art.src} alt="" />
                ) : (
                  c.icon && <CategoryIcon name={c.icon} className="h-1/3 w-1/3" />
                )}
              </span>
              {c.name.trim()}
            </Link>
          )
        })}
      </div>
    </section>
  )
}
