import { Clock, PackageCheck, Wallet, Landmark } from 'lucide-react'
import { Card, CardContent, Skeleton, cn } from '@avdan/ui'
import type { WalletRangeValue, WalletSummary } from '@avdan/types'

import { formatNaira } from '@/components/ui-vendor'

interface Zone {
  key: string
  label: string
  value: number
  hint: string
  icon: typeof Wallet
  tone: string
}

/**
 * The four money zones. With a period chosen the figures are that period's activity (the server's
 * `period` block); the all-time withdrawable balance is always shown on the withdrawal panel.
 */
function zones(summary: WalletSummary, range: WalletRangeValue): Zone[] {
  const period = range.preset !== 'all' ? (summary.period ?? null) : null
  const suffix = period ? ' · selected period' : ''
  return [
    {
      key: 'available',
      label: 'Available',
      value: period ? period.available_kobo : summary.available_kobo,
      hint: period ? 'Net wallet movement · selected period' : 'Ready to withdraw',
      icon: Wallet,
      tone: 'bg-primary/10 text-primary',
    },
    {
      key: 'ongoing',
      label: 'Ongoing',
      value: (period ?? summary).ongoing_kobo,
      hint: `Orders in progress${suffix}`,
      icon: Clock,
      tone: 'bg-warning-muted text-warning',
    },
    {
      key: 'clearing',
      label: 'Delivered, clearing',
      value: period ? period.clearing_kobo : summary.clearing_kobo + summary.on_hold_kobo,
      hint: `Clearing the review window${suffix}`,
      icon: PackageCheck,
      tone: 'bg-info-muted text-info',
    },
    {
      key: 'paid',
      label: 'Paid out',
      value: (period ?? summary).paid_out_kobo,
      hint: `Sent to your bank${suffix}`,
      icon: Landmark,
      tone: 'bg-success-muted text-success',
    },
  ]
}

export function Balances({
  summary,
  range,
  loading,
}: {
  summary?: WalletSummary
  range: WalletRangeValue
  loading: boolean
}) {
  if (loading || !summary) {
    return (
      <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 xl:grid-cols-4" aria-busy="true" aria-label="Loading balances">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="space-y-3 p-5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-32" />
              <Skeleton className="h-3 w-36" />
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }
  return (
    <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 xl:grid-cols-4">
      {zones(summary, range).map((z) => (
        <Card key={z.key} className="shadow-card">
          <CardContent className="flex items-start gap-3 p-5">
            <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', z.tone)} aria-hidden>
              <z.icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-muted-foreground">{z.label}</p>
              <p className="mt-0.5 break-words text-2xl font-bold tabular-nums text-foreground">{formatNaira(z.value)}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{z.hint}</p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
