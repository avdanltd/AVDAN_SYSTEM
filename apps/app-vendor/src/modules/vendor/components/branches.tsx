import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Box, Btn, Field, Icon, LinkBtn, Notice, Pill, Sheet, ShimmerBlock, Txt, toast, useDesign } from '@avdan/mobile'

import { useOnline } from '../hooks/use-account'
import { useBranchActions, useBusinessSuggestions, useMyBusiness } from '../hooks/use-vendor'
import { ErrorBlock, LoadingBlocks, ProfileFrame } from './profile-kit'

type Pick = { kind: 'business' | 'vendor' | 'brand'; id?: string; name: string }

/**
 * "Is this store a branch of another business?" Each branch stays its own store (own login,
 * products, orders and money); AVDAN links them so customers see one brand. A request is checked
 * by AVDAN before anything changes.
 */
export function Branches() {
  const { t } = useDesign()
  const online = useOnline()
  const q = useMyBusiness()
  const { request, cancel, leave } = useBranchActions()
  const [search, setSearch] = useState('')
  const [pick, setPick] = useState<Pick | null>(null)
  const [note, setNote] = useState('')
  const [leaveOpen, setLeaveOpen] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const sugg = useBusinessSuggestions(search)

  if (q.isLoading) {
    return (
      <ProfileFrame title="Branches">
        <LoadingBlocks rows={[110, 150]} />
      </ProfileFrame>
    )
  }
  if (q.isError || !q.data) {
    return (
      <ProfileFrame title="Branches">
        <ErrorBlock title="Couldn’t load your branch status" onRetry={() => void q.refetch()} />
      </ProfileFrame>
    )
  }

  const { business, request: latest } = q.data
  const pending = latest?.status === 'pending'
  const term = search.trim()
  const message = (e: unknown) => (e instanceof Error ? e.message : 'Please try again.')

  const submit = () => {
    if (!pick) return
    setActionError(null)
    request.mutate(
      {
        ...(pick.kind === 'business' ? { business_id: pick.id } : {}),
        ...(pick.kind === 'vendor' ? { vendor_id: pick.id } : {}),
        ...(pick.kind === 'brand' ? { brand_name: pick.name } : {}),
        note: note.trim() || undefined,
      },
      {
        onSuccess: () => {
          toast.success('Sent to AVDAN', 'We will check it and let you know.')
          setPick(null)
          setSearch('')
          setNote('')
        },
        onError: (e) => setActionError(message(e)),
      },
    )
  }

  const body = business ? (
    <Box style={{ gap: 12 }}>
      <View style={styles.row}>
        <Icon name="verified" size={20} color={t.green} />
        <Txt bold style={{ flex: 1 }}>You are a branch of {business.name}</Txt>
        <Pill label="Linked" tone="ok" />
      </View>
      {business.branches.map((b) => (
        <View key={b.vendor_id} style={styles.branch}>
          <View style={{ flex: 1 }}>
            <Txt bold={b.is_you}>{b.name}{b.is_you ? ' (this store)' : ''}</Txt>
            <Txt variant="small" color="muted">{b.place || 'Location not set'}</Txt>
          </View>
        </View>
      ))}
      <Btn variant="secondary" label="Leave this business" disabled={!online} onPress={() => { setActionError(null); setLeaveOpen(true) }} />
    </Box>
  ) : pending ? (
    <Box style={{ gap: 12 }}>
      <View style={styles.row}>
        <Icon name="clock" size={20} color={t.warn} />
        <Txt bold style={{ flex: 1 }}>Waiting for AVDAN</Txt>
        <Pill label="Pending" tone="warn" />
      </View>
      <Txt color="muted">
        You asked to be linked as a branch of {latest?.target_name}. We will check it and let you know. You may be asked for proof in Messages.
      </Txt>
      {actionError ? <Notice tone="danger" icon="info">{actionError}</Notice> : null}
      <Btn
        variant="secondary"
        label="Cancel request"
        busy={cancel.isPending}
        busyLabel="Cancelling"
        disabled={!online}
        onPress={() => {
          setActionError(null)
          cancel.mutate(undefined, { onError: (e) => setActionError(message(e)) })
        }}
      />
    </Box>
  ) : (
    <Box style={{ gap: 14 }}>
      <Txt bold>Is this store a branch of another business?</Txt>
      {latest?.status === 'rejected' ? (
        <Notice tone="danger" icon="info">
          Your last request was not approved{latest.reason ? `: ${latest.reason}` : '.'}
        </Notice>
      ) : null}
      <Field
        label="Business name"
        icon="search"
        value={pick ? pick.name : search}
        onChangeText={(v) => {
          setSearch(v)
          setPick(null)
          setActionError(null)
        }}
        placeholder="Start typing the business name"
      />
      {!pick && term.length >= 2 ? (
        <View style={{ gap: 8 }}>
          {sugg.isFetching && !sugg.data ? (
            <>
              <ShimmerBlock height={56} radius={14} />
              <ShimmerBlock height={56} radius={14} />
            </>
          ) : (
            <>
              {(sugg.data ?? []).map((s) => (
                <Pressable
                  key={`${s.kind}-${s.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.name}. ${s.detail}`}
                  onPress={() => setPick({ kind: s.kind === 'vendor' ? 'vendor' : 'business', id: s.id, name: s.name })}
                  style={({ pressed }) => [styles.suggest, { borderColor: t.line, opacity: pressed ? 0.6 : 1 }]}
                >
                  <Txt bold>{s.name}</Txt>
                  <Txt variant="small" color="muted" numberOfLines={1}>{s.detail}</Txt>
                </Pressable>
              ))}
              {sugg.isError ? (
                <Notice tone="warn" icon="offline">Could not search right now. You can still send your business name below.</Notice>
              ) : sugg.data && sugg.data.length === 0 ? (
                <Txt variant="small" color="muted">No listed business matches “{term}”.</Txt>
              ) : null}
              <Pressable
                accessibilityRole="button"
                onPress={() => setPick({ kind: 'brand', name: term })}
                style={({ pressed }) => [styles.suggest, { borderColor: t.line, opacity: pressed ? 0.6 : 1 }]}
              >
                <Txt color="muted">My business isn’t listed: use “{term}”</Txt>
              </Pressable>
            </>
          )}
        </View>
      ) : null}
      {pick ? (
        <View style={{ gap: 12 }}>
          <Txt color="muted">Request to be linked as a branch of {pick.name}</Txt>
          <Field
            label="Note (optional)"
            value={note}
            onChangeText={setNote}
            placeholder="Anything that helps us confirm it"
            multiline
            maxLength={1000}
            textAlignVertical="top"
            style={{ minHeight: 70 }}
          />
          {actionError ? <Notice tone="danger" icon="info">{actionError}</Notice> : null}
          <Btn label="Request to join" busy={request.isPending} busyLabel="Sending" disabled={!online} onPress={submit} />
          <View style={{ alignItems: 'center' }}>
            <LinkBtn label="Choose a different business" size={15} onPress={() => setPick(null)} />
          </View>
        </View>
      ) : null}
      <Txt variant="caption" color="muted">Not a branch of anything? You do not need to do anything: your store shows on its own.</Txt>
    </Box>
  )

  return (
    <ProfileFrame title="Branches" onRefresh={() => void q.refetch()} refreshing={q.isRefetching}>
      <Txt color="muted">
        If your business has other stores on AVDAN, link them so customers see one brand with all its branches. Each branch keeps its own login, products, orders and money.
      </Txt>
      {body}

      <Sheet visible={leaveOpen} title="Leave this business?" onClose={() => !leave.isPending && setLeaveOpen(false)}>
        <Txt color="muted">
          Your store will show to customers on its own again. Your products, orders and money are not affected, and the other branches stay linked.
        </Txt>
        {actionError ? <Notice tone="danger" icon="info">{actionError}</Notice> : null}
        <Btn
          label="Leave business"
          variant="danger"
          busy={leave.isPending}
          busyLabel="Leaving"
          onPress={() =>
            leave.mutate(undefined, {
              onSuccess: () => setLeaveOpen(false),
              onError: (e) => setActionError(message(e)),
            })
          }
        />
        <View style={{ alignItems: 'center' }}>
          <LinkBtn label="Stay linked" size={15} onPress={() => setLeaveOpen(false)} />
        </View>
      </Sheet>
    </ProfileFrame>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  branch: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  suggest: { borderWidth: 1, borderRadius: 14, padding: 13, gap: 2, minHeight: 48 },
})
