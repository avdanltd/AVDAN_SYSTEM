'use client'

import { WifiOff } from 'lucide-react'

import { Notice, useOnline } from '@avdan/ui'

export function OfflineNotice() {
  if (useOnline()) return null
  return (
    <div className="px-7 pt-4 max-sm:px-3.5">
      <Notice tone="gold" urgent icon={<WifiOff className="h-4 w-4" />}>
        <strong>No internet connection.</strong> What you see is the last data loaded. Changes will not save until you reconnect.
      </Notice>
    </div>
  )
}
