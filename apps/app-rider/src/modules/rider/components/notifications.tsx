import { Pressable, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  Box, Bubble, EmptyBlock, LinkBtn, Txt, formatDateTime, useDesign, useNotificationInbox, type InboxNotification,
} from '@avdan/mobile'

import { ErrorCard, LoadingBlocks, ScreenFrame } from '@/components/screen-frame'

/** The rider's inbox. Opening an item marks it read and goes to its order when it names one. */
export function Notifications() {
  const { t } = useDesign()
  const router = useRouter()
  const inbox = useNotificationInbox()
  const items = inbox.data?.items ?? []
  const unread = inbox.data?.unread_count ?? 0

  const open = (n: InboxNotification) => {
    if (n.read_at === null) inbox.markRead.mutate(n.id)
    if (n.content.order_id) router.push({ pathname: '/orders/[id]', params: { id: n.content.order_id } })
  }

  return (
    <ScreenFrame title="Notifications" onRefresh={() => void inbox.refetch()} refreshing={inbox.isRefetching}>
      {inbox.isLoading ? (
        <LoadingBlocks />
      ) : inbox.isError && !inbox.data ? (
        <ErrorCard onRetry={() => void inbox.refetch()} />
      ) : items.length === 0 ? (
        <Box style={{ backgroundColor: t.soft }}>
          <EmptyBlock icon="bell" title="No notifications" text="New pickup assignments and order updates will appear here." />
        </Box>
      ) : (
        <>
          <View style={styles.head}>
            <Txt variant="small" color="muted" accessibilityLiveRegion="polite">{unread > 0 ? `${unread} unread` : 'All read'}</Txt>
            {unread > 0 ? <LinkBtn label="Mark all as read" onPress={() => inbox.markAll.mutate()} /> : null}
          </View>
          {items.map((n) => {
            const isUnread = n.read_at === null
            const title = n.content.title ?? 'Notification'
            return (
              <Pressable
                key={n.id}
                accessibilityRole="button"
                accessibilityLabel={`${isUnread ? 'Unread. ' : ''}${title}. ${n.content.body ?? ''}. ${formatDateTime(n.created_at)}`}
                onPress={() => open(n)}
                style={[styles.item, { backgroundColor: isUnread ? t.faint : t.bg, borderColor: isUnread ? t.primary : t.line }]}
              >
                <Bubble icon={n.content.order_id ? 'box' : 'bell'} tone={isUnread ? 'bg' : 'faint'} />
                <View style={{ flex: 1, gap: 3 }}>
                  <Txt bold>{title}</Txt>
                  {n.content.body ? <Txt variant="small" color="muted">{n.content.body}</Txt> : null}
                  <Txt variant="caption" color="muted">{formatDateTime(n.created_at)}</Txt>
                </View>
                {isUnread ? <View accessible={false} style={[styles.dot, { backgroundColor: t.primary }]} /> : null}
              </Pressable>
            )
          })}
        </>
      )}
    </ScreenFrame>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderWidth: 1, borderRadius: 16, padding: 13 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 5 },
})
