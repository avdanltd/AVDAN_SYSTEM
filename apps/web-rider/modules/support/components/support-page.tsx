'use client'

import { SupportChat } from '@avdan/ui'
import { apiClient } from '@/lib/api-client'

const WS_URL = `${process.env.NEXT_PUBLIC_WS_URL ?? 'ws://localhost:8000/ws'}/chat`

export function SupportPage() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 px-4 py-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Chat with AVDAN Support</h1>
        <p className="text-sm text-muted-foreground">Ask a question or send a photo. You’ll see when we’ve read it.</p>
      </div>
      <SupportChat api={apiClient} wsUrl={WS_URL} className="h-[70vh]" />
    </div>
  )
}
