import { Panel, StateView, formatNaira } from '@avdan/ui'
import { itemCount } from '../lib/hub-status'
import type { HubOrder } from '../types'

/** What should be in the parcel. No customer details exist here: the API does not send them. */
export function OrderItems({ order, title = 'Items', description }: { order: HubOrder; title?: string; description?: string }) {
  const items = order.items ?? []
  return (
    <Panel pad={false} className="overflow-hidden">
      <div className="border-b border-border px-5 py-4 max-sm:px-4">
        <h2 className="text-lg font-bold">
          {title} ({itemCount(order)})
        </h2>
        {description && <p className="text-[13px] text-muted-foreground">{description}</p>}
      </div>
      {items.length === 0 ? (
        <StateView art="orders" title="No item information" message="Ask operations to verify this order before inspection." className="border-0" />
      ) : (
        <>
          <ul>
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-3 border-b border-border px-5 py-3.5 text-sm max-sm:px-3.5">
                <span className="tnum grid h-11 w-11 shrink-0 place-items-center rounded-[11px] border border-border bg-secondary font-bold text-muted-foreground">
                  {item.quantity}×
                </span>
                {item.product_image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.product_image_url} alt="" className="h-14 w-14 shrink-0 rounded-[11px] border border-border bg-white object-cover" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-bold [overflow-wrap:anywhere]">{item.product_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {[item.size && `Size ${item.size}`, item.color && `Colour ${item.color}`, `${formatNaira(item.price_kobo)} each`]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <span className="tnum shrink-0 font-bold">{formatNaira(item.subtotal_kobo)}</span>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-3 px-5 py-4 font-bold max-sm:px-3.5">
            <span>Order total</span>
            <span className="tnum">{formatNaira(order.total_kobo)}</span>
          </div>
        </>
      )}
    </Panel>
  )
}
