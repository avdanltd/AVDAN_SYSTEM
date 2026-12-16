'use client'

import { useEffect, useState } from 'react'
import { useIsFetching, useQueryClient } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'

import { Button, cn } from '@avdan/ui'

export function RefreshButton() {
  const queryClient = useQueryClient()
  const isFetching = useIsFetching() > 0
  // The server renders with nothing in flight: only spin once mounted.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const fetching = mounted && isFetching
  return (
    <Button variant="outline" className="min-h-11 font-bold" onClick={() => void queryClient.invalidateQueries()}>
      <RefreshCw aria-hidden className={cn(fetching && 'animate-spin')} />
      Refresh
    </Button>
  )
}
