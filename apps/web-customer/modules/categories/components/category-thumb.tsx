import { CategoryIcon, cn } from '@avdan/ui'

import type { Category } from '../types'
import { categoryArt } from '../lib/category-art'

/** Small rounded tile with the category's picture, or its icon when it has no picture. */
export function CategoryThumb({ category, className }: { category: Category; className?: string }) {
  const art = categoryArt(category)
  return (
    <span
      className={cn('grid h-[38px] w-[38px] shrink-0 place-items-center overflow-hidden rounded-[10px]', className)}
      style={{ background: art ? `color-mix(in srgb, ${art.tint} var(--tint-mix, 100%), hsl(var(--background)))` : undefined }}
    >
      {art ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={art.src} alt="" className="h-[78%] w-[78%] object-contain" />
      ) : (
        <span className="grid h-full w-full place-items-center bg-accent text-accent-foreground">
          {category.icon && <CategoryIcon name={category.icon} className="h-4 w-4" />}
        </span>
      )}
    </span>
  )
}
