'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, CheckCheck, Loader2, Paperclip, Send } from 'lucide-react'

import { cn } from '../../lib/utils'

export interface ChatMessage {
  id: string
  conversation_id?: string
  client_id: string | null
  sender_role: 'user' | 'staff'
  body: string | null
  has_image: boolean
  internal?: boolean
  created_at: string
  delivered_at: string | null
  read_at: string | null
  local?: 'sending' | 'failed'
  localUrl?: string
}

/** The two calls the chat needs; each app passes its own `apiClient`. */
export interface ChatApi {
  get<T>(endpoint: string): Promise<T>
  post<T>(endpoint: string, body: unknown): Promise<T>
}

interface Loaded {
  conversation: { id: string }
  messages: ChatMessage[]
}

type Incoming =
  | { type: 'message'; message: ChatMessage }
  | { type: 'typing'; from: 'user' | 'staff'; conversation_id: string }
  | { type: 'delivered' | 'read'; conversation_id: string; message_ids: string[] }

const newKey = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

function upsert(list: ChatMessage[], next: ChatMessage): ChatMessage[] {
  const at = list.findIndex((m) => m.id === next.id || (next.client_id && m.client_id === next.client_id))
  if (at === -1) return [...list, next]
  const copy = list.slice()
  copy[at] = { ...copy[at], ...next, local: undefined }
  return copy
}

interface ThreadOptions {
  api: ChatApi
  /** Full websocket URL of the chat socket, e.g. wss://api.avdanstore.com/ws/chat */
  wsUrl: string
  /** 'user' is a customer/vendor/rider/hub; 'staff' answers from the admin inbox. */
  as: 'user' | 'staff'
  /** Required for staff: the conversation being answered. */
  conversationId?: string
}

