'use client'

import { useEffect, useState } from 'react'
import { WifiOff } from 'lucide-react'

/** Appears at the bottom when the browser loses its connection, and goes when it returns. */
export function OfflineBanner() {
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine)
    update()
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  if (!offline) return null
  return (
    <div role="status" className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-foreground px-4 py-3 text-[0.92rem] font-bold text-background shadow-lg min-[701px]:bottom-6">
      <WifiOff className="h-5 w-5 shrink-0" aria-hidden />
      <span>You are offline. Check your connection; this page updates when it returns.</span>
    </div>
  )
}
