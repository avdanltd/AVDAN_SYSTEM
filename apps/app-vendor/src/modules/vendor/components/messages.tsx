import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { ActionBar, EmptyBlock, Icon, LinkBtn, Notice, ShimmerBlock, Txt, formatDateTime, isToday, useDesign, designFont } from '@avdan/mobile'

import { useOnline } from '../hooks/use-account'
import { useMessages, useSendMessage } from '../hooks/use-vendor'
import { ErrorBlock, ProfileFrame } from './profile-kit'

const MAX = 2000

interface Outgoing {
  key: string
  body: string
  status: 'sending' | 'failed'
}

function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' })
}

function dayLabel(iso: string): string {
  return isToday(iso) ? 'Today' : formatDateTime(iso).split(',')[0] ?? ''
}

/** Messages between this store and the AVDAN team, e.g. about fixing a store application. */
export function Messages() {
  const { t } = useDesign()
  const online = useOnline()
  const qc = useQueryClient()
  const q = useMessages()
  const { mutateAsync } = useSendMessage()
  const [draft, setDraft] = useState('')
  const [outgoing, setOutgoing] = useState<Outgoing[]>([])
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null)
  const messages = useMemo(() => q.data ?? [], [q.data])

  useEffect(() => {
    scroller.current?.scrollToEnd({ animated: true })
  }, [messages.length, outgoing.length])

  const deliver = async (key: string, body: string) => {
    setOutgoing((cur) => cur.map((o) => (o.key === key ? { ...o, status: 'sending' } : o)))
    try {
      await mutateAsync(body)
      // Wait for the real message to arrive before dropping the placeholder, so it never blinks out.
      await qc.refetchQueries({ queryKey: ['vendor-messages'] })
      setOutgoing((cur) => cur.filter((o) => o.key !== key))
    } catch {
      setOutgoing((cur) => cur.map((o) => (o.key === key ? { ...o, status: 'failed' } : o)))
    }
  }

  const submit = () => {
    const body = draft.trim()
    if (!body || !online) return
    const key = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    setOutgoing((cur) => [...cur, { key, body, status: 'sending' }])
    setDraft('')
    void deliver(key, body)
  }

  const bubble = (mine: boolean, body: string, meta: string, opts?: { failed?: boolean; sending?: boolean; retry?: () => void; discard?: () => void }) => (
    <View style={[styles.row, mine ? styles.mine : styles.theirs]}>
      <View
        style={[
          styles.bubble,
          { backgroundColor: mine ? t.faint : t.soft, borderColor: opts?.failed ? t.red : 'transparent', borderWidth: opts?.failed ? 1 : 0, opacity: opts?.sending ? 0.7 : 1 },
          mine ? { borderBottomRightRadius: 6 } : { borderBottomLeftRadius: 6 },
        ]}
      >
        <Txt selectable>{body}</Txt>
        <Txt variant="caption" color={opts?.failed ? 'red' : 'muted'}>{meta}</Txt>
        {opts?.failed ? (
          <View style={styles.failedRow}>
            <LinkBtn label="Retry" onPress={opts.retry} />
            <LinkBtn label="Discard" tone="red" onPress={opts.discard} />
          </View>
        ) : null}
      </View>
    </View>
  )

  const sendOff = !draft.trim() || !online
  const showEmpty = !q.isLoading && messages.length === 0 && outgoing.length === 0
  let lastDay = ''

  return (
    <ProfileFrame
      title="Messages"
      scrollRef={scroller}
      footer={
        <ActionBar>
          {draft.length >= MAX - 200 ? (
            <Txt variant="caption" color={draft.length >= MAX ? 'red' : 'muted'} accessibilityLiveRegion="polite" style={{ textAlign: 'right', marginBottom: 6 }}>
              {draft.length}/{MAX}{draft.length >= MAX ? ' · limit reached' : ''}
            </Txt>
          ) : null}
          <View style={styles.composer}>
            <TextInput
              accessibilityLabel="Write to AVDAN"
              value={draft}
              onChangeText={setDraft}
              placeholder="Write to AVDAN…"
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
      }
    >
      {q.isLoading ? (
        <View style={{ gap: 12 }}>
          <ShimmerBlock height={70} width="75%" radius={18} />
          <ShimmerBlock height={52} width="60%" radius={18} />
        </View>
      ) : q.isError && messages.length === 0 ? (
        <ErrorBlock title="Couldn’t load your messages" onRetry={() => void q.refetch()} />
      ) : showEmpty ? (
        <EmptyBlock icon="mail" title="No messages yet" text="If the AVDAN team needs anything from you, it will show up here. You can also write to us below." />
      ) : (
        <>
          {messages.map((m) => {
            const label = dayLabel(m.created_at)
            const head = label !== lastDay
            lastDay = label
            return (
              <View key={m.id} style={{ gap: 12 }}>
                {head ? <Txt variant="caption" color="muted" style={{ textAlign: 'center' }}>{label}</Txt> : null}
                {bubble(m.sender_role === 'vendor', m.body, `${m.sender_role === 'vendor' ? 'You' : 'AVDAN Support'} · ${clock(m.created_at)}`)}
              </View>
            )
          })}
          {outgoing.map((o) => (
            <View key={o.key}>
              {bubble(true, o.body, o.status === 'sending' ? 'Sending…' : 'Not sent. Check your connection.', {
                sending: o.status === 'sending',
                failed: o.status === 'failed',
                retry: () => void deliver(o.key, o.body),
                discard: () => setOutgoing((cur) => cur.filter((x) => x.key !== o.key)),
              })}
            </View>
          ))}
        </>
      )}
      {q.isError && messages.length > 0 ? <Notice tone="warn" icon="offline">Could not refresh. Showing what we have.</Notice> : null}
    </ProfileFrame>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  mine: { justifyContent: 'flex-end' },
  theirs: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '86%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, gap: 4 },
  send: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  failedRow: { flexDirection: 'row', gap: 12 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: { flex: 1, minHeight: 48, maxHeight: 130, borderWidth: 1, borderRadius: 14, paddingHorizontal: 13, paddingTop: 12, paddingBottom: 12, fontSize: 15 },
})
