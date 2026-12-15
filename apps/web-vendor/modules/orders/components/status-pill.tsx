import { StatusPill as Pill, type PillTone } from '@/components/ui-vendor'
import { statusInfo, type Tone } from '../lib/status'

const TONE: Record<Tone, PillTone> = {
  info: 'blue',
  warning: 'amber',
  success: 'green',
  danger: 'red',
  neutral: 'neutral',
}

/** Vendor wording for one of the 24 platform statuses. The text carries the meaning; colour only
 * reinforces it. */
export function StatusPill({ status, className }: { status: string; className?: string }) {
  const info = statusInfo(status)
  return (
    <Pill tone={TONE[info.tone]} dot className={className}>
      {info.label}
    </Pill>
  )
}
