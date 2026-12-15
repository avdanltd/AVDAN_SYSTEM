'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Landmark, Volume2 } from 'lucide-react'

import { ROUTES } from '@/config/routes'
import { Notice, useVendorAccount } from '@/components/ui-vendor'
import { useAttention } from '@/modules/attention/hooks/use-attention'
import { RejectedProductAlert } from '@/modules/attention/components/rejected-product-alert'
import { usePayoutNudgeDismissal } from '@/modules/profile/hooks/use-payout-nudge-dismissal'

const SOUND_KEY = 'avdan-vendor-order-sound'

/** True until the first click or key press: browsers keep audio silent until then. */
function useAudioLocked(): boolean {
  const [locked, setLocked] = useState(true)
  useEffect(() => {
    const unlock = () => setLocked(false)
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])
  return locked
}

function soundPreferenceOn(): boolean {
  try {
    return window.localStorage.getItem(SOUND_KEY) !== 'off'
  } catch {
    return true
  }
}

/**
 * Notices under the top bar, each dismissible independently: rejected products (amber), the payout
 * account reminder (blue, snoozed 24 hours, gone once an account is saved) and "enable sound" while
 * new orders wait and the browser has not yet allowed audio. Only an active store sees them.
 */
export function ShellStrips() {
  const { vendor, isActive } = useVendorAccount()
  const { data: attention } = useAttention()
  const nudge = usePayoutNudgeDismissal()
  const locked = useAudioLocked()
  const [soundWanted, setSoundWanted] = useState(false)
  useEffect(() => setSoundWanted(soundPreferenceOn()), [])

  if (!isActive || !vendor) return null

  const showPayout = nudge.hydrated && !vendor.has_payout_account && !nudge.isSnoozed
  const showSound = locked && soundWanted && (attention?.orders ?? 0) > 0

  return (
    <div className="mb-4 flex flex-col gap-3 empty:mb-0">
      <RejectedProductAlert />
      {showPayout && (
        <Notice
          tone="blue"
          icon={<Landmark className="h-5 w-5" />}
          onDismiss={nudge.dismiss}
          dismissLabel="Hide payout reminder for 24 hours"
          action={
            <Link href={`${ROUTES.profile}?section=payout`} className="inline-flex min-h-11 items-center font-bold text-info underline underline-offset-4">
              Set up
            </Link>
          }
        >
          Add your payout account to receive your earnings.
        </Notice>
      )}
      {showSound && (
        <Notice
          tone="blue"
          icon={<Volume2 className="h-5 w-5" />}
          action={<span className="inline-flex min-h-11 items-center font-bold text-info">Tap anywhere to enable sound</span>}
        >
          Allow sound for new order alerts.
        </Notice>
      )}
    </div>
  )
}
