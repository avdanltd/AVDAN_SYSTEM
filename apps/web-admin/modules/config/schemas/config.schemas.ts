import { koboToNairaText, nairaTextToKobo } from '@avdan/ui'
import { z } from 'zod'

import type { PlatformConfig } from '../types'

// The limits mirror the server's (services/analytics/service.py). Money is typed in naira.
const money = z.string().refine((v) => nairaTextToKobo(v) !== null, 'Enter an amount in naira, such as 1500 or 1500.50')

const bounded = (min: number, max: number | null, whole = false) =>
  z.string().refine(
    (v) => {
      const n = Number(v)
      return v.trim() !== '' && Number.isFinite(n) && n >= min && (max === null || n <= max) && (!whole || Number.isInteger(n))
    },
    `Enter ${whole ? 'a whole number' : 'a number'} ${max === null ? `of at least ${min}` : `from ${min} to ${max}`}`,
  )

export const configSchema = z.object({
  commission_rate_percent: bounded(0, 100),
  delivery_commission_percent: bounded(0, 100),
  min_withdrawal: money,
  min_order: money,
  base_fee: money,
  per_km: money,
  road_factor: bounded(1, 3),
  eta_avg_speed_kmh: bounded(5, 80),
  order_cancellation_window_minutes: bounded(0, null, true),
  escrow_release_hours: bounded(1, null, true),
})

export type ConfigFormValues = z.infer<typeof configSchema>
export type ConfigField = keyof ConfigFormValues

/** Settings added after a config was first saved may be missing from it: show the server's defaults. */
export function toFormValues(config: PlatformConfig): ConfigFormValues {
  const fees = config.delivery_fee_structure
  return {
    commission_rate_percent: String(config.commission_rate_percent),
    delivery_commission_percent: String(config.delivery_commission_percent ?? 20),
    min_withdrawal: koboToNairaText(config.min_withdrawal_kobo ?? 100000),
    min_order: koboToNairaText(config.min_order_kobo ?? 0),
    base_fee: koboToNairaText(fees.base_fee_kobo),
    per_km: koboToNairaText(fees.per_km_kobo),
    road_factor: String(fees.road_factor ?? 1.3),
    eta_avg_speed_kmh: String(config.eta_avg_speed_kmh ?? 25),
    order_cancellation_window_minutes: String(config.order_cancellation_window_minutes),
    escrow_release_hours: String(config.escrow_release_hours),
  }
}

/** Only call with values that passed the schema. */
export function toConfigUpdate(v: ConfigFormValues): Partial<PlatformConfig> {
  return {
    commission_rate_percent: Number(v.commission_rate_percent),
    delivery_commission_percent: Number(v.delivery_commission_percent),
    delivery_fee_structure: {
      base_fee_kobo: nairaTextToKobo(v.base_fee)!,
      per_km_kobo: nairaTextToKobo(v.per_km)!,
      road_factor: Number(v.road_factor),
    },
    min_withdrawal_kobo: nairaTextToKobo(v.min_withdrawal)!,
    min_order_kobo: nairaTextToKobo(v.min_order)!,
    eta_avg_speed_kmh: Number(v.eta_avg_speed_kmh),
    escrow_release_hours: Number(v.escrow_release_hours),
    order_cancellation_window_minutes: Number(v.order_cancellation_window_minutes),
  }
}
