'use client'

import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'

import {
  ActionDialog,
  Button,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Notice,
  PageHeader,
  Panel,
  Skeleton,
  StateView,
} from '@avdan/ui'
import { ReadOnlyNotice } from '@/components/common/read-only-notice'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { useCan } from '@/modules/auth/hooks/use-session'
import { usePlatformConfig } from '../hooks/use-platform-config'
import { useUpdateConfig } from '../hooks/use-update-config'
import { configSchema, toConfigUpdate, toFormValues, type ConfigField, type ConfigFormValues } from '../schemas/config.schemas'
import type { PlatformConfig } from '../types'
import { AuditLogTable } from './audit-log-table'
import { PromotionPanel } from './promotion-panel'

interface Setting {
  name: ConfigField
  label: string
  money?: boolean
  hint?: string
}

const GROUPS: { title: string; description: string; fields: Setting[] }[] = [
  {
    title: 'Marketplace economics',
    description: 'Commission and minimum amounts.',
    fields: [
      { name: 'commission_rate_percent', label: 'Default commission (%)' },
      { name: 'delivery_commission_percent', label: 'Delivery fee commission (%)', hint: "AVDAN's share of each delivery fee. Applies to new orders." },
      { name: 'min_withdrawal', label: 'Minimum withdrawal (₦)', money: true },
      { name: 'min_order', label: 'Minimum order value (₦)', money: true, hint: '0 means no minimum.' },
    ],
  },
  {
    title: 'Delivery pricing',
    description: 'Used to price delivery and estimate arrival.',
    fields: [
      { name: 'base_fee', label: 'Base delivery fee (₦)', money: true },
      { name: 'per_km', label: 'Rate per kilometre (₦)', money: true },
      { name: 'road_factor', label: 'Road distance factor', hint: 'Between 1 and 3' },
      { name: 'eta_avg_speed_kmh', label: 'Rider average speed (km/h)', hint: 'Between 5 and 80' },
    ],
  },
  {
    title: 'Order and escrow timing',
    description: 'Platform-wide limits.',
    fields: [
      { name: 'order_cancellation_window_minutes', label: 'Cancellation window (minutes)' },
      { name: 'escrow_release_hours', label: 'Escrow release delay (hours)' },
    ],
  },
]

const ALL_FIELDS = GROUPS.flatMap((g) => g.fields)

function SettingsForm({ config }: { config: PlatformConfig }) {
  const isAdmin = useCan('config:edit')
  const { mutate: updateConfig, isPending, error, reset } = useUpdateConfig()
  const [pending, setPending] = useState<ConfigFormValues | null>(null)
  const saved = toFormValues(config)

  const form = useForm<ConfigFormValues>({ resolver: zodResolver(configSchema), defaultValues: saved })
  const current = form.watch()
  const dirty = ALL_FIELDS.some((f) => current[f.name] !== saved[f.name])

  useEffect(() => {
    // Saving the promotion reloads the config: keep what is being edited here.
    form.reset(toFormValues(config), { keepDirtyValues: true })
  }, [config, form])

  const changes = pending ? ALL_FIELDS.filter((f) => pending[f.name] !== saved[f.name]) : []
  const shown = (f: Setting, value: string) => (f.money ? `₦${value}` : value)

  return (
    <Form {...form}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => {
          reset()
          setPending(values)
        })}
      >
        <fieldset disabled={!isAdmin || isPending} className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
          {GROUPS.map((group) => (
            <Panel key={group.title}>
              <h2 className="text-base font-bold">{group.title}</h2>
              <p className="mb-4 mt-1 text-sm text-muted-foreground">{group.description}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                {group.fields.map((setting) => (
                  <FormField
                    key={setting.name}
                    control={form.control}
                    name={setting.name}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{setting.label}</FormLabel>
                        <FormControl>
                          <Input className="tnum h-11" inputMode="decimal" {...field} />
                        </FormControl>
                        {setting.hint && <p className="text-xs text-muted-foreground">{setting.hint}</p>}
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ))}
              </div>
            </Panel>
          ))}
        </fieldset>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" className="min-h-11" disabled={!dirty || isPending}>
              Save changes
            </Button>
            {dirty && (
              <Button type="button" variant="outline" className="min-h-11" disabled={isPending} onClick={() => form.reset(saved)}>
                Discard changes
              </Button>
            )}
          </div>
        )}
      </form>

      <ActionDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        title="Save platform configuration"
        confirmLabel="Confirm changes"
        loading={isPending}
        disabled={changes.length === 0}
        error={error?.message}
        onConfirm={() => {
          if (!pending || isPending) return
          updateConfig(toConfigUpdate(pending), {
            onSuccess: (next) => {
              form.reset(toFormValues(next))
              setPending(null)
            },
          })
        }}
      >
        <Notice tone="gold">These settings apply to all users at once and are recorded in the audit log.</Notice>
        {changes.length === 0 ? (
          <p className="text-sm">Nothing has changed.</p>
        ) : (
          <dl className="space-y-2 text-sm">
            {changes.map((f) => (
              <div key={f.name} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{f.label}</dt>
                <dd className="tnum shrink-0 text-right font-bold">
                  {shown(f, saved[f.name])} → {shown(f, pending![f.name])}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </ActionDialog>
    </Form>
  )
}

export function ConfigPage() {
  const { data: config, isLoading, refetch } = usePlatformConfig()

  return (
    <PageWrapper>
      <PageHeader title="Platform configuration" description="Marketplace fees, delivery pricing and payment timing." />
      <ReadOnlyNotice permission="config:edit">You can view these settings. Only an administrator can change them.</ReadOnlyNotice>
      {isLoading ? (
        <div className="grid gap-4 lg:grid-cols-2" aria-busy>
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-64 w-full rounded-2xl" />
          ))}
        </div>
      ) : !config ? (
        <StateView art="error" title="Could not load the configuration" message="No settings are shown until they can be read." action={{ label: 'Retry', onClick: () => void refetch() }} />
      ) : (
        <>
          <SettingsForm config={config} />
          <PromotionPanel config={config} />
        </>
      )}
      <AuditLogTable />
    </PageWrapper>
  )
}