/** One support thread: history, the live socket, optimistic sends, delivery and read ticks. */
export function useSupportThread({ api, wsUrl, as, conversationId }: ThreadOptions) {
  const staff = as === 'staff'
  const base = staff ? `/admin/support/conversations/${conversationId}` : '/support'
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [typing, setTyping] = useState(false)
  const socket = useRef<WebSocket | null>(null)
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastTypingSent = useRef(0)
  const acked = useRef(new Set<string>())
  const convId = useRef<string | undefined>(conversationId)
  const otherSide = staff ? 'user' : 'staff'

  const load = useCallback(async () => {
    try {
      const data = await api.get<Loaded>(staff ? base : '/support/conversation')
      convId.current = data.conversation.id
      setMessages((cur) => {
        const pending = cur.filter((m) => m.local && !data.messages.some((s) => s.client_id && s.client_id === m.client_id))
        return [...data.messages, ...pending]
      })
      setFailed(false)
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [api, base, staff])

  const send = useCallback((frame: Record<string, unknown>) => {
    if (socket.current?.readyState === WebSocket.OPEN) {
      socket.current.send(JSON.stringify({ ...frame, ...(staff ? { conversation_id: convId.current } : {}) }))
    }
  }, [staff])

  useEffect(() => {
    setMessages([])
    setLoading(true)
    acked.current = new Set()
    void load()
  }, [load])

  useEffect(() => {
    let closed = false
    let attempts = 0
    let retry: ReturnType<typeof setTimeout> | undefined
    let first = true

    const connect = () => {
      const ws = new WebSocket(wsUrl)
      socket.current = ws
      ws.onopen = () => {
        attempts = 0
        if (!first) void load() // pick up whatever arrived while the socket was down
        first = false
      }
      ws.onmessage = (event: MessageEvent<string>) => {
        const data = JSON.parse(event.data) as Incoming
        const mine = convId.current
        if (data.type === 'message') {
          if (staff && data.message.conversation_id !== mine) return
          setMessages((cur) => upsert(cur, data.message))
        } else if (data.type === 'typing') {
          if (data.from !== otherSide || (staff && data.conversation_id !== mine)) return
          setTyping(true)
          if (typingTimer.current) clearTimeout(typingTimer.current)
          typingTimer.current = setTimeout(() => setTyping(false), 4000)
        } else if (data.type === 'delivered' || data.type === 'read') {
          if (staff && data.conversation_id !== mine) return
          const ids = new Set(data.message_ids)
          const at = new Date().toISOString()
          setMessages((cur) =>
            cur.map((m) =>
              ids.has(m.id) ? { ...m, delivered_at: m.delivered_at ?? at, read_at: data.type === 'read' ? at : m.read_at } : m,
            ),
          )
        }
      }
      ws.onclose = () => {
        if (closed) return
        const delay = Math.min(1000 * 2 ** attempts, 30_000)
        attempts += 1
        retry = setTimeout(connect, delay)
      }
    }
    connect()
    return () => {
      closed = true
      if (retry) clearTimeout(retry)
      if (typingTimer.current) clearTimeout(typingTimer.current)
      socket.current?.close()
    }
  }, [wsUrl, load, staff, otherSide])

  // Acknowledge and read what the other side sent while this thread is open.
  useEffect(() => {
    const fresh = messages.filter((m) => m.sender_role === otherSide && !m.local && !m.internal && !acked.current.has(m.id))
    if (fresh.length === 0) return
    fresh.forEach((m) => acked.current.add(m.id))
    send({ type: 'ack', ids: fresh.map((m) => m.id) })
    void api.post(`${base}/read`, {}).catch(() => undefined)
  }, [messages, otherSide, send, api, base])

  const post = useCallback(
    async (m: ChatMessage, file?: File) => {
      setMessages((cur) => cur.map((x) => (x.client_id === m.client_id ? { ...x, local: 'sending' } : x)))
      try {
        let imageKey: string | undefined
        if (file) {
          const presigned = await api.post<{ upload_url: string; key: string; content_type: string }>(
            '/support/images/presign',
            { content_type: file.type, content_length: file.size, conversation_id: staff ? convId.current : undefined },
          )
          const put = await fetch(presigned.upload_url, { method: 'PUT', headers: { 'Content-Type': presigned.content_type }, body: file })
          if (!put.ok) throw new Error('upload failed')
          imageKey = presigned.key
        }
        const saved = await api.post<ChatMessage>(`${base}/messages`, {
          body: m.body ?? undefined, image_key: imageKey, client_id: m.client_id, internal: m.internal || undefined,
        })
        setMessages((cur) => upsert(cur, { ...saved, localUrl: m.localUrl }))
      } catch {
        setMessages((cur) => cur.map((x) => (x.client_id === m.client_id ? { ...x, local: 'failed' } : x)))
      }
    },
    [api, base, staff],
  )

  const sendText = useCallback(
    (body: string, internal = false) => {
      const m: ChatMessage = {
        id: `local-${newKey()}`, client_id: newKey(), sender_role: otherSide === 'staff' ? 'user' : 'staff', body,
        has_image: false, internal, created_at: new Date().toISOString(), delivered_at: null, read_at: null, local: 'sending',
      }
      setMessages((cur) => [...cur, m])
      void post(m)
    },
    [post, otherSide],
  )

  const sendPhoto = useCallback(
    (file: File) => {
      const m: ChatMessage = {
        id: `local-${newKey()}`, client_id: newKey(), sender_role: otherSide === 'staff' ? 'user' : 'staff', body: null,
        has_image: true, created_at: new Date().toISOString(), delivered_at: null, read_at: null, local: 'sending',
        localUrl: URL.createObjectURL(file),
      }
      setMessages((cur) => [...cur, m])
      void post(m, file)
    },
    [post, otherSide],
  )

  const retry = useCallback((m: ChatMessage) => void post(m), [post])

  const notifyTyping = useCallback(() => {
    const now = Date.now()
    if (now - lastTypingSent.current > 2500) {
      lastTypingSent.current = now
      send({ type: 'typing' })
    }
  }, [send])

  return { messages, loading, failed, typing, sendText, sendPhoto, retry, notifyTyping, reload: load }
}

function Tick({ m }: { m: ChatMessage }) {
  if (m.local === 'sending') return <Loader2 className="h-3 w-3 animate-spin" aria-label="Sending" />
  if (m.read_at) return <CheckCheck className="h-3.5 w-3.5 text-sky-400" aria-label="Read" />
  if (m.delivered_at) return <CheckCheck className="h-3.5 w-3.5" aria-label="Delivered" />
  return <Check className="h-3.5 w-3.5" aria-label="Sent" />
}

function Photo({ m, api }: { m: ChatMessage; api: ChatApi }) {
  const [url, setUrl] = useState<string | null>(m.localUrl ?? null)
  useEffect(() => {
    if (m.localUrl || m.local || !m.has_image) return
    let live = true
    api.get<{ url: string }>(`/support/messages/${m.id}/image`).then((r) => live && setUrl(r.url)).catch(() => undefined)
    return () => {
      live = false
    }
  }, [m.id, m.localUrl, m.local, m.has_image, api])
  if (!url) return <div className="h-40 w-52 animate-pulse rounded-lg bg-black/10" />
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="Attached photo" className="max-h-64 max-w-full rounded-lg object-cover" />
}

const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' })

/** The conversation view and composer. `as` decides which side's messages sit on the right. */
export function SupportThread({
  api, wsUrl, as, conversationId, className, allowNotes, quickReplies,
}: ThreadOptions & { className?: string; allowNotes?: boolean; quickReplies?: { label: string; text: string }[] }) {
  const thread = useSupportThread({ api, wsUrl, as, conversationId })
  const [draft, setDraft] = useState('')
  const [note, setNote] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const mineRole = as
  const items = useMemo(() => thread.messages, [thread.messages])

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [items.length, thread.typing])

  const submit = () => {
    const body = draft.trim()
    if (!body) return
    thread.sendText(body, note)
    setDraft('')
  }

  return (
    <div className={cn('flex h-full min-h-[24rem] flex-col rounded-xl border bg-card', className)}>
      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {thread.loading ? (
          <div className="flex justify-center py-10 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>
        ) : thread.failed && items.length === 0 ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            Couldn’t open the chat. <button className="font-medium text-primary hover:underline" onClick={() => void thread.reload()}>Try again</button>
          </div>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            {as === 'user' ? 'Send us a message and the AVDAN team will reply here.' : 'No messages yet.'}
          </p>
        ) : (
          items.map((m) => {
            const mine = m.sender_role === mineRole
            return (
              <div key={m.client_id ?? m.id} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
                <div
                  className={cn(
                    'max-w-[85%] space-y-1 rounded-2xl px-3.5 py-2 text-sm',
                    m.internal ? 'bg-amber-100 text-amber-950' : mine ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground',
                    m.local === 'failed' && 'ring-1 ring-destructive',
                  )}
                >
                  {m.internal ? <p className="text-[11px] font-semibold uppercase tracking-wide">Internal note</p> : null}
                  {m.has_image ? <Photo m={m} api={api} /> : null}
                  {m.body ? <p className="whitespace-pre-wrap break-words">{m.body}</p> : null}
                  <div className={cn('flex items-center justify-end gap-1 text-[11px]', mine && !m.internal ? 'opacity-80' : 'text-muted-foreground')}>
                    <span>{clock(m.created_at)}</span>
                    {mine && !m.internal ? <Tick m={m} /> : null}
                  </div>
                  {m.local === 'failed' ? (
                    <button className="text-xs font-semibold underline" onClick={() => thread.retry(m)}>Not sent — tap to retry</button>
                  ) : null}
                </div>
              </div>
            )
          })
        )}
        {thread.typing ? <p className="text-xs text-muted-foreground">{as === 'user' ? 'AVDAN Support' : 'They'} {as === 'user' ? 'is' : 'are'} typing…</p> : null}
        <div ref={end} />
      </div>
      <div className="border-t p-3">
        {quickReplies?.length ? (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {quickReplies.map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => setDraft(q.text)}
                className="rounded-full border px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-muted"
              >
                {q.label}
              </button>
            ))}
          </div>
        ) : null}
        {allowNotes ? (
          <label className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
            <input type="checkbox" checked={note} onChange={(e) => setNote(e.target.checked)} /> Internal note (the customer won’t see it)
          </label>
        ) : null}
        <div className="flex items-end gap-2">
          <input
            ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) thread.sendPhoto(f)
              e.target.value = ''
            }}
          />
          <button type="button" aria-label="Attach a photo" onClick={() => file.current?.click()} className="rounded-lg p-2.5 text-muted-foreground hover:bg-muted">
            <Paperclip className="h-5 w-5" />
          </button>
          <textarea
            value={draft}
            maxLength={2000}
            rows={1}
            aria-label="Write a message"
            placeholder="Write a message…"
            onChange={(e) => {
              setDraft(e.target.value)
              if (e.target.value) thread.notifyTyping()
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                submit()
              }
            }}
            className="max-h-32 min-h-[2.75rem] flex-1 resize-none rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          <button
            type="button" aria-label="Send message" onClick={submit} disabled={!draft.trim()}
            className="rounded-lg bg-primary p-2.5 text-primary-foreground disabled:opacity-40"
          >
            <Send className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  )
}

/** A person's own chat with AVDAN Support. */
export function SupportChat({ api, wsUrl, className }: { api: ChatApi; wsUrl: string; className?: string }) {
  return <SupportThread api={api} wsUrl={wsUrl} as="user" className={className} />
}
