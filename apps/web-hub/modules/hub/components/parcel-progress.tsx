import { Check } from 'lucide-react'

import { Panel, cn } from '@avdan/ui'
import { displayStatus } from '../lib/hub-status'

const STAGES = ['Ready for pickup', 'Picked up', 'In transit to hub', 'Arrived at hub', 'Quality inspection', 'Ready for rider pickup', 'Out for delivery', 'Delivered']

const STAGE_OF: Record<string, number> = {
  READY_FOR_PICKUP: 0,
  PICKED_UP: 1,
  IN_TRANSIT_TO_HUB: 2,
  ARRIVED_AT_HUB: 3,
  AT_HUB: 4,
  QA_IN_PROGRESS: 4,
  QA_FAILED: 4,
  VENDOR_REMEDIATION: 4,
  QA_PASSED: 5,
  OUT_FOR_DELIVERY: 6,
  DELIVERED: 7,
}

/** Where the parcel is, read from its status alone (no invented times). Disputes, refunds and
 *  failed deliveries are not a point on this line, so it is left out for them. */
export function ParcelProgress({ status }: { status: string }) {
  const current = STAGE_OF[displayStatus(status)]
  if (current === undefined) return null
  return (
    <Panel>
      <h2 className="mb-3 text-lg font-bold">Parcel progress</h2>
      <ol>
        {STAGES.map((label, i) => (
          <li
            key={label}
            aria-current={i === current ? 'step' : undefined}
            className={cn(
              'relative flex items-center gap-3 py-2 text-sm text-muted-foreground',
              i < STAGES.length - 1 && 'before:absolute before:left-[14px] before:top-[38px] before:h-3 before:w-0.5 before:bg-border',
              i === current && 'font-bold text-foreground',
            )}
          >
            <span className={cn('grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full border border-border bg-secondary', i <= current && 'border-info bg-info-muted text-info')}>
              {i <= current && <Check className="h-4 w-4" aria-label="Reached" />}
            </span>
            {label}
          </li>
        ))}
      </ol>
    </Panel>
  )
}
