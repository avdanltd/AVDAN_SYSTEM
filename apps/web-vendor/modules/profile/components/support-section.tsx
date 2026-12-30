import Link from 'next/link'
import { MessageSquare } from 'lucide-react'
import { Button } from '@avdan/ui'
import { CONTACT_EMAILS } from '@avdan/types'

import { ROUTES } from '@/config/routes'

export function SupportSection() {
  return (
    <div className="space-y-4">
      <p className="text-sm text-foreground">
        Ask the AVDAN team about your account, orders or payouts. Include the relevant order ID. Never share your password, a
        verification code or full bank details.
      </p>
      <Button asChild className="min-h-11">
        <Link href={ROUTES.messages}>
          <MessageSquare className="mr-2 h-4 w-4" aria-hidden />
          Open messages
        </Link>
      </Button>
      <Button asChild variant="outline" className="ml-2 min-h-11">
        <Link href="/support">
          <MessageSquare className="mr-2 h-4 w-4" aria-hidden />
          Chat with support
        </Link>
      </Button>
      <p className="text-sm text-muted-foreground">
        Support email:{' '}
        <a href={`mailto:${CONTACT_EMAILS.business}`} className="font-bold text-primary underline-offset-2 hover:underline">
          {CONTACT_EMAILS.business}
        </a>
      </p>
    </div>
  )
}
