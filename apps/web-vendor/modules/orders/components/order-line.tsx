import { ImageOff } from 'lucide-react'
import { formatPrice } from '@/lib/format'
import type { OrderItem } from '../types'

/** One item: photo (or a symbol when missing), name, selected size and colour, quantity and the
 * vendor's own line amount. */
export function OrderLine({ item }: { item: OrderItem }) {
  const variant = [item.size, item.color].filter(Boolean).join(' · ')
  return (
    <div className="flex items-start gap-3">
      {item.product_image_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.product_image_url} alt="" className="h-12 w-12 shrink-0 rounded-lg border border-border object-cover" />
      ) : (
        <span
          role="img"
          aria-label="No photo"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary text-muted-foreground"
        >
          <ImageOff className="h-5 w-5" aria-hidden />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="break-words text-sm font-semibold text-foreground">{item.product_name}</p>
        <p className="text-xs text-muted-foreground">
          {variant ? `${variant} · ` : ''}Qty {item.quantity}
        </p>
      </div>
      <p className="shrink-0 text-sm font-semibold tabular-nums text-foreground">{formatPrice(item.price_kobo * item.quantity)}</p>
    </div>
  )
}
