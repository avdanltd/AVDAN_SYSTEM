import { OrderStatusPill } from '@avdan/ui'
import { displayStatus } from '../lib/hub-status'

export function HubStatusPill({ status }: { status: string }) {
  return <OrderStatusPill status={displayStatus(status)} />
}
