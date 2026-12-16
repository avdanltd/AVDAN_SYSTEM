'use client'

import Link from 'next/link'
import { ClipboardCheck, PackageCheck } from 'lucide-react'

import { Button, cn, useOnline } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { useReceiveOrder } from '../hooks/use-receive-order'
import type { HubOrder } from '../types'

/** The one thing a hub can do to this order from a list: receive it, or start its inspection.
 *  Two deliberate steps: receiving does not open the inspection by itself. */
export function OrderAction({ order, className }: { order: HubOrder; className?: string }) {
  const { receive, isPending, busy } = useReceiveOrder()
  const online = useOnline()

  if (order.status === 'ARRIVED_AT_HUB') {
    return (
      <Button className={cn('min-h-11 font-bold', className)} disabled={busy || !online} onClick={() => receive(order.id)}>
        <PackageCheck aria-hidden />
        {isPending ? 'Receiving…' : 'Receive parcel'}
      </Button>
    )
  }
  if (order.status === 'QA_IN_PROGRESS') {
    return (
      <Button asChild variant="secondary" className={cn('min-h-11 bg-info-muted font-bold text-info hover:bg-info-muted/80', className)}>
        <Link href={ROUTES.orderQa(order.id)}>
          <ClipboardCheck aria-hidden />
          Start QA
        </Link>
      </Button>
    )
  }
  return null
}
