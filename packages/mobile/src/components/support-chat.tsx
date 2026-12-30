import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'

import { ActionBar, EmptyBlock, Icon, Notice, ShimmerBlock, Toolbar, Txt, designFont, useDesign } from '../design'
import { apiClient } from '../lib/api-client'
import { uploadSupportImage } from '../lib/uploads'
import { WsClient } from '../lib/ws-client'

const MAX = 2000

export interface PickedPhoto {
  uri: string
  fileSize: number
  mimeType?: string | null
}

interface ChatMessage {
  id: string
  client_id: string | null
  sender_role: 'user' | 'staff'
  body: string | null
  has_image: boolean
  created_at: string
  delivered_at: string | null
  read_at: string | null
  /** Set on a message that has not reached the server yet. */
  local?: 'sending' | 'failed'
  localUri?: string
}

interface ConversationResponse {
  conversation: { id: string }
  messages: ChatMessage[]
}

type Incoming =
  | { type: 'message'; message: ChatMessage }
  | { type: 'typing'; from: 'user' | 'staff' }
  | { type: 'delivered' | 'read'; message_ids: string[] }

const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' })
const newKey = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

function upsert(list: ChatMessage[], next: ChatMessage): ChatMessage[] {
  const at = list.findIndex((m) => m.id === next.id || (next.client_id && m.client_id === next.client_id))
  if (at === -1) return [...list, next]
  const copy = list.slice()
  copy[at] = { ...copy[at], ...next, local: undefined }
  return copy
}

function Photo({ message }: { message: ChatMessage }) {
  const q = useQuery({
    enabled: !message.local && message.has_image,
    queryKey: ['support-photo', message.id],
    queryFn: () => apiClient.get<{ url: string }>(`/support/messages/${message.id}/image`),
    staleTime: 10 * 60_000,
  })
  const uri = message.localUri ?? q.data?.url
  if (!uri) return <ShimmerBlock height={160} width={200} radius={12} />
  return <Image source={{ uri }} style={styles.photo} resizeMode="cover" accessibilityLabel="Photo" />
}

/**
 * Live chat with the AVDAN support team, shared by every app. Messages are sent over REST so none
 * is lost if the socket drops; the socket delivers replies, typing and the sent / delivered / read
 * ticks as they happen, and a reconnect refetches whatever was missed.
 *
 * `pickPhoto` is supplied by an app that has the image picker built in. Without it the photo
 * button is hidden, so the screen still works in a build that predates the picker.
 */
