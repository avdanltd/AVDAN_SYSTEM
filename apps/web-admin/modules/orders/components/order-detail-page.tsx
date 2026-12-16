'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Bike, ChevronRight } from 'lucide-react'

import {
  OrderStatusBadge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Badge,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Input,
  Skeleton,
  EmptyState,
  DataTable,
  Column,
} from '@avdan/ui'
import { ApiClientError } from '@/lib/api-client'
import { useAdminOrder } from '../hooks/use-admin-order'
import { useOverrideStatus } from '../hooks/use-override-status'
import { AssignRiderDialog } from '@/modules/dispatch/components/assign-rider-dialog'
import { useSession } from '@/modules/auth/hooks/use-session'
import type { AdminOrderItem } from '../types'
import { formatKobo, formatDate } from '@/lib/format'
import { ROUTES } from '@/config/routes'

const STATUS_OPTIONS = [
  'PENDING', 'PAID', 'VENDOR_ACCEPTED', 'VENDOR_REJECTED',
  'PREPARING', 'READY_FOR_PICKUP', 'PICKED_UP', 'IN_TRANSIT_TO_HUB',
  'ARRIVED_AT_HUB', 'AT_HUB', 'QA_IN_PROGRESS', 'QA_PASSED', 'QA_FAILED',
  'VENDOR_REMEDIATION', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED_DELIVERY',
  'PAYMENT_RELEASE_PENDING', 'PAYMENT_RELEASED', 'COMPLETED',
  'CANCELLED', 'REFUND_INITIATED', 'DISPUTED', 'DISPUTE_RESOLVED',
]

interface OrderDetailPageProps {
  orderId: string
}

