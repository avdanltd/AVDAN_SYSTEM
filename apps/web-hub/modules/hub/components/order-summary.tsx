import { Panel, formatDateTime, formatNaira, orderStatusMeta } from '@avdan/ui'
import { displayStatus } from '../lib/hub-status'
import type { HubOrder } from '../types'

export function OrderSummary({ order }: { order: HubOrder }) {
  const rows = [
    ['Order ID', order.id],
    ['Vendor', order.vendor_name ?? 'Vendor unavailable'],
    ['Status', orderStatusMeta(displayStatus(order.status)).label],
    ['Created', formatDateTime(order.created_at)],
    ['Arrived at hub', order.arrived_at ? formatDateTime(order.arrived_at) : 'Not recorded'],
    ['Order total', formatNaira(order.total_kobo)],
  ]
  return (
    <Panel>
      <h2 className="mb-1 text-lg font-bold">Order information</h2>
      <dl className="divide-y divide-border text-sm">
        {rows.map(([term, value]) => (
          <div key={term} className="flex justify-between gap-4 py-2.5">
            <dt className="shrink-0 text-muted-foreground">{term}</dt>
            <dd className="min-w-0 max-w-[65%] text-right font-bold [overflow-wrap:anywhere]">{value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  )
}
