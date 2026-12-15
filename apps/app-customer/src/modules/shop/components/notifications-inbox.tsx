import { RefreshControl, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter, type Href } from 'expo-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Bubble,
  EmptyBlock,
  LinkBtn,
  ShimmerBlock,
  SquareBtn,
  Toolbar,
  Txt,
  apiClient,
  formatRelative,
  isToday,
  useDesign,
} from '@avdan/mobile'

const EDGE = 18

interface Notification {
  id: string
  type: string
  content: { title?: string; body?: string; order_id?: string }
  read_at: string | null
  created_at: string
}

interface NotificationsResponse {
  items: Notification[]
  unread_count: number
}

// The same key the shared unread-count hook invalidates, so the bell badge follows this list.
const KEY = ['notifications']

/**
 * The customer inbox, drawn to the design. Reads and writes the same endpoints as the shared
 * NotificationsScreen (which rider and vendor keep using), and opens the order a notification is
 * about; the server only returns orders the customer is allowed to see.
 */
export function NotificationsInbox() {
  const { t } = useDesign()
  const router = useRouter()
  const qc = useQueryClient()
  const { data, isLoading, isError, refetch, isRefetching } = useQuery({
    queryKey: KEY,
    queryFn: () => apiClient.get<NotificationsResponse>('/notifications', { page: '1', page_size: '50' }),
    refetchInterval: 30_000,
  })
  const refresh = () => void qc.invalidateQueries({ queryKey: KEY })
  const markRead = useMutation({ mutationFn: (id: string) => apiClient.post(`/notifications/${id}/read`, {}), onSettled: refresh })
  const markAll = useMutation({ mutationFn: () => apiClient.post('/notifications/read-all', {}), onSettled: refresh })

  const items = data?.items ?? []
  const unread = data?.unread_count ?? 0
  const today = items.filter((n) => isToday(n.created_at))
  const earlier = items.filter((n) => !isToday(n.created_at))

  const open = (n: Notification) => {
    if (n.read_at === null) markRead.mutate(n.id)
    if (n.content.order_id) router.push(`/orders/${n.content.order_id}` as Href)
  }

  const group = (title: string, list: Notification[], showAction: boolean) =>
    list.length === 0 ? null : (
      <View key={title} style={{ gap: 4 }}>
        <View style={styles.groupHead}>
          <Txt variant="title">{title}</Txt>
          {showAction ? (
            unread > 0 ? (
              <LinkBtn label="Mark all as read" onPress={() => markAll.mutate()} />
            ) : (
              <Txt variant="caption" color="muted">All read</Txt>
            )
          ) : null}
        </View>
        {list.map((n) => {
          const isUnread = n.read_at === null
          const title = n.content.title ?? 'Notification'
          return (
            <Pressable
              key={n.id}
              accessibilityRole="button"
              accessibilityLabel={`${isUnread ? 'Unread. ' : ''}${title}. ${n.content.body ?? ''}`}
              onPress={() => open(n)}
              style={({ pressed }) => [styles.item, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Bubble icon={n.content.order_id ? 'box' : 'bell'} tone={isUnread ? 'faint' : 'soft'} />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt bold={isUnread} variant="body">{title}</Txt>
                {n.content.body ? <Txt variant="small" color="muted" numberOfLines={3}>{n.content.body}</Txt> : null}
                <Txt variant="caption" color="muted">{formatRelative(n.created_at)}</Txt>
              </View>
              {isUnread ? <View accessible={false} style={[styles.dot, { backgroundColor: t.primary }]} /> : null}
            </Pressable>
          )
        })}
      </View>
    )

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Toolbar
        title="Notifications"
        onBack={() => router.back()}
        right={<SquareBtn icon="filter" label="Notification settings" onPress={() => router.push('/profile/notification-settings' as Href)} />}
      />
      {isLoading ? (
        <View style={{ padding: EDGE, gap: 14 }}>
          {[0, 1, 2, 3].map((i) => (
            <ShimmerBlock key={i} height={64} radius={15} />
          ))}
        </View>
      ) : isError && !data ? (
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: EDGE }}>
          <EmptyBlock icon="offline" tone="danger" title="Couldn’t load notifications" text="Check your connection and try again." action="Try again" onAction={() => void refetch()} />
        </View>
      ) : items.length === 0 ? (
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: EDGE }}>
          <EmptyBlock icon="bell" title="You’re all caught up" text="Order updates and offers will appear here." action="Browse products" onAction={() => router.navigate('/products')} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={t.primary} />}
        >
          {group('Today', today, true)}
          {group('Earlier', earlier, today.length === 0)}
        </ScrollView>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: EDGE, paddingBottom: 30, gap: 14 },
  groupHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 10, minHeight: 64 },
  dot: { width: 9, height: 9, borderRadius: 5, marginTop: 6 },
})
