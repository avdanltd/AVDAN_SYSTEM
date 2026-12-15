import Image from 'next/image'
import { MapPin } from 'lucide-react'

import { cn } from '@avdan/ui'
import { STORE_TONES } from '@/modules/categories/lib/category-art'

function initials(name: string): string {
  return name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
}

/** A stable tone per store, shared with the store cards so the colour carries over when opened. */
export function toneFor(id: string): string {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return STORE_TONES[h % STORE_TONES.length] ?? '#edf3ff'
}

/** The header block of a store or brand page: logo, name, status, place, description and actions. */
export function StoreHero({
  id,
  name,
  logoUrl,
  place,
  status,
  description,
  children,
}: {
  id: string
  name: string
  logoUrl?: string | null
  place?: string
  /** e.g. Open / Closed / "3 branches". */
  status?: { label: string; tone: 'open' | 'closed' | 'neutral' }
  description?: string | null
  children?: React.ReactNode
}) {
  return (
    <header className="avhero-store" style={{ ['--tone' as string]: toneFor(id) }}>
      <div className="inner">
        <span className="logo" aria-hidden={!logoUrl}>
          {logoUrl ? <Image src={logoUrl} alt="" fill sizes="84px" /> : initials(name)}
        </span>
        <div className="min-w-0 flex-1">
          {status && (
            <span
              className={cn(
                'mb-2 inline-flex rounded-md px-2 py-0.5 text-[0.78rem] font-bold',
                status.tone === 'open' && 'bg-success-muted text-success',
                status.tone === 'closed' && 'bg-destructive/10 text-destructive',
                status.tone === 'neutral' && 'bg-background/80 text-foreground',
              )}
            >
              {status.label}
            </span>
          )}
          <h1 className="text-[clamp(1.6rem,3vw,2.5rem)] font-bold leading-[1.1] tracking-[-0.04em] text-foreground">{name}</h1>
          {place && (
            <p className="mt-2 flex items-center gap-1.5 text-[0.92rem] text-muted-foreground">
              <MapPin className="h-4 w-4 shrink-0" aria-hidden />
              {place}
            </p>
          )}
          {description && <p className="mt-2 max-w-2xl text-[0.92rem] leading-relaxed text-muted-foreground">{description}</p>}
          {children && <div className="mt-4 flex flex-wrap items-center gap-2.5">{children}</div>}
        </div>
      </div>
    </header>
  )
}
