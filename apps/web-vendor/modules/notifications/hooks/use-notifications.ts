import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@avdan/ui'

import { useSession } from '@/modules/auth/hooks/use-session'
import { notificationsService, type NotificationsResponse } from '../services/notifications.service'

export const NOTIFICATION_PAGE_SIZE = 20

export function useNotifications(page = 1) {
  const { user } = useSession()
  return useQuery({
    queryKey: ['notifications', user?.id ?? 'anon', page],
    queryFn: () =>
      notificationsService.getNotifications({ page: String(page), page_size: String(NOTIFICATION_PAGE_SIZE) }),
    refetchInterval: 60_000,
    placeholderData: keepPreviousData,
  })
}

type Cached = [readonly unknown[], NotificationsResponse | undefined][]

/** Bell, badge and list all read the same data; after any change refresh every one of them. */
function useRefreshAll() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: ['notifications'] })
    void qc.invalidateQueries({ queryKey: ['attention'] })
  }
}

export function useMarkRead() {
  const qc = useQueryClient()
  const refresh = useRefreshAll()
  return useMutation({
    mutationFn: (id: string) => notificationsService.markRead(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ['notifications'] })
      const snapshot = qc.getQueriesData<NotificationsResponse>({ queryKey: ['notifications'] }) as Cached
      const now = new Date().toISOString()
      qc.setQueriesData<NotificationsResponse>({ queryKey: ['notifications'] }, (old) => {
        if (!old) return old
        const target = old.items.find((n) => n.id === id)
        if (!target || target.read_at) return old
        return {
          ...old,
          unread_count: Math.max(0, old.unread_count - 1),
          items: old.items.map((n) => (n.id === id ? { ...n, read_at: now } : n)),
        }
      })
      return { snapshot }
    },
    onError: (_err, _id, ctx) => {
      ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data))
      toast.error('Could not mark that as read. Please try again.')
    },
    onSettled: refresh,
  })
}

export function useMarkAllRead() {
  const refresh = useRefreshAll()
  return useMutation({
    mutationFn: notificationsService.markAllRead,
    onSuccess: () => toast.success('All notifications marked as read.'),
    onError: () => toast.error('Could not mark notifications as read. Please try again.'),
    onSettled: refresh,
  })
}
