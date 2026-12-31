import { useQuery } from '@tanstack/react-query'

import { ROUTES } from '@/config/routes'
import { useCan } from '@/modules/auth/hooks/use-session'
import { attentionService } from '../services/attention.service'

/** Refreshed every 30s so the menu badges stay current while staff work. */
export function useAttention() {
  return useQuery({
    queryKey: ['admin-attention'],
    queryFn: attentionService.get,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  })
}

/** Everything waiting, summed, and the most urgent section holding any of it
 *  (Dispatch, then Payouts, Disputes, Vendors, Products). */
export function useAttentionSummary(): { total: number; href: string } {
  const { data } = useAttention()
  const canSeePayouts = useCan('payouts:view')
  if (!data) return { total: 0, href: ROUTES.dispatch }
  const queue = [
    { count: data.dispatch, href: ROUTES.dispatch },
    // A role that cannot open Payouts does not count them.
    { count: canSeePayouts ? data.payouts : 0, href: ROUTES.payouts },
    { count: data.disputes, href: ROUTES.disputes },
    { count: data.vendors, href: ROUTES.vendors },
    { count: data.products, href: ROUTES.products },
  ]
  return {
    total: queue.reduce((sum, q) => sum + q.count, 0),
    href: queue.find((q) => q.count > 0)?.href ?? ROUTES.dispatch,
  }
}
