'use client'

import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, MessageSquare, UserCheck } from 'lucide-react'

import { Button, PageHeader, Skeleton, SupportThread, cn, formatAgo, toast } from '@avdan/ui'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { apiClient } from '@/lib/api-client'
import { useSession } from '@/modules/auth/hooks/use-session'
import { supportService, type InboxConversation } from '../services/support.service'

const WS_URL = `${process.env.NEXT_PUBLIC_WS_URL ?? 'ws://localhost:8000/ws'}/chat`
const SCOPES = [
  { id: 'unassigned', label: 'Unassigned' },
  { id: 'mine', label: 'Mine' },
  { id: 'all', label: 'All' },
] as const

const STATUS_STYLE: Record<InboxConversation['status'], string> = {
  open: 'bg-amber-100 text-amber-900',
  waiting: 'bg-sky-100 text-sky-900',
  resolved: 'bg-emerald-100 text-emerald-900',
}

/** The shared support inbox: every staff member sees every chat, claims what they take, and
 *  answers in real time. */
export function SupportInboxPage() {
  const qc = useQueryClient()
  const { user } = useSession()
  const [scope, setScope] = useState<(typeof SCOPES)[number]['id']>('unassigned')
  const [selected, setSelected] = useState<string | null>(null)
  const [available, setAvailable] = useState(false)

  const list = useQuery({
    queryKey: ['support-inbox', scope],
    queryFn: () => supportService.inbox(scope),
    refetchInterval: 30_000,
  })

  // New messages and status changes arrive live; refresh the list when one does.
  useEffect(() => {
    const ws = new WebSocket(WS_URL)
    ws.onmessage = (e: MessageEvent<string>) => {
      const data = JSON.parse(e.data) as { type: string }
      if (data.type === 'conversation') void qc.invalidateQueries({ queryKey: ['support-inbox'] })
    }
    return () => ws.close()
  }, [qc])

  const refresh = () => void qc.invalidateQueries({ queryKey: ['support-inbox'] })
  const claim = useMutation({ mutationFn: supportService.claim, onSuccess: refresh, onError: () => toast.error('Could not claim this chat') })
  const resolve = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => supportService.setStatus(id, status),
    onSuccess: refresh,
    onError: () => toast.error('Could not update this chat'),
  })
  const availability = useMutation({
    mutationFn: supportService.setAvailability,
    onSuccess: (_d, v) => setAvailable(v),
    onError: () => toast.error('Could not change your availability'),
  })

  const items = list.data?.items ?? []
  const current = items.find((c) => c.id === selected) ?? null

  return (
    <PageWrapper>
      <PageHeader
        title="Support inbox"
        description="Chats from customers, vendors, riders and hubs. Claim a chat to answer it."
        actions={
          <Button variant={available ? 'default' : 'outline'} onClick={() => availability.mutate(!available)}>
            {available ? 'Available — taking chats' : 'Away'}
          </Button>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="space-y-3">
          <div className="flex gap-1 rounded-lg border bg-card p-1">
            {SCOPES.map((s) => (
              <button
                key={s.id}
                onClick={() => setScope(s.id)}
                className={cn('flex-1 rounded-md px-3 py-1.5 text-sm font-medium', scope === s.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted')}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="space-y-2">
            {list.isLoading ? (
              <Skeleton className="h-20 w-full" />
            ) : items.length === 0 ? (
              <p className="rounded-lg border p-6 text-center text-sm text-muted-foreground">No chats here.</p>
            ) : (
              items.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelected(c.id)}
                  className={cn('w-full rounded-lg border bg-card p-3 text-left hover:bg-muted', selected === c.id && 'ring-2 ring-primary')}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{c.user_name ?? 'Unknown'}</span>
                    {c.unread > 0 ? <span className="rounded-full bg-primary px-2 text-xs font-semibold text-primary-foreground">{c.unread}</span> : null}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">{c.last_message_preview}</p>
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span className={cn('rounded px-1.5 py-0.5 font-medium capitalize', STATUS_STYLE[c.status])}>{c.status}</span>
                    <span className="capitalize">{c.user_role}</span>
                    {c.last_message_at ? <span>· {formatAgo(c.last_message_at)}</span> : null}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="min-h-[32rem]">
          {current ? (
            <div className="flex h-[75vh] flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3">
                <div>
                  <p className="text-sm font-semibold">{current.user_name}</p>
                  <p className="text-xs capitalize text-muted-foreground">{current.user_role}</p>
                </div>
                <div className="flex gap-2">
                  {current.assignee_id !== user?.id ? (
                    <Button size="sm" variant="outline" onClick={() => claim.mutate(current.id)}>
                      <UserCheck className="mr-1.5 h-4 w-4" /> {current.assignee_id ? 'Take over' : 'Claim'}
                    </Button>
                  ) : null}
                  {current.status !== 'resolved' ? (
                    <Button size="sm" onClick={() => resolve.mutate({ id: current.id, status: 'resolved' })}>
                      <CheckCircle2 className="mr-1.5 h-4 w-4" /> Resolve
                    </Button>
                  ) : null}
                </div>
              </div>
              <SupportThread key={current.id} api={apiClient} wsUrl={WS_URL} as="staff" conversationId={current.id} allowNotes className="flex-1" />
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 rounded-xl border p-10 text-center text-muted-foreground">
              <MessageSquare className="h-8 w-8" />
              <p className="text-sm">Choose a chat to read and reply.</p>
            </div>
          )}
        </div>
      </div>
    </PageWrapper>
  )
}