export function OrderDetailPage({ orderId }: OrderDetailPageProps) {
  const router = useRouter()
  const { role } = useSession()
  const { data: order, isLoading, error, refetch } = useAdminOrder(orderId)
  const { mutate: overrideStatus, isPending: overriding } = useOverrideStatus(orderId)

  const [newStatus, setNewStatus] = useState('')
  const [reason, setReason] = useState('')
  const [confirmText, setConfirmText] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [assignOpen, setAssignOpen] = useState(false)

  const itemColumns: Column<AdminOrderItem>[] = [
    { key: 'name', header: 'Product', cell: (r) => <span className="font-medium">{r.product_name}</span> },
    { key: 'qty', header: 'Qty', cell: (r) => <span>{r.quantity}</span> },
    {
      key: 'price',
      header: 'Unit Price',
      cell: (r) => <span className="tabular-nums">{formatKobo(r.price_kobo)}</span>,
    },
    {
      key: 'total',
      header: 'Total',
      cell: (r) => (
        <span className="tabular-nums font-medium">{formatKobo(r.price_kobo * r.quantity)}</span>
      ),
    },
  ]

  function handleOverride() {
    overrideStatus({ status: newStatus, reason }, {
      onSuccess: () => {
        setConfirmOpen(false)
        setConfirmText('')
        setNewStatus('')
        setReason('')
      },
    })
  }

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 p-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!order && error && !(error instanceof ApiClientError && error.status === 404)) {
    return (
      <div className="p-6">
        <EmptyState
          title="Couldn't load this order"
          description="Check your connection and try again."
          action={{ label: 'Retry', onClick: () => void refetch() }}
        />
      </div>
    )
  }

  if (!order) {
    return (
      <div className="p-6">
        <EmptyState title="Order not found" description="This order does not exist or has been removed." />
      </div>
    )
  }

  const events = order.events ?? []
  const items = order.items ?? []

  return (
    <div className="flex flex-col gap-6 p-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => router.push(ROUTES.orders)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="font-mono text-lg font-semibold text-foreground">{order.id}</h1>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="text-sm text-muted-foreground">Created {formatDate(order.created_at)}</p>
        </div>
      </div>

      {/* Meta cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Customer</p>
            <p className="mt-1 text-sm font-medium">{order.customer_name ?? `${order.customer_id.slice(0, 12)}…`}</p>
            {order.customer_phone && (
              <a href={`tel:${order.customer_phone}`} className="block text-xs text-primary hover:underline">
                {order.customer_phone}
              </a>
            )}
            {order.customer_email && <p className="break-all text-xs text-muted-foreground">{order.customer_email}</p>}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Vendor</p>
            <p className="mt-1 text-sm font-medium">{order.vendor_name ?? `${order.vendor_id.slice(0, 12)}…`}</p>
            {order.vendor_phone && (
              <a href={`tel:${order.vendor_phone}`} className="block text-xs text-primary hover:underline">
                {order.vendor_phone}
              </a>
            )}
            {order.vendor_email && <p className="break-all text-xs text-muted-foreground">{order.vendor_email}</p>}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Rider</p>
            {order.rider_id ? (
              <div className="mt-1">
                <p className="text-sm font-medium">{order.rider_name ?? `${order.rider_id.slice(0, 12)}…`}</p>
                {order.rider_phone && (
                  <a href={`tel:${order.rider_phone}`} className="text-xs text-primary hover:underline">
                    {order.rider_phone}
                  </a>
                )}
              </div>
            ) : order.status === 'READY_FOR_PICKUP' && role === 'admin' ? (
              <Button size="sm" variant="outline" className="mt-1.5 h-7" onClick={() => setAssignOpen(true)}>
                <Bike className="mr-1.5 h-3.5 w-3.5" />
                Assign Rider
              </Button>
            ) : (
              <p className="mt-1 text-sm font-medium text-muted-foreground">Unassigned</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Hub</p>
            {order.hub_name ? (
              <div className="mt-1">
                <p className="text-sm font-medium">{order.hub_name}</p>
                {order.hub_address && (
                  <p className="text-xs text-muted-foreground">{order.hub_address}</p>
                )}
                {order.hub_description && (
                  <p className="text-xs text-muted-foreground">{order.hub_description}</p>
                )}
              </div>
            ) : (
              <p className="mt-1 text-sm font-medium text-muted-foreground">Not routed yet</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Order Total</p>
            <p className="mt-1 text-lg font-bold tabular-nums">
              {formatKobo(order.total_kobo + order.delivery_fee_kobo)}
            </p>
            {order.delivery_quote?.method === 'flat' ? (
              <p className="mt-1 text-xs text-warning">
                Flat delivery fee: the vendor or customer location was missing, so distance was not used.
              </p>
            ) : order.delivery_quote?.total_km != null ? (
              <p className="mt-1 text-xs text-muted-foreground">
                Delivery {formatKobo(order.delivery_fee_kobo)} for {order.delivery_quote.total_km} km
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* What AVDAN earns on this order */}
      <Card>
        <CardHeader>
          <CardTitle>AVDAN earnings</CardTitle>
        </CardHeader>
        <CardContent>
          {order.platform_product_gain_kobo == null && order.platform_delivery_gain_kobo == null ? (
            <p className="text-sm text-muted-foreground">
              This order was placed before earnings were tracked per order, so there is no breakdown.
            </p>
          ) : (
            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-muted-foreground">From products (markup)</dt>
                <dd className="mt-1 text-lg font-semibold tabular-nums">
                  {formatKobo(order.platform_product_gain_kobo ?? 0)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">From delivery (AVDAN's cut)</dt>
                <dd className="mt-1 text-lg font-semibold tabular-nums">
                  {formatKobo(order.platform_delivery_gain_kobo ?? 0)}
                </dd>
                <p className="text-xs text-muted-foreground">
                  of {formatKobo(order.delivery_fee_kobo)} delivery fee
                </p>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Total AVDAN makes</dt>
                <dd className="mt-1 text-lg font-bold tabular-nums text-success">
                  {formatKobo((order.platform_product_gain_kobo ?? 0) + (order.platform_delivery_gain_kobo ?? 0))}
                </dd>
              </div>
            </dl>
          )}
        </CardContent>
      </Card>

      {/* What the vendor and the rider earn on this order */}
      <Card>
        <CardHeader>
          <CardTitle>Vendor &amp; rider earnings</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted-foreground">Vendor earns{order.vendor_name ? ` (${order.vendor_name})` : ''}</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums">
                {order.vendor_earning_kobo == null ? '—' : formatKobo(order.vendor_earning_kobo)}
              </dd>
              <p className="text-xs text-muted-foreground">their price for the items</p>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">
                Rider earns{order.rider_name ? ` (${order.rider_name})` : order.rider_id ? '' : ' (not assigned yet)'}
              </dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums">
                {order.rider_earning_kobo == null ? '—' : formatKobo(order.rider_earning_kobo)}
              </dd>
              <p className="text-xs text-muted-foreground">
                of {formatKobo(order.delivery_fee_kobo)} delivery fee
              </p>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Together</dt>
              <dd className="mt-1 text-lg font-bold tabular-nums">
                {formatKobo((order.vendor_earning_kobo ?? 0) + (order.rider_earning_kobo ?? 0))}
              </dd>
              <p className="text-xs text-muted-foreground">paid out to them, not AVDAN&apos;s</p>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* Order Items */}
      <Card>
        <CardHeader>
          <CardTitle>Order Items</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">No items data available.</p>
          ) : (
            <DataTable
              columns={itemColumns}
              data={items}
              keyExtractor={(r) => r.id}
            />
          )}
          <div className="flex flex-col gap-1 border-t border-border px-4 py-3 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatKobo(order.total_kobo)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Delivery fee</span>
              <span className="tabular-nums">{formatKobo(order.delivery_fee_kobo)}</span>
            </div>
            <div className="flex justify-between font-medium text-foreground">
              <span>Total charged</span>
              <span className="tabular-nums">{formatKobo(order.total_kobo + order.delivery_fee_kobo)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Delivery Address */}
      <Card>
        <CardHeader>
          <CardTitle>Delivery Address</CardTitle>
        </CardHeader>
        <CardContent>
          <pre className="rounded bg-secondary p-3 text-xs text-foreground overflow-auto">
            {JSON.stringify(order.delivery_address, null, 2)}
          </pre>
        </CardContent>
      </Card>

      {/* Event Timeline */}
      <Card>
        <CardHeader>
          <CardTitle>Order Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          {events.length === 0 ? (
            <p className="text-sm text-muted-foreground">No events recorded.</p>
          ) : (
            <ol className="relative ml-4 border-l border-border">
              {events.map((event) => (
                <li key={event.id} className="mb-6 ml-6">
                  <span className="absolute -left-2 flex h-4 w-4 items-center justify-center rounded-full bg-primary ring-4 ring-background" />
                  <div className="flex items-center gap-2">
                    {event.from_state && (
                      <>
                        <Badge variant="secondary" className="text-xs capitalize">
                          {event.from_state.replace(/_/g, ' ')}
                        </Badge>
                        <ChevronRight className="h-3 w-3 text-muted-foreground" />
                      </>
                    )}
                    <Badge className="text-xs capitalize">
                      {event.to_state.replace(/_/g, ' ')}
                    </Badge>
                    {event.actor_role && (
                      <span className="text-xs text-muted-foreground">by {event.actor_role}</span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{formatDate(event.created_at)}</p>
                  {event.metadata && Object.keys(event.metadata).length > 0 && (
                    <pre className="mt-1 rounded bg-secondary px-2 py-1 text-xs text-muted-foreground">
                      {JSON.stringify(event.metadata)}
                    </pre>
                  )}
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      {/* Admin Override — only for admin role */}
      {(role === 'admin') && (
        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle className="text-destructive">Admin Override</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              Manually override the order status. This action is logged and irreversible.
            </p>
            <div className="flex gap-3">
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger className="w-64">
                  <SelectValue placeholder="Select new status…" />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s.replace(/_/g, ' ')}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Textarea
              placeholder="Reason for override (required)…"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
            />
            <div>
              <Button
                variant="destructive"
                disabled={!newStatus || !reason.trim()}
                onClick={() => {
                  setConfirmText('')
                  setConfirmOpen(true)
                }}
              >
                Override Status
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Override Confirm Dialog */}
      <Dialog open={confirmOpen} onOpenChange={(o) => !o && setConfirmOpen(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm Status Override</DialogTitle>
            <DialogDescription>
              This is a manual override and will be logged. Type{' '}
              <strong className="text-destructive">CONFIRM</strong> to proceed.
            </DialogDescription>
          </DialogHeader>
          <Input
            placeholder="Type CONFIRM"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={overriding}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={confirmText !== 'CONFIRM' || overriding}
              onClick={handleOverride}
            >
              {overriding ? 'Overriding…' : 'Override'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {assignOpen && (
        <AssignRiderDialog
          orderId={order.id}
          totalKobo={order.total_kobo + order.delivery_fee_kobo}
          onOpenChange={setAssignOpen}
        />
      )}
    </div>
  )
}
