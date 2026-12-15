'use client'

import { useEffect } from 'react'
import { ServerCrash } from 'lucide-react'
import * as Sentry from '@sentry/nextjs'
import { SystemState } from '@/components/common/system-state'
import { ROUTES } from '@/config/routes'

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error)
  }, [error])
  return (
    <SystemState
      tone="danger"
      icon={<ServerCrash className="h-9 w-9" aria-hidden />}
      title="Something went wrong"
      message="We could not load this page. Your cart and orders are safe. Please try again."
      primary={{ label: 'Try again', onClick: reset }}
      secondary={{ label: 'Go to the home page', href: ROUTES.home }}
    >
      {error.digest && <p className="mt-3 font-mono text-xs text-muted-foreground">Reference {error.digest}</p>}
    </SystemState>
  )
}