export function SupportChatScreen({ onBack, pickPhoto }: { onBack: () => void; pickPhoto?: () => Promise<PickedPhoto | null> }) {
  const { t } = useDesign()
  const q = useQuery({
    queryKey: ['support-conversation'],
    queryFn: () => apiClient.get<ConversationResponse>('/support/conversation'),
    staleTime: 0,
  })
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [staffTyping, setStaffTyping] = useState(false)
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null)
  const ws = useRef<WsClient | null>(null)
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastTypingSent = useRef(0)
  const seen = useRef(new Set<string>())

  const merge = useCallback((server: ChatMessage[]) => {
    setMessages((cur) => {
      const pending = cur.filter((m) => m.local && !server.some((s) => s.client_id && s.client_id === m.client_id))
      return [...server, ...pending]
    })
  }, [])

  useEffect(() => {
    if (q.data) merge(q.data.messages)
  }, [q.data, merge])

  const markRead = useCallback(() => {
    void apiClient.post('/support/read', {}).catch(() => undefined)
  }, [])

  // Acknowledge delivery of every reply we have not acknowledged, and tell the server we read them.
  useEffect(() => {
    const fresh = messages.filter((m) => m.sender_role === 'staff' && !m.local && !seen.current.has(m.id))
    if (fresh.length === 0) return
    fresh.forEach((m) => seen.current.add(m.id))
    ws.current?.send({ type: 'ack', ids: fresh.map((m) => m.id) })
    markRead()
  }, [messages, markRead])

  useEffect(() => {
    const socket = new WsClient()
    ws.current = socket
    const off = socket.on((raw) => {
      const event = raw as Incoming
      if (event.type === 'message') {
        setMessages((cur) => upsert(cur, event.message))
      } else if (event.type === 'typing' && event.from === 'staff') {
        setStaffTyping(true)
        if (typingTimer.current) clearTimeout(typingTimer.current)
        typingTimer.current = setTimeout(() => setStaffTyping(false), 4000)
      } else if (event.type === 'delivered' || event.type === 'read') {
        const ids = new Set(event.message_ids)
        const at = new Date().toISOString()
        setMessages((cur) =>
          cur.map((m) =>
            ids.has(m.id)
              ? { ...m, delivered_at: m.delivered_at ?? at, read_at: event.type === 'read' ? at : m.read_at }
              : m,
          ),
        )
      }
    })
    let first = true
    const offOpen = socket.onOpen(() => {
      if (first) {
        first = false
        return
      }
      void q.refetch() // the socket was down — pick up anything that arrived meanwhile
    })
    void socket.connect('/chat')
    return () => {
      off()
      offOpen()
      socket.disconnect()
      if (typingTimer.current) clearTimeout(typingTimer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    scroller.current?.scrollToEnd({ animated: true })
  }, [messages.length, staffTyping])

  const deliver = useCallback(async (m: ChatMessage) => {
    setMessages((cur) => cur.map((x) => (x.client_id === m.client_id ? { ...x, local: 'sending' } : x)))
    try {
      let imageKey: string | undefined
      if (m.localUri) imageKey = await uploadSupportImage({ uri: m.localUri, fileSize: 0 })
      const saved = await apiClient.post<ChatMessage>('/support/messages', {
        body: m.body ?? undefined,
        image_key: imageKey,
        client_id: m.client_id,
      })
      setMessages((cur) => upsert(cur, { ...saved, localUri: m.localUri }))
    } catch {
      setMessages((cur) => cur.map((x) => (x.client_id === m.client_id ? { ...x, local: 'failed' } : x)))
    }
  }, [])

  const submit = () => {
    const body = draft.trim()
    if (!body) return
    const m: ChatMessage = {
      id: `local-${newKey()}`, client_id: newKey(), sender_role: 'user', body, has_image: false,
      created_at: new Date().toISOString(), delivered_at: null, read_at: null, local: 'sending',
    }
    setMessages((cur) => [...cur, m])
    setDraft('')
    void deliver(m)
  }

  const attach = async () => {
    const photo = await pickPhoto?.()
    if (!photo) return
    const m: ChatMessage = {
      id: `local-${newKey()}`, client_id: newKey(), sender_role: 'user', body: null, has_image: true,
      created_at: new Date().toISOString(), delivered_at: null, read_at: null, local: 'sending', localUri: photo.uri,
    }
    setMessages((cur) => [...cur, m])
    void (async () => {
      try {
        const key = await uploadSupportImage(photo)
        const saved = await apiClient.post<ChatMessage>('/support/messages', { image_key: key, client_id: m.client_id })
        setMessages((cur) => upsert(cur, { ...saved, localUri: photo.uri }))
      } catch {
        setMessages((cur) => cur.map((x) => (x.client_id === m.client_id ? { ...x, local: 'failed' } : x)))
      }
    })()
  }

  const onType = (text: string) => {
    setDraft(text)
    const now = Date.now()
    if (text && now - lastTypingSent.current > 2500) {
      lastTypingSent.current = now
      ws.current?.send({ type: 'typing' })
    }
  }

  const tick = (m: ChatMessage) => {
    if (m.local === 'failed') return 'Not sent'
    if (m.local === 'sending') return 'Sending…'
    if (m.read_at) return '✓✓ Read'
    if (m.delivered_at) return '✓✓ Delivered'
    return '✓ Sent'
  }

  const sendOff = !draft.trim()
  const ordered = useMemo(() => messages, [messages])
  const empty = !q.isLoading && ordered.length === 0

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Toolbar title="AVDAN Support" onBack={onBack} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scroller} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {q.isLoading ? (
            <View style={{ gap: 12 }}>
              <ShimmerBlock height={60} width="70%" radius={18} />
              <ShimmerBlock height={44} width="55%" radius={18} />
            </View>
          ) : q.isError && ordered.length === 0 ? (
            <EmptyBlock icon="offline" title="Couldn’t open support chat" text="Check your connection and try again." action="Try again" onAction={() => void q.refetch()} />
          ) : empty ? (
            <EmptyBlock icon="mail" title="How can we help?" text="Send us a message and the AVDAN team will reply here. You’ll see when we’ve read it." />
          ) : (
            ordered.map((m) => {
              const mine = m.sender_role === 'user'
              return (
                <View key={m.client_id ?? m.id} style={[styles.row, mine ? styles.mine : styles.theirs]}>
                  <View
                    style={[
                      styles.bubble,
                      { backgroundColor: mine ? t.faint : t.soft, borderColor: m.local === 'failed' ? t.red : 'transparent', borderWidth: m.local === 'failed' ? 1 : 0, opacity: m.local === 'sending' ? 0.7 : 1 },
                      mine ? { borderBottomRightRadius: 6 } : { borderBottomLeftRadius: 6 },
                    ]}
                  >
                    {m.has_image ? <Photo message={m} /> : null}
                    {m.body ? <Txt selectable>{m.body}</Txt> : null}
                    <Txt variant="caption" color={m.local === 'failed' ? 'red' : m.read_at && mine ? 'blue' : 'muted'}>
                      {mine ? `${tick(m)} · ${clock(m.created_at)}` : `AVDAN Support · ${clock(m.created_at)}`}
                    </Txt>
                    {m.local === 'failed' ? (
                      <Pressable onPress={() => void deliver(m)} accessibilityRole="button" accessibilityLabel="Retry sending">
                        <Txt variant="small" color="blue" bold>Tap to retry</Txt>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              )
            })
          )}
          {staffTyping ? <Txt variant="caption" color="muted">AVDAN Support is typing…</Txt> : null}
          {q.isError && ordered.length > 0 ? <Notice tone="warn" icon="offline">Could not refresh. Showing what we have.</Notice> : null}
        </ScrollView>
        <ActionBar>
          <View style={styles.composer}>
            {pickPhoto ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Attach a photo" onPress={() => void attach()} style={[styles.send, { backgroundColor: t.soft }]}>
                <Icon name="plus" size={22} color={t.muted} />
              </Pressable>
            ) : null}
            <TextInput
              accessibilityLabel="Write to AVDAN Support"
              value={draft}
              onChangeText={onType}
              placeholder="Write a message…"
              placeholderTextColor={t.muted}
              multiline
              maxLength={MAX}
              style={[styles.input, { color: t.ink, borderColor: t.line, backgroundColor: t.bg, fontFamily: designFont.regular }]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send message"
              accessibilityState={{ disabled: sendOff }}
              disabled={sendOff}
              onPress={submit}
              style={[styles.send, { backgroundColor: sendOff ? t.soft : t.primary }]}
            >
              <Icon name="send" size={22} color={sendOff ? t.muted : '#ffffff'} />
            </Pressable>
          </View>
        </ActionBar>
      </KeyboardAvoidingView>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { padding: 18, gap: 12, flexGrow: 1 },
  row: { flexDirection: 'row' },
  mine: { justifyContent: 'flex-end' },
  theirs: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '86%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, gap: 4 },
  photo: { width: 200, height: 160, borderRadius: 12 },
  send: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: { flex: 1, minHeight: 48, maxHeight: 130, borderWidth: 1, borderRadius: 14, paddingHorizontal: 13, paddingTop: 12, paddingBottom: 12, fontSize: 15 },
})
