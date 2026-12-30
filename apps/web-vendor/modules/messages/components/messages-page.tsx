'use client'

import { SupportChat } from '@avdan/ui'

import { PageHeader } from '@/components/ui-vendor'
import { apiClient } from '@/lib/api-client'

const WS_URL = `${process.env.NEXT_PUBLIC_WS_URL ?? 'ws://localhost:8000/ws'}/chat`

/** Conversation between this store and the AVDAN team: live, with photos. */
export function MessagesPage() {
  return (
    <div className="space-y-4">
      <PageHeader title="Messages" description="Write to the AVDAN team about your store, orders or payouts. Never share your password or a verification code." />
      <SupportChat api={apiClient} wsUrl={WS_URL} className="h-[70vh]" />
    </div>
  )
}
