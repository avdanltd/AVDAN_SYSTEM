'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft, Bike, MapPin, Pencil, Shield, Wallet } from 'lucide-react'

import {
  ActionDialog,
  Button,
  FilterSelect,
  InlineError,
  Input,
  Notice,
  ORDER_STATUS,
  OrderStatusPill,
  PageHeader,
  Panel,
  RecordTable,
  ResponsiveDialog,
  Skeleton,
  StateView,
  orderStatusMeta,
  type RecordColumn,
} from '@avdan/ui'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { ReadOnlyNotice } from '@/components/common/read-only-notice'
import { ApiClientError } from '@/lib/api-client'
import { formatKobo, formatDate } from '@/lib/format'
import { ROUTES } from '@/config/routes'
import { useCan } from '@/modules/auth/hooks/use-session'
import { AssignRiderDialog } from '@/modules/dispatch/components/assign-rider-dialog'
import { useAdminOrder } from '../hooks/use-admin-order'
import { useOverrideStatus } from '../hooks/use-override-status'
import type { AdminOrder, AdminOrderEvent, AdminOrderItem } from '../types'

const phoneLink = (phone: string) => (
  <a href={`tel:${phone}`} className="inline-flex min-h-6 items-center text-info hover:underline max-lg:min-h-11">
    {phone}
  </a>
)

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <Panel className="min-w-0">
      <h2 className="text-base font-bold">{title}</h2>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <div className="mt-3">{children}</div>
    </Panel>
  )
}

