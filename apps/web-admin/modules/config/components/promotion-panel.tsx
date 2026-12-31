'use client'

import { useEffect, useState } from 'react'

import {
  ActionDialog,
  Button,
  Input,
  Label,
  Notice,
  Panel,
  StatusPill,
  Switch,
  formatDateTime,
  formatTime,
  lagosDateKey,
} from '@avdan/ui'
import { useCan } from '@/modules/auth/hooks/use-session'
import { useUpdateConfig } from '../hooks/use-update-config'
import type { DeliveryPromo, PlatformConfig } from '../types'

const MAX_PERCENT = 60
const DEFAULT_PROMO: DeliveryPromo = { enabled: false, percent: 10, label: 'Launch offer', ends_at: null }

interface Draft {
  enabled: boolean
  percent: string
  label: string
  date: string
  time: string
}

const toDraft = (p: DeliveryPromo): Draft => ({
  enabled: p.enabled,
  percent: String(p.percent),
  label: p.label,
  date: p.ends_at ? lagosDateKey(p.ends_at) : '',
  time: p.ends_at ? formatTime(p.ends_at) : '',
})

/** The end date and time are Lagos (WAT, UTC+1, no daylight saving). */
function endsAt(draft: Draft): string | null {
  if (!draft.date) return null
  const d = new Date(`${draft.date}T${draft.time || '23:59'}:00+01:00`)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

/**
 * Delivery-fee promotion. Everything here is a draft until it is reviewed and confirmed. AVDAN funds
 * it from its own delivery cut; the rider's share is worked out on the full fee, and special/bulky
 * charges are never discounted.
 */
export function PromotionPanel({ config }: { config: PlatformConfig }) {
  const isAdmin = useCan('config:edit')
  const { mutate: updateConfig, isPending, error, reset } = useUpdateConfig()
  const saved = config.delivery_promo ?? DEFAULT_PROMO
  const [draft, setDraft] = useState<Draft>(() => toDraft(saved))
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    setDraft(toDraft(config.delivery_promo ?? DEFAULT_PROMO))
  }, [config.delivery_promo])

  const percent = Number(draft.percent)
  const ends = endsAt(draft)
  const percentError =
    draft.percent.trim() === '' || !Number.isFinite(percent) || percent < 0 || percent > MAX_PERCENT
      ? `Enter a discount from 0 to ${MAX_PERCENT}%.`
      : null
  const endError = draft.enabled && ends && new Date(ends).getTime() <= Date.now() ? 'The end time has already passed.' : null
  const changed = JSON.stringify(draft) !== JSON.stringify(toDraft(saved))
  const commission = config.delivery_commission_percent ?? 20
  const set = (part: Partial<Draft>) => setDraft((d) => ({ ...d, ...part }))

  return (
    <Panel>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">Delivery promotion</h2>
          <p className="mt-1 text-sm text-muted-foreground">A discount on delivery fees, funded by AVDAN.</p>
        </div>
        <StatusPill tone={saved.enabled ? 'green' : 'neutral'} dot>
          {saved.enabled ? 'On' : 'Off'}
        </StatusPill>
      </div>

      <fieldset disabled={!isAdmin || isPending} className="mt-4 space-y-4">
        <label className="flex min-h-11 items-center gap-3 text-sm font-bold">
          <Switch checked={draft.enabled} disabled={!isAdmin || isPending} onCheckedChange={(enabled) => set({ enabled })} aria-label="Delivery promotion on" />
          {draft.enabled ? 'Promotion on' : 'Promotion off'}
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="promo-percent">Discount on delivery fee (%)</Label>
            <Input id="promo-percent" className="h-11" type="number" min={0} max={MAX_PERCENT} step="0.5" value={draft.percent} aria-invalid={!!percentError} onChange={(e) => set({ percent: e.target.value })} />
            <p className={percentError ? 'text-xs font-bold text-destructive' : 'text-xs text-muted-foreground'}>
              {percentError ?? `Maximum ${MAX_PERCENT}%`}
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="promo-label">Label customers see</Label>
            <Input id="promo-label" className="h-11" maxLength={60} value={draft.label} onChange={(e) => set({ label: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="promo-date">Ends on (optional)</Label>
            <Input id="promo-date" className="h-11" type="date" min={lagosDateKey()} value={draft.date} onChange={(e) => set({ date: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="promo-time">Ends at (WAT)</Label>
            <Input id="promo-time" className="h-11" type="time" disabled={!draft.date} value={draft.time} onChange={(e) => set({ time: e.target.value })} />
          </div>
        </div>
        {endError && (
          <p role="alert" className="text-sm font-bold text-destructive">
            {endError}
          </p>
        )}
      </fieldset>

      {!percentError && (
        <p className="mt-3 text-xs text-muted-foreground">
          With a {commission}% delivery commission, a {percent}% discount leaves AVDAN {Math.max(commission - percent, 0)}% of the
          delivery fee and the rider keeps {100 - commission}%. Bulky-product charges are not discounted. With no end date it runs
          until switched off.
        </p>
      )}

      {isAdmin && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button
            className="min-h-11"
            disabled={!changed || !!percentError || !!endError || isPending}
            onClick={() => {
              reset()
              setConfirming(true)
            }}
          >
            Review promotion
          </Button>
          {changed && (
            <Button variant="outline" className="min-h-11" disabled={isPending} onClick={() => setDraft(toDraft(saved))}>
              Discard changes
            </Button>
          )}
          {changed && <span className="text-xs font-bold text-warning">Not saved yet</span>}
        </div>
      )}

      <ActionDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Confirm promotion"
        confirmLabel="Save promotion"
        loading={isPending}
        error={error?.message}
        onConfirm={() => {
          if (isPending) return
          updateConfig(
            { delivery_promo: { enabled: draft.enabled, percent, label: draft.label, ends_at: ends } },
            { onSuccess: () => setConfirming(false) },
          )
        }}
      >
        <Notice tone="gold">This changes the delivery fee customers are charged on new orders.</Notice>
        <dl className="space-y-1.5 text-sm">
          {[
            ['Promotion', draft.enabled ? 'On' : 'Off'],
            ['Discount', `${percent}%`],
            ['Label', draft.label || '—'],
            ['Ends', ends ? `${formatDateTime(ends)} WAT` : 'When switched off'],
            ['Funded by', 'AVDAN'],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="text-right font-bold [overflow-wrap:anywhere]">{v}</dd>
            </div>
          ))}
        </dl>
      </ActionDialog>
    </Panel>
  )
}
