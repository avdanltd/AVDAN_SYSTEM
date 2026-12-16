'use client'

import { useState } from 'react'
import { ImageOff } from 'lucide-react'
import { cn } from '@avdan/ui'

/** The vendor's own photo, or an honest "no photo" box. Never a stand-in picture. */
export function ProductPhoto({ url, alt, className, showLabel = false }: {
  url: string | null | undefined
  alt: string
  className?: string
  showLabel?: boolean
}) {
  const [failed, setFailed] = useState<string | null>(null)
  if (!url || failed === url) {
    const text = url ? 'Photo unavailable' : 'No photo provided'
    return (
      <div
        role="img"
        aria-label={`${text}: ${alt}`}
        title={text}
        className={cn('flex shrink-0 flex-col items-center justify-center gap-1 rounded-lg bg-secondary text-muted-foreground', className)}
      >
        <ImageOff className="h-4 w-4" aria-hidden />
        {showLabel && <span className="px-2 text-center text-xs">{text}</span>}
      </div>
    )
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      // The image can fail before React is listening.
      ref={(img) => { if (img?.complete && img.naturalWidth === 0) setFailed(url) }}
      onError={() => setFailed(url)}
      className={cn('shrink-0 rounded-lg border border-border bg-secondary object-cover', className)}
    />
  )
}