function Rows({ rows }: { rows: { label: ReactNode; value: ReactNode; strong?: boolean }[] }) {
  return (
    <dl className="text-sm">
      {rows.map((row, i) => (
        <div key={i} className="flex items-baseline justify-between gap-4 border-t border-border py-2 first:border-t-0">
          <dt className="shrink-0 text-muted-foreground">{row.label}</dt>
          <dd className={`tnum min-w-0 text-right [overflow-wrap:anywhere] ${row.strong ? 'text-base font-bold' : 'font-bold'}`}>
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

const ITEM_COLUMNS: RecordColumn<AdminOrderItem>[] = [
  { key: 'name', header: 'Product', primary: true, cell: (r) => <span className="font-bold">{r.product_name}</span> },
  {
    key: 'variant',
    header: 'Size / colour',
    cell: (r) => [r.size, r.color].filter(Boolean).join(' / ') || <span className="text-muted-foreground">—</span>,
  },
  { key: 'qty', header: 'Qty', align: 'right', cell: (r) => r.quantity },
  { key: 'price', header: 'Unit price', align: 'right', cell: (r) => formatKobo(r.price_kobo) },
  {
    key: 'total',
    header: 'Total',
    align: 'right',
    cell: (r) => <span className="font-bold">{formatKobo(r.price_kobo * r.quantity)}</span>,
  },
]

function DeliveryAddress({ order }: { order: AdminOrder }) {
  const field = (key: string) => {
    const value = order.delivery_address[key]
    return typeof value === 'string' && value.trim() ? value.trim() : null
  }
  const lines = [
    field('street'),
    [field('city'), field('lga'), field('state')].filter(Boolean).join(', '),
    field('country'),
  ].filter(Boolean)
  const { lat, lng } = order.delivery_address
  const query = typeof lat === 'number' && typeof lng === 'number' ? `${lat},${lng}` : lines.join(', ')
  const extras = [
    { label: 'Landmark', value: field('landmark') },
    { label: 'Notes', value: field('notes') },
  ].filter((e) => e.value)
  const phone = field('phone')

  if (lines.length === 0) return <p className="text-sm text-muted-foreground">No address recorded.</p>
  return (
    <>
      <address className="text-sm font-bold not-italic leading-relaxed [overflow-wrap:anywhere]">
        {lines.map((line, i) => (
          <span key={i} className="block">{line}</span>
        ))}
      </address>
      <a
        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`}
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-info hover:underline"
      >
        <MapPin className="h-4 w-4" aria-hidden /> Open in Maps
      </a>
      <Rows
        rows={[
          ...(phone ? [{ label: 'Call on arrival', value: phoneLink(phone) }] : []),
          ...extras.map((e) => ({ label: e.label, value: e.value })),
          { label: 'Drop-off hub', value: order.hub_name ?? 'Not routed yet' },
        ]}
      />
    </>
  )
}

/** Only the parts of an event's details that mean something to a person. */
function eventNotes(event: AdminOrderEvent): string[] {
  const meta = event.metadata ?? {}
  const notes: string[] = []
  const text = (key: string, label: string) => {
    const value = meta[key]
    if (typeof value === 'string' && value.trim()) notes.push(`${label}: ${value.replace(/_/g, ' ')}`)
  }
  if (meta.manual_override === true) notes.push('Manual status override')
  text('reason', 'Reason')
  text('resolution', 'Resolution')
  text('notes', 'Notes')
  if (typeof meta.refund_amount_kobo === 'number') notes.push(`Refund amount: ${formatKobo(meta.refund_amount_kobo)}`)
  return notes
}

// What the API refuses to override, because it would record money moving when none did
// (OVERRIDE_FORBIDDEN_TARGETS / _SOURCES in apps/api/services/orders/state_machine.py).
const NO_OVERRIDE_TO = new Set([
  'PAID',
  'PAYMENT_RELEASE_PENDING',
  'PAYMENT_RELEASED',
  'COMPLETED',
  'DISPUTE_RESOLVED',
  'REFUND_INITIATED',
])
const NO_OVERRIDE_FROM = new Set(['PAYMENT_RELEASED', 'COMPLETED', 'REFUND_INITIATED'])
// Logistics can only move a parcel along its journey (DELIVERY_STATUSES in apps/api/services/admin/router.py).
const DELIVERY_ONLY = new Set([
  'PICKED_UP', 'IN_TRANSIT_TO_HUB', 'ARRIVED_AT_HUB', 'AT_HUB', 'OUT_FOR_DELIVERY', 'FAILED_DELIVERY',
  'RESCHEDULED', 'RETURNED', 'DELIVERED',
])

const ACTORS: Record<string, string> = {
  customer: 'Customer',
  vendor: 'Vendor',
  rider: 'Rider',
  agent: 'Hub agent',
  admin: 'Administrator',
  support: 'Support',
  super_admin: 'Super Admin',
  customer_service: 'Customer Service',
  sales: 'Sales',
  logistics: 'Logistics',
  finance: 'Finance',
  marketing: 'Marketing',
  system: 'System',
}

function Timeline({ events }: { events: AdminOrderEvent[] }) {
  if (events.length === 0) return <p className="text-sm text-muted-foreground">No events recorded.</p>
  return (
    <ol>
      {events.map((event, i) => (
        <li key={event.id} className="relative pb-4 pl-7 last:pb-0">
          {i < events.length - 1 && <span aria-hidden className="absolute bottom-0 left-[7px] top-4 w-px bg-border" />}
          <span aria-hidden className="absolute left-0 top-1 h-[15px] w-[15px] rounded-full border-4 border-info-muted bg-info" />
          <p className="text-sm font-bold">{orderStatusMeta(event.to_state).label}</p>
          <p className="text-xs text-muted-foreground">
            {formatDate(event.created_at)} WAT
            {event.actor_role && ` · by ${ACTORS[event.actor_role] ?? event.actor_role}`}
          </p>
          {event.from_state && (
            <p className="text-xs text-muted-foreground">From {orderStatusMeta(event.from_state).label}</p>
          )}
          {eventNotes(event).map((note) => (
            <p key={note} className="mt-1 text-xs [overflow-wrap:anywhere]">{note}</p>
          ))}
        </li>
      ))}
    </ol>
  )
}

export function OrderDetailPage({ orderId }: { orderId: string }) {
  const canAssignRider = useCan('dispatch:edit')
  const canOverride = useCan('orders:status', 'orders:override')
  const canForce = useCan('orders:override')
  const canRefund = useCan('escrow:edit')
  const { data: order, isLoading, error, refetch } = useAdminOrder(orderId)
  const override = useOverrideStatus(orderId)

  const [newStatus, setNewStatus] = useState('')
  const [proofKind, setProofKind] = useState<'code' | 'photo'>('code')
  const [proof, setProof] = useState('')
  const [reassignOpen, setReassignOpen] = useState(false)
  const [overrideOpen, setOverrideOpen] = useState(false)
  const [refundOpen, setRefundOpen] = useState(false)
  const [assignOpen, setAssignOpen] = useState(false)

  const back = (
    <Link href={ROUTES.orders} className="-mb-2 inline-flex min-h-11 w-fit items-center gap-1 text-sm font-bold text-info hover:underline">
      <ArrowLeft className="h-4 w-4" aria-hidden /> Orders
    </Link>
  )

  if (isLoading) {
    return (
      <PageWrapper>
        <div aria-busy="true" aria-label="Loading order" className="flex flex-col gap-4">
          <Skeleton className="h-10 w-64 max-w-full" />
          <Skeleton className="h-40 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      </PageWrapper>
    )
  }

  if (!order) {
    const notFound = !error || (error instanceof ApiClientError && error.status === 404)
    return (
      <PageWrapper>
        {back}
        {notFound ? (
          <StateView art="search" title="Order not found" message="This order does not exist or has been removed." />
        ) : (
          <StateView
            art="error"
            title="Couldn't load this order"
            message="Check your connection and try again."
            action={{ label: 'Retry', onClick: () => void refetch() }}
          />
        )}
      </PageWrapper>
    )
  }

  const items = order.items ?? []
  const needsRider = order.status === 'READY_FOR_PICKUP' && !order.rider_id
  const hasGains = order.platform_product_gain_kobo != null || order.platform_delivery_gain_kobo != null
  const total = order.total_kobo + order.delivery_fee_kobo

  const needsProof = newStatus === 'DELIVERED' && !canForce

  function openOverride() {
    setNewStatus('')
    setProof('')
    override.reset()
    setOverrideOpen(true)
  }

  return (
    <PageWrapper>
      {back}
      <PageHeader
        title={`Order #${order.id.slice(0, 8).toUpperCase()}`}
        description={
          <>
            Created {formatDate(order.created_at)} WAT
            <span className="block font-mono text-xs [overflow-wrap:anywhere]">{order.id}</span>
          </>
        }
        actions={<OrderStatusPill status={order.status} />}
      />
      <ReadOnlyNotice permission="orders:status" />
      {error && <InlineError message="Couldn't refresh this order. Showing the last loaded details." onRetry={() => void refetch()} />}
      {canAssignRider && order.status === 'READY_FOR_PICKUP' && order.rider_id && (
        <Notice
          icon={<Bike className="h-4 w-4" />}
          action={
            <Button variant="outline" className="min-h-11" onClick={() => setReassignOpen(true)}>
              Give to another rider
            </Button>
          }
        >
          <strong>{order.rider_name ?? 'A rider'}</strong> is assigned and has not picked this up yet.
        </Notice>
      )}
      {canAssignRider && needsRider && (
        <Notice
          tone="gold"
          icon={<Bike className="h-4 w-4" />}
          action={
            <Button className="min-h-11" onClick={() => setAssignOpen(true)}>
              Assign rider
            </Button>
          }
        >
          <strong>Rider needed.</strong> This order is ready for pickup and has no rider assigned.
        </Notice>
      )}

      <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-4">
        <Section title="Customer">
          <p className="text-sm font-bold">{order.customer_name ?? `${order.customer_id.slice(0, 12)}…`}</p>
          <p className="text-sm">{order.customer_phone && phoneLink(order.customer_phone)}</p>
          {order.customer_email && <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{order.customer_email}</p>}
        </Section>
        <Section title="Vendor">
          <Link href={ROUTES.vendor(order.vendor_id)} className="text-sm font-bold text-info hover:underline">
            {order.vendor_name ?? `${order.vendor_id.slice(0, 12)}…`}
          </Link>
          <p className="text-sm">{order.vendor_phone && phoneLink(order.vendor_phone)}</p>
          {order.vendor_email && <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{order.vendor_email}</p>}
        </Section>
        <Section title="Rider">
          {order.rider_id ? (
            <>
              <Link href={ROUTES.rider(order.rider_id)} className="text-sm font-bold text-info hover:underline">
                {order.rider_name ?? `${order.rider_id.slice(0, 12)}…`}
              </Link>
              <p className="text-sm">{order.rider_phone && phoneLink(order.rider_phone)}</p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Not assigned</p>
          )}
        </Section>
        <Section title="Hub">
          {order.hub_name ? (
            <>
              <p className="text-sm font-bold">{order.hub_name}</p>
              {order.hub_address && <p className="text-xs text-muted-foreground">{order.hub_address}</p>}
              {order.hub_description && <p className="text-xs text-muted-foreground">{order.hub_description}</p>}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Not routed yet</p>
          )}
        </Section>
      </div>

      <div className="grid gap-3.5 lg:grid-cols-2">
        <Section title="Payment breakdown">
          <Rows
            rows={[
              { label: 'Subtotal', value: formatKobo(order.total_kobo) },
              {
                label: order.delivery_quote?.total_km != null && order.delivery_quote.method !== 'flat'
                  ? `Delivery fee (${order.delivery_quote.total_km} km)`
                  : 'Delivery fee',
                value: formatKobo(order.delivery_fee_kobo),
              },
              { label: 'Order total', value: formatKobo(total), strong: true },
            ]}
          />
          {order.delivery_quote?.method === 'flat' && (
            <p className="mt-2 text-xs text-warning">
              Flat delivery fee: the vendor or customer location was missing, so distance was not used.
            </p>
          )}
        </Section>
        <Section title="Earnings breakdown">
          <Rows
            rows={[
              { label: 'Vendor earns (their price)', value: order.vendor_earning_kobo == null ? '—' : formatKobo(order.vendor_earning_kobo) },
              {
                label: order.rider_id ? 'Rider earns' : 'Rider earns (not assigned yet)',
                value: order.rider_earning_kobo == null ? '—' : formatKobo(order.rider_earning_kobo),
              },
              ...(hasGains
                ? [
                    { label: 'AVDAN markup on products', value: formatKobo(order.platform_product_gain_kobo ?? 0) },
                    { label: "AVDAN delivery cut", value: formatKobo(order.platform_delivery_gain_kobo ?? 0) },
                    {
                      label: 'AVDAN total',
                      value: formatKobo((order.platform_product_gain_kobo ?? 0) + (order.platform_delivery_gain_kobo ?? 0)),
                      strong: true,
                    },
                  ]
                : []),
            ]}
          />
          {!hasGains && (
            <p className="mt-2 text-xs text-muted-foreground">
              This order was placed before AVDAN earnings were tracked per order.
            </p>
          )}
        </Section>
      </div>

      <RecordTable
        label="Order items"
        title={<h2 className="text-base font-bold">Order items</h2>}
        columns={ITEM_COLUMNS}
        rows={items}
        rowKey={(r) => r.id}
        empty={{ title: 'No items data available' }}
      />

      <div className="grid items-start gap-3.5 lg:grid-cols-2">
        <Section title="Delivery address" hint="Customer destination">
          <DeliveryAddress order={order} />
        </Section>
        <Section title="Order timeline" hint="Recorded events">
          <Timeline events={order.events ?? []} />
        </Section>
      </div>

      {(canOverride || canRefund) && (
        <Section title="Administrative actions" hint="Use only for verified exceptions. Status changes are audited.">
          <Notice tone="gold" icon={<Shield className="h-4 w-4" />}>
            Status overrides are sensitive and irreversible. Verify the order before changing its status.
          </Notice>
          <div className="mt-3 flex flex-wrap gap-2">
            {canOverride && (
              <Button
                variant="outline"
                className="min-h-11 text-destructive"
                onClick={openOverride}
                disabled={NO_OVERRIDE_FROM.has(order.status)}
              >
                <Pencil className="mr-1.5 h-4 w-4" aria-hidden /> Override status
              </Button>
            )}
            {canRefund && (
              <Button variant="outline" className="min-h-11" onClick={() => setRefundOpen(true)}>
                <Wallet className="mr-1.5 h-4 w-4" aria-hidden /> Review refund eligibility
              </Button>
            )}
          </div>
          {NO_OVERRIDE_FROM.has(order.status) && (
            <p className="mt-2 text-xs text-muted-foreground">
              Money has already been released or refunded for this order, so its status can no longer be overridden.
            </p>
          )}
        </Section>
      )}

      {canOverride && (
        <ActionDialog
          open={overrideOpen}
          onOpenChange={setOverrideOpen}
          title="Override order status"
          description="This is a manual override and will be logged."
          confirmLabel="Override status"
          destructive
          requireText="CONFIRM"
          reason={{ label: 'Note (required)', minLength: 3, maxLength: 500 }}
          disabled={!newStatus || (needsProof && proof.trim().length < (proofKind === 'code' ? 4 : 8))}
          loading={override.isPending}
          error={override.error?.message ?? null}
          onConfirm={({ reason }) =>
            override.mutate(
              {
                status: newStatus,
                reason,
                proof: needsProof ? (proofKind === 'code' ? { delivery_code: proof.trim() } : { proof_url: proof.trim() }) : undefined,
              },
              { onSuccess: () => setOverrideOpen(false) },
            )
          }
        >
          <Notice tone="gold">Changing order status can affect tracking and money. Verify the records first.</Notice>
          <div className="space-y-1.5">
            <p className="text-[13px] font-bold">New status</p>
            <FilterSelect
              label="New status"
              className="w-full"
              value={newStatus}
              onChange={setNewStatus}
              options={[
                { value: '', label: 'Select a status' },
                ...Object.entries(ORDER_STATUS)
                  .filter(([value]) => value !== order.status && !NO_OVERRIDE_TO.has(value) && (canForce || DELIVERY_ONLY.has(value)))
                  .map(([value, meta]) => ({ value, label: meta.label })),
              ]}
            />
          </div>
          {needsProof && (
            <div className="space-y-1.5">
              <p className="text-[13px] font-bold">Proof of delivery (required)</p>
              <FilterSelect
                label="Proof type"
                className="w-full"
                value={proofKind}
                onChange={(v) => {
                  setProofKind(v === 'photo' ? 'photo' : 'code')
                  setProof('')
                }}
                options={[
                  { value: 'code', label: 'The code the customer read out' },
                  { value: 'photo', label: 'Link to a photo or signature' },
                ]}
              />
              <Input
                className="h-11"
                inputMode={proofKind === 'code' ? 'numeric' : 'url'}
                maxLength={proofKind === 'code' ? 6 : 500}
                placeholder={proofKind === 'code' ? '4-digit delivery code' : 'https://…'}
                value={proof}
                onChange={(e) => setProof(e.target.value)}
                aria-label="Proof of delivery"
              />
            </div>
          )}
        </ActionDialog>
      )}

      {/* Design only: no refund request is sent from here. */}
      <ResponsiveDialog
        open={refundOpen}
        onOpenChange={setRefundOpen}
        title="Review refund eligibility"
        footer={
          <>
            <Button variant="outline" className="min-h-11" onClick={() => setRefundOpen(false)}>
              Close
            </Button>
            <Button className="min-h-11" disabled>
              Refunds not enabled here
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Notice tone="gold" icon={<Shield className="h-4 w-4" />}>
            Refunds cannot be started from this screen yet. Eligibility, available funds and the amount must be
            verified by the payment service first.
          </Notice>
          <Rows
            rows={[
              { label: 'Order', value: `#${order.id.slice(0, 8).toUpperCase()}` },
              { label: 'Status', value: orderStatusMeta(order.status).label },
              { label: 'Order total', value: formatKobo(total) },
            ]}
          />
        </div>
      </ResponsiveDialog>

      {canAssignRider && reassignOpen && order.status === 'READY_FOR_PICKUP' && order.rider_id && (
        <AssignRiderDialog
          orderId={order.id}
          totalKobo={total}
          vendorName={order.vendor_name}
          fromRider={order.rider_name ?? null}
          onOpenChange={setReassignOpen}
        />
      )}

      {canAssignRider && assignOpen && needsRider && (
        <AssignRiderDialog
          orderId={order.id}
          totalKobo={total}
          vendorName={order.vendor_name}
          onOpenChange={setAssignOpen}
        />
      )}
    </PageWrapper>
  )
}
