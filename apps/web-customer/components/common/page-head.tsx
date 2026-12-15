import Link from 'next/link'
import { ChevronRight } from 'lucide-react'

export interface Crumb {
  label: string
  href?: string
}

/** Breadcrumb trail (Handoff 03 .crumbs): links in muted text, the current page last and in ink. */
export function Crumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-5 flex min-h-[46px] items-center gap-2.5 overflow-hidden text-[0.9rem] text-muted-foreground max-lg:mb-3 max-lg:min-h-0 max-lg:gap-1.5 max-lg:text-[0.82rem]">
      {items.map((c, i) => {
        const last = i === items.length - 1
        return (
          <span key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-2.5 max-lg:gap-1.5">
            {c.href && !last ? (
              <Link href={c.href} className="inline-flex min-h-11 items-center whitespace-nowrap hover:text-info max-lg:max-w-[9rem] max-lg:truncate">
                {c.label}
              </Link>
            ) : (
              <span className="truncate text-foreground" aria-current={last ? 'page' : undefined}>
                {c.label}
              </span>
            )}
            {!last && <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />}
          </span>
        )
      })}
    </nav>
  )
}

/** Page title with an optional intro line (Handoff 03 .pagehead). */
export function PageHead({ title, intro }: { title: string; intro?: string }) {
  return (
    <header className="mb-7 max-lg:mb-5">
      <h1 className="text-[clamp(1.9rem,3.2vw,2.75rem)] font-bold leading-[1.1] tracking-[-0.04em] text-foreground">{title}</h1>
      {intro && <p className="mt-2.5 max-w-3xl text-muted-foreground">{intro}</p>}
    </header>
  )
}
