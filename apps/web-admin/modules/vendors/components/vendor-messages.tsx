'use client'

import { useEffect, useRef, useState } from 'react'
import { RefreshCw, Send } from 'lucide-react'
import { Button, InlineError, Panel, Skeleton, Textarea, cn, formatDateTime } from '@avdan/ui'
import { useSendVendorMessage, useVendorMessages } from '../hooks/use-vendor-messages'

const MAX_LENGTH = 2000

// One-tap starting points for the things admins most often have to chase.
const QUICK_REPLIES = [
  {
    label: 'Ask for pickup pin',
    text: 'Please set your pickup location on the map: stand at the exact place riders will collect goods from and tap "Use my current location". It decides the delivery fee customers pay.',
  },
  { label: 'Ask for address', text: 'Please add your full business address (state, LGA, city and street) in your store profile.' },
  { label: 'Ask for description', text: 'Please add a short description of your business so customers know what you sell.' },
]

/** The conversation between AVDAN staff (admin or support) and one vendor. Polls for replies. */
export function VendorMessages({ vendorId, vendorName }: { vendorId: string; vendorName: string }) {
  const { data, isLoading, isError, isFetching, refetch } = useVendorMessages(vendorId)
  const { mutate: send, isPending, error: sendError, reset } = useSendVendorMessage(vendorId)
  const [draft, setDraft] = useState('')
  const threadRef = useRef<HTMLDivElement>(null)
  // Follow new messages only while the reader is at the bottom, so polling never yanks them away.
  const atBottom = useRef(true)
  const messages = data ?? []

  useEffect(() => {
    const thread = threadRef.current
    if (thread && atBottom.current) thread.scrollTop = thread.scrollHeight
  }, [messages.length])

  function submit() {
    const text = draft.trim()
    if (!text || isPending) return
    send(text, {
      onSuccess: () => {
        atBottom.current = true
        // Anything typed while it was sending stays.
        setDraft((current) => (current.trim() === text ? '' : current))
      },
    })
  }

  return (
    <Panel className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 basis-56">
          <h2 className="text-base font-bold">Message {vendorName}</h2>
          <p className="text-xs text-muted-foreground">They get it in their app and portal, by push and by email, and can reply here.</p>
        </div>
        <Button variant="outline" className="min-h-11" onClick={() => void refetch()} disabled={isFetching}>
          <RefreshCw className={cn('mr-2 h-4 w-4', isFetching && 'motion-safe:animate-spin')} aria-hidden /> Refresh
        </Button>
      </div>

      {isError && (
        <InlineError message={data ? "Couldn't check for new messages." : "Couldn't load the messages."} onRetry={() => void refetch()} />
      )}

      <div
        ref={threadRef}
        role="log"
        aria-label={`Conversation with ${vendorName}`}
        tabIndex={0}
        onScroll={(e) => {
          const t = e.currentTarget
          atBottom.current = t.scrollHeight - t.scrollTop - t.clientHeight < 40
        }}
        className="max-h-96 space-y-2 overflow-y-auto rounded-xl bg-secondary p-3"
      >
        {isLoading ? (
          <Skeleton className="h-12 w-2/3" />
        ) : messages.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">{isError ? '—' : 'No messages yet.'}</p>
        ) : (
          messages.map((m) => {
            const ours = m.sender_role === 'admin'
            return (
              <div key={m.id} className={cn('flex', ours ? 'justify-end' : 'justify-start')}>
                <div className={cn('max-w-[80%] rounded-xl px-3 py-2 text-sm', ours ? 'bg-primary text-primary-foreground' : 'border border-border bg-card')}>
                  <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{m.body}</p>
                  <p className={cn('mt-1 text-[11px]', ours ? 'text-primary-foreground/80' : 'text-muted-foreground')}>
                    {ours ? 'AVDAN' : vendorName} · {formatDateTime(m.created_at)}
                    {ours && m.read ? ' · Seen' : ''}
                  </p>
                </div>
              </div>
            )
          })
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {QUICK_REPLIES.map((q) => (
          <Button key={q.label} type="button" variant="outline" className="min-h-11" onClick={() => setDraft(q.text)}>
            {q.label}
          </Button>
        ))}
      </div>

      {sendError && (
        <InlineError message={`Message not sent. Your draft is kept. ${sendError.message}`} onRetry={submit} retrying={isPending} />
      )}

      <div className="space-y-1.5">
        <Textarea
          aria-label={`Message to ${vendorName}`}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value)
            if (sendError) reset()
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              submit()
            }
          }}
          placeholder="Write to the vendor…"
          rows={3}
          maxLength={MAX_LENGTH}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            <span className="tnum">{draft.length}</span>/{MAX_LENGTH.toLocaleString('en-NG')} · Ctrl / Cmd + Enter to send
          </p>
          <Button className="min-h-11" onClick={submit} disabled={!draft.trim() || isPending}>
            <Send className="mr-2 h-4 w-4" aria-hidden />
            {isPending ? 'Sending…' : 'Send message'}
          </Button>
        </div>
      </div>
    </Panel>
  )
}
