'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { MessageSquare, Send, ShieldCheck } from 'lucide-react'
import { Button, Card, Skeleton, Textarea, cn } from '@avdan/ui'

import { EmptyState, PageHeader } from '@/components/ui-vendor'

import { formatDateTime } from '@/lib/format'
import { useMessages, useSendMessage } from '../hooks/use-messages'
import { MAX_MESSAGE_LENGTH, NEAR_LIMIT, groupByDay } from '../lib/thread'

interface Outgoing {
  key: number
  body: string
  status: 'sending' | 'failed'
}

function time(iso: string) {
  return new Date(iso).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' })
}

/** Conversation between this store and the AVDAN team. */
export function MessagesPage() {
  const { data, isLoading, isError, refetch } = useMessages()
  const send = useSendMessage()
  const [draft, setDraft] = useState('')
  const [outbox, setOutbox] = useState<Outgoing[]>([])
  const scroller = useRef<HTMLDivElement>(null)
  const nearBottom = useRef(true)
  const sending = useRef(false)
  const nextKey = useRef(0)
  const messages = data ?? []
  const groups = groupByDay(messages)

  // Follow new messages only if the reader is already at the bottom; never yank them away from
  // something they scrolled up to read. The first load and their own sends always land at the end.
  const lastCount = useRef(0)
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    const grew = messages.length + outbox.length > lastCount.current
    if (lastCount.current === 0 || (grew && nearBottom.current)) el.scrollTop = el.scrollHeight
    lastCount.current = messages.length + outbox.length
  }, [messages.length, outbox.length])

  const onScroll = useCallback(() => {
    const el = scroller.current
    if (el) nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
  }, [])

  // Re-enter a send after a failure without retyping.
  const deliver = useCallback(
    (item: Outgoing) => {
      setOutbox((o) => o.map((x) => (x.key === item.key ? { ...x, status: 'sending' } : x)))
      send.mutate(item.body, {
        onSuccess: () => setOutbox((o) => o.filter((x) => x.key !== item.key)),
        onError: () => setOutbox((o) => o.map((x) => (x.key === item.key ? { ...x, status: 'failed' } : x))),
        onSettled: () => {
          sending.current = false
        },
      })
    },
    [send],
  )

  function submit() {
    const body = draft.trim()
    if (!body || body.length > MAX_MESSAGE_LENGTH || sending.current) return
    sending.current = true
    nearBottom.current = true
    const item: Outgoing = { key: nextKey.current++, body, status: 'sending' }
    setOutbox((o) => [...o, item])
    setDraft('')
    deliver(item)
  }

  // Keep only one send in flight so a double tap or a held shortcut cannot post twice.
  useEffect(() => {
    if (!send.isPending) sending.current = false
  }, [send.isPending])

  const length = draft.length
  const counterTone = length >= MAX_MESSAGE_LENGTH ? 'text-destructive font-bold' : length >= NEAR_LIMIT ? 'text-warning font-bold' : 'text-muted-foreground'
  const busy = send.isPending

  return (
    <div className="space-y-6">
      <PageHeader className="mb-0" title="Messages" description="Talk to the AVDAN team, for example to fix something on your store application." />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <Card className="overflow-hidden shadow-card">
          <div className="flex items-center gap-3 border-b border-border p-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary" aria-hidden>
              <MessageSquare className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold leading-tight text-foreground">AVDAN team</h2>
              <p className="text-xs text-muted-foreground">Vendor support</p>
            </div>
          </div>

          <div
            ref={scroller}
            onScroll={onScroll}
            role="log"
            aria-live="polite"
            aria-label="Conversation with AVDAN"
            tabIndex={0}
            className="h-[min(60vh,32rem)] min-h-64 space-y-4 overflow-y-auto p-4 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset"
          >
            {isLoading ? (
              <div className="space-y-3" aria-busy="true">
                <Skeleton className="h-14 w-2/3" />
                <Skeleton className="ml-auto h-10 w-1/2" />
                <Skeleton className="h-14 w-3/5" />
              </div>
            ) : isError && !data ? (
              <EmptyState
                art="error"
                title="We could not load your messages"
                message="There was a problem reaching AVDAN. Please try again."
                action={{ label: 'Retry', onClick: () => void refetch() }}
              />
            ) : messages.length === 0 && outbox.length === 0 ? (
              <EmptyState
                art="chat"
                title="Start a conversation"
                message="Only you and the AVDAN team can see these messages."
                className="border-0 bg-transparent"
              />
            ) : (
              <>
                {groups.map((g) => (
                  <div key={g.label} className="space-y-3">
                    <p className="text-center text-xs text-muted-foreground">{g.label}</p>
                    {g.messages.map((m) => {
                      const mine = m.sender_role === 'vendor'
                      return (
                        <div key={m.id} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
                          <div
                            className={cn(
                              'max-w-[85%] rounded-2xl px-4 py-2.5 text-sm',
                              mine ? 'rounded-br-md bg-primary text-primary-foreground' : 'rounded-bl-md border border-border bg-muted/60 text-foreground',
                            )}
                          >
                            <span className="sr-only">{mine ? 'You' : 'AVDAN'}: </span>
                            <p className="whitespace-pre-wrap break-words">{m.body}</p>
                            <time
                              dateTime={m.created_at}
                              title={formatDateTime(m.created_at)}
                              className={cn('mt-1 block text-[11px]', mine ? 'text-primary-foreground/80' : 'text-muted-foreground')}
                            >
                              {time(m.created_at)}
                            </time>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ))}
                {outbox.map((o) => (
                  <div key={o.key} className="flex justify-end">
                    <div className="max-w-[85%] space-y-1">
                      <div className={cn('rounded-2xl rounded-br-md px-4 py-2.5 text-sm', o.status === 'failed' ? 'border border-destructive/50 bg-destructive/10 text-foreground' : 'bg-primary/80 text-primary-foreground')}>
                        <p className="whitespace-pre-wrap break-words">{o.body}</p>
                      </div>
                      {o.status === 'sending' ? (
                        <p className="text-right text-xs text-muted-foreground">Sending…</p>
                      ) : (
                        <p role="alert" className="flex items-center justify-end gap-2 text-xs text-destructive">
                          Not sent
                          <button
                            type="button"
                            className="min-h-11 px-2 font-bold underline"
                            onClick={() => {
                              if (sending.current) return
                              sending.current = true
                              deliver(o)
                            }}
                          >
                            Retry
                          </button>
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>

          <div className="space-y-2 border-t border-border p-4">
            <label htmlFor="message-body" className="sr-only">
              Message to AVDAN
            </label>
            <Textarea
              id="message-body"
              value={draft}
              maxLength={MAX_MESSAGE_LENGTH}
              rows={3}
              placeholder="Write to AVDAN…"
              aria-describedby="message-hint"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault()
                  submit()
                }
              }}
            />
            <div className="flex items-center justify-between gap-3">
              <p id="message-hint" className="text-xs text-muted-foreground">
                Ctrl / ⌘ + Enter to send ·{' '}
                <span className={counterTone} aria-live="polite">
                  {length.toLocaleString()}/{MAX_MESSAGE_LENGTH.toLocaleString()}
                </span>
              </p>
              <Button type="button" className="min-h-11" onClick={submit} disabled={!draft.trim() || busy}>
                <Send className="mr-2 h-4 w-4" aria-hidden />
                {busy ? 'Sending…' : 'Send'}
              </Button>
            </div>
          </div>
        </Card>

        <aside className="rounded-2xl border border-border bg-card p-5 shadow-card">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" aria-hidden />
            <h2 className="text-base font-bold text-foreground">Keep your account safe</h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Share the order ID when asking about an order. Keep passwords, verification codes and bank details private. AVDAN
            will never ask for them here.
          </p>
        </aside>
      </div>
    </div>
  )
}
