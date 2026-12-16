import { Pressable, StyleSheet, View } from 'react-native'
import { useRouter, type Href } from 'expo-router'
import { Bubble, Btn, EmptyBlock, LinkBtn, ShimmerBlock, Txt, formatRelative, useDesign, type IconName } from '@avdan/mobile'

import { useNotificationActions, useNotificationList } from '../hooks/use-account'
import type { VendorNotification } from '../services/vendor.service'
import { ErrorBlock, ProfileFrame } from './profile-kit'

/**
 * The notification `type` strings the API really writes for a vendor (apps/api):
 * - order state changes: the new state, lowercased (workers/tasks/notifications.py trigger map):
 *   `paid` (New Order), `qa_failed`, `cancelled`, `delivered`, `completed` (Payment Received),
 *   `disputed`
 * - `product_rejected` (admin review), `vendor_message` (AVDAN chat), `payout_account_changed`
 * - `branch_decision`, `branch_joined` (vendor/business.py); `notice` (push-only)
 * The API sends no product-approved or withdrawal notification today, so none is mapped; an
 * unknown type falls back to the bell.
 */
const TYPE_ICON: Record<string, IconName> = {
  paid: 'box',
  qa_failed: 'flag',
  cancelled: 'x',
  delivered: 'truck',
  completed: 'card',
  disputed: 'flag',
  product_rejected: 'flag',
  vendor_message: 'mail',
  payout_account_changed: 'card',
  branch_decision: 'store',
  branch_joined: 'store',
  notice: 'bell',
}

const iconFor = (n: VendorNotification): IconName => TYPE_ICON[n.type] ?? 'bell'

const isMessage = (n: VendorNotification) => n.type === 'vendor_message'

/** In-app notifications: type icons, read state, mark one or all read, and deep links. */
export function VendorNotifications() {
  const { t } = useDesign()
  const router = useRouter()
  const q = useNotificationList()
  const { markRead, markAll } = useNotificationActions()
  const items = q.data?.items ?? []
  const unread = q.data?.unread_count ?? 0

  const open = (n: VendorNotification) => {
    if (n.read_at === null) markRead.mutate(n.id)
    if (n.content.order_id) router.push({ pathname: '/orders/[id]', params: { id: n.content.order_id } })
    else if (n.type === 'product_rejected' && n.content.product_id) router.push({ pathname: '/catalog/[id]', params: { id: n.content.product_id } })
    else if (n.type === 'payout_account_changed') router.push('/profile/payout' as Href)
    else if (n.type === 'branch_decision' || n.type === 'branch_joined') router.push('/profile/branches' as Href)
  }

  return (
    <ProfileFrame title="Notifications" bell={false} onRefresh={() => void q.refetch()} refreshing={q.isRefetching}>
      {q.isLoading ? (
        <View style={{ gap: 14 }}>
          {[0, 1, 2, 3].map((i) => (
            <ShimmerBlock key={i} height={72} radius={15} />
          ))}
        </View>
      ) : q.isError && !q.data ? (
        <ErrorBlock title="Couldn’t load notifications" onRetry={() => void q.refetch()} />
      ) : items.length === 0 ? (
        <EmptyBlock icon="bell" title="You’re all caught up" text="New orders, product reviews, payouts and messages will appear here." />
      ) : (
        <>
          <View style={styles.head}>
            <Txt variant="small" color="muted" accessibilityLiveRegion="polite">{unread > 0 ? `${unread} unread` : 'All read'}</Txt>
            {unread > 0 ? <LinkBtn label="Mark all as read" onPress={() => markAll.mutate()} /> : null}
          </View>
          <View style={{ gap: 8 }}>
            {items.map((n) => {
              const isUnread = n.read_at === null
              const title = n.content.title ?? 'Notification'
              return (
                <View key={n.id} style={[styles.item, { backgroundColor: isUnread ? t.faint : t.bg, borderColor: t.line }]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${isUnread ? 'Unread. ' : ''}${title}. ${n.content.body ?? ''}. ${formatRelative(n.created_at)}`}
                    onPress={() => open(n)}
                    style={({ pressed }) => [styles.itemMain, { opacity: pressed ? 0.6 : 1 }]}
                  >
                    <Bubble icon={iconFor(n)} tone={isUnread ? 'bg' : 'faint'} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Txt bold={isUnread}>{title}</Txt>
                      {n.content.body ? <Txt variant="small" color="muted" numberOfLines={3}>{n.content.body}</Txt> : null}
                      <Txt variant="caption" color="muted">{formatRelative(n.created_at)}</Txt>
                    </View>
                    {isUnread ? <View accessible={false} style={[styles.dot, { backgroundColor: t.primary }]} /> : null}
                  </Pressable>
                  {isMessage(n) ? (
                    <Btn
                      small
                      variant="secondary"
                      label="Open messages"
                      onPress={() => {
                        if (isUnread) markRead.mutate(n.id)
                        router.push('/profile/messages' as Href)
                      }}
                    />
                  ) : null}
                </View>
              )
            })}
          </View>
        </>
      )}
    </ProfileFrame>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  item: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 10 },
  itemMain: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  dot: { width: 9, height: 9, borderRadius: 5, marginTop: 6 },
})
