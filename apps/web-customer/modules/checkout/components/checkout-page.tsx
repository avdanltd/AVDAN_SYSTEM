'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  AddressFields,
  Button,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Label,
  LocationPrompt,
  Separator,
  Textarea,
  toast,
} from '@avdan/ui'
import { Loader2, Lock, Store } from 'lucide-react'
import Link from 'next/link'
import { Crumbs, PageHead } from '@/components/common/page-head'
import { checkoutSchema, type CheckoutInput } from '../schemas/checkout.schemas'
import { useCreateOrder, useCreateOrders, useDeliveryQuotes, useInitiateGroupPayment, useInitiatePayment } from '../hooks/use-checkout'
import type { OrderCreated } from '../services/checkout.service'
import { useAddressesStore } from '@/modules/profile/store/addresses.store'
import { groupByStore, lineKey, useCartStore } from '@/modules/cart/store/cart.store'
import { useSession } from '@/modules/auth/hooks/use-session'
import { ROUTES } from '@/config/routes'

function formatPrice(kobo: number): string {
  return (kobo / 100).toLocaleString('en-NG', { style: 'currency', currency: 'NGN' })
}

const CHECKOUT_DRAFT_KEY = 'avdan_checkout_draft'

export function CheckoutPage() {
  const router = useRouter()
  const { items, totalKobo, clearCart } = useCartStore()
  const groups = groupByStore(items)
  const saved = useAddressesStore((st) => st.items)
  const { user } = useSession()

  // Set once the orders exist (one per store) and the real delivery fees are known; payment follows.
  const [placed, setPlaced] = useState<OrderCreated[] | null>(null)

  const { mutateAsync: createOrder, isPending: isCreatingOne } = useCreateOrder()
  const { mutateAsync: createOrders, isPending: isCreatingMany } = useCreateOrders()
  const { mutateAsync: initiatePayment, isPending: isInitiatingOne } = useInitiatePayment()
  const { mutateAsync: initiateGroup, isPending: isInitiatingMany } = useInitiateGroupPayment()

  const isCreating = isCreatingOne || isCreatingMany
  const isInitiating = isInitiatingOne || isInitiatingMany
  const isLoading = isCreating || isInitiating
  const [locating, setLocating] = useState(false)

  const form = useForm<CheckoutInput>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      delivery_address: { street: '', city: '', state: '', lga: '', landmark: '', notes: '', lat: undefined, lng: undefined },
      customer_note: '',
      contact_phone: user?.phone ?? '',
    },
  })

  const addressValues = form.watch('delivery_address')
  const lat = form.watch('delivery_address.lat')
  const lng = form.watch('delivery_address.lng')
  const quoteResults = useDeliveryQuotes(groups, lat, lng)
  const quotes = quoteResults.map((q) => q.data)
  const quoting = quoteResults.some((q) => q.isFetching)

  function captureLocation() {
    if (!('geolocation' in navigator)) {
      toast.error('Your browser cannot share location. Try another browser or device.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        form.setValue('delivery_address.lat', pos.coords.latitude, { shouldValidate: true })
        form.setValue('delivery_address.lng', pos.coords.longitude, { shouldValidate: true })
        setLocating(false)
      },
      () => {
        setLocating(false)
        toast.error('Could not get your location. Allow location access and try again.')
      },
      { enableHighAccuracy: true, timeout: 15_000 },
    )
  }

  // Keep what was typed (address, phone, notes, captured location) for this browser tab, so a page
  // reload — common on phones when they bounce to Settings to switch location on — never makes the
  // customer re-enter the state and local government. Per-tab, cleared when they leave for payment.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(CHECKOUT_DRAFT_KEY)
      if (raw) {
        const draft = JSON.parse(raw) as Partial<CheckoutInput>
        form.reset({ ...form.getValues(), ...draft, delivery_address: { ...form.getValues('delivery_address'), ...draft.delivery_address } })
      }
    } catch {
      // storage blocked or corrupt draft: start empty
    }
    const sub = form.watch((values) => {
      try {
        sessionStorage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify(values))
      } catch {
        // ignore
      }
    })
    return () => sub.unsubscribe()
  }, [form])

  // Prefill phone once session loads
  useEffect(() => {
    if (user?.phone && !form.getValues('contact_phone')) {
      form.setValue('contact_phone', user.phone)
    }
  }, [user?.phone, form])

  // The persisted cart is empty on the server-rendered first pass and only fills in once the
  // browser has hydrated, so an empty cart only means "empty" after mount.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  // Set just before we hand off to Paystack. Clearing the cart empties `items`, and without this
  // guard the empty-cart redirect below navigates home and races the Paystack redirect: Android
  // browsers let the Paystack navigation win, iPhone Safari let the home redirect win.
  const leavingForPayment = useRef(false)

  // If cart is empty, redirect home
  useEffect(() => {
    if (mounted && items.length === 0 && !leavingForPayment.current) {
      router.replace(ROUTES.home)
    }
  }, [mounted, items.length, router])

  if (items.length === 0) {
    return null
  }

  async function onSubmit(data: CheckoutInput) {
    const address = { ...data.delivery_address, phone: data.contact_phone }
    const customerNote = data.customer_note?.trim() || undefined
    const lines = (g: (typeof groups)[number]) =>
      g.items.map((i) => ({ product_id: i.product_id, quantity: i.quantity, size: i.size ?? null, color: i.color ?? null }))
    try {
      // One store keeps the single-order path; several stores are created together, all or nothing.
      const created =
        groups.length === 1
          ? [await createOrder({ vendor_id: groups[0]!.vendorId, items: lines(groups[0]!), delivery_address: address, customer_note: customerNote })]
          : await createOrders({ stores: groups.map((g) => ({ vendor_id: g.vendorId, items: lines(g), customer_note: customerNote })), delivery_address: address })
      // The orders are placed but not yet paid: show the real, confirmed delivery fee for each store
      // before sending the customer to pay, rather than charging a total they never saw.
      setPlaced(created)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to place order. Please try again.'
      toast.error(message)
    }
  }

  async function onPay() {
    if (!placed) return
    try {
      const payment =
        placed.length === 1 ? await initiatePayment(placed[0]!.id) : await initiateGroup(placed.map((o) => o.id))
      leavingForPayment.current = true
      try {
        sessionStorage.removeItem(CHECKOUT_DRAFT_KEY)
      } catch {
        // ignore
      }
      clearCart()
      // Redirect to Paystack payment page
      window.location.assign(payment.payment_url)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to start payment. Please try again.'
      toast.error(message)
    }
  }

  // Each store's delivery fee: confirmed once its order exists, otherwise from the quote.
  const feeFor = (vendorId: string, i: number): number | null =>
    placed?.find((o) => o.vendor_id === vendorId)?.delivery_fee_kobo ?? quotes[i]?.fee_kobo ?? null
  const fees = groups.map((g, i) => feeFor(g.vendorId, i))
  const allFeesKnown = fees.every((f) => f !== null)
  const deliveryTotalKobo = fees.reduce<number>((sum, f) => sum + (f ?? 0), 0)
  const grandTotalKobo = totalKobo() + deliveryTotalKobo
  // Admin-set floor on each store's item subtotal. Only known once its quote has loaded; the API
  // enforces it regardless, this just explains it before the customer hits an error.
  const belowMinimum = groups.some((g, i) => (quotes[i]?.min_order_kobo ?? 0) > 0 && g.subtotalKobo < (quotes[i]?.min_order_kobo ?? 0))
  const minimumNotes = groups.flatMap((g, i) => {
    const min = quotes[i]?.min_order_kobo ?? 0
    return min > 0 && g.subtotalKobo < min ? [`${g.vendorName}: the minimum order is ${formatPrice(min)}. Add ${formatPrice(min - g.subtotalKobo)} more.`] : []
  })
  const placedOrder = placed
  const setPlacedOrder = setPlaced
  const quote = quotes.find((q) => q?.hub_name !== undefined || q?.total_km != null)

  const box = 'rounded-[20px] border border-border bg-background p-6 max-sm:p-5'

  return (
    <div>
      <Crumbs items={[{ label: 'Home', href: ROUTES.home }, { label: 'Checkout' }]} />
      <PageHead
        title="Checkout"
        intro={groups.length > 1 ? 'Pay once. Each store will prepare and deliver its own order.' : 'Confirm where to deliver, then pay securely.'}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px] lg:items-start">
        <div className="space-y-6">
          {/* Delivery details */}
          <section className={box}>
            <h2 className="text-[1.3rem] font-bold tracking-[-0.02em]">Delivery address</h2>
            {placedOrder && (
              <p className="mt-1 text-sm text-muted-foreground">
                {placedOrder.length > 1 ? 'Orders placed.' : 'Order placed.'}{' '}
                <button type="button" className="font-bold text-info underline underline-offset-2" onClick={() => setPlacedOrder(null)}>
                  Edit details
                </button>
              </p>
            )}
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="mt-4 space-y-4">
                <fieldset disabled={!!placedOrder || isLoading} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="contact_phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone Number</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. 08012345678" type="tel" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {saved.length > 0 && (
                    <div className="space-y-2">
                      <Label>Use a saved address</Label>
                      <div className="flex flex-wrap gap-2">
                        {saved.map((a) => (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => {
                              for (const key of ['street', 'city', 'state', 'lga', 'landmark'] as const) {
                                form.setValue(`delivery_address.${key}`, a[key], { shouldValidate: form.formState.isSubmitted })
                              }
                            }}
                            className="inline-flex min-h-11 max-w-full items-center rounded-full border border-border px-4 text-[0.92rem] font-bold hover:bg-secondary"
                          >
                            <span className="truncate">{a.street}, {a.city}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <AddressFields
                    idPrefix="checkout"
                    value={{
                      street: addressValues.street ?? '',
                      city: addressValues.city ?? '',
                      state: addressValues.state ?? '',
                      lga: addressValues.lga ?? '',
                      landmark: addressValues.landmark ?? '',
                    }}
                    onChange={(next) => {
                      for (const key of ['street', 'city', 'state', 'lga', 'landmark'] as const) {
                        if (next[key] !== (addressValues[key] ?? '')) {
                          form.setValue(`delivery_address.${key}`, next[key], {
                            shouldValidate: form.formState.isSubmitted,
                          })
                        }
                      }
                    }}
                  />
                  {(['street', 'city', 'state', 'lga'] as const).map((key) => {
                    const message = form.formState.errors.delivery_address?.[key]?.message
                    return message ? (
                      <p key={key} className="text-sm text-destructive">
                        {message}
                      </p>
                    ) : null
                  })}

                  <div className="space-y-2">
                    <Label>Delivery Location</Label>
                    <LocationPrompt
                      instruction="Click here to calculate your delivery fee and route a rider to you"
                      captured={lat !== undefined && lng !== undefined}
                      loading={locating}
                      onClick={captureLocation}
                    />
                    {quote && quote.total_km != null && groups.length === 1 && (
                      <p className="text-xs text-muted-foreground">
                        Delivery is priced on the route
                        {quote.hub_name ? ` store → ${quote.hub_name} hub → you` : ' store → you'} (about{' '}
                        {quote.total_km.toFixed(1)} km).
                      </p>
                    )}
                    <p className="text-sm text-destructive">{form.formState.errors.delivery_address?.lat?.message}</p>
                  </div>

                  <FormField
                    control={form.control}
                    name="delivery_address.notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Delivery notes (optional)</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Gate code, floor number, anything else the rider should know…"
                            className="resize-none"
                            rows={3}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="customer_note"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Note to the seller (optional)</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Anything the seller should know, like a preferred colour or gift wrapping…"
                            className="resize-none"
                            rows={2}
                            maxLength={300}
                            {...field}
                            value={field.value ?? ''}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </fieldset>

                {!placedOrder && minimumNotes.length > 0 && (
                  <div role="alert" className="space-y-1 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
                    {minimumNotes.map((n) => (
                      <p key={n}>{n}</p>
                    ))}
                  </div>
                )}

                {!placedOrder ? (
                  <Button type="submit" className="h-[54px] w-full rounded-xl text-[1.03rem] font-bold" size="lg" disabled={isLoading || belowMinimum}>
                    {isCreating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Placing {groups.length > 1 ? 'orders' : 'order'}…
                      </>
                    ) : (
                      'Continue to payment'
                    )}
                  </Button>
                ) : null}
              </form>
            </Form>
          </section>

          {/* The stores in this checkout */}
          <section aria-label="Items by store" className="space-y-4">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-[1.3rem] font-bold tracking-[-0.02em]">
                {groups.length} {groups.length === 1 ? 'store' : 'stores'}
              </h2>
              <Link href={ROUTES.products} className="font-bold text-info hover:underline hover:underline-offset-4">
                Keep shopping
              </Link>
            </div>
            {groups.map((g, gi) => (
              <div key={g.vendorId} className={box}>
                <p className="mb-1 inline-flex items-center gap-2 font-bold text-info">
                  <Store className="h-[18px] w-[18px]" aria-hidden />
                  {g.vendorName}
                </p>
                <ul className="divide-y divide-border">
                  {g.items.map((item) => (
                    <li key={lineKey(item)} className="flex items-baseline justify-between gap-3 py-2.5 text-[0.95rem]">
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 font-bold">{item.name}</span>
                        <span className="text-[0.88rem] text-muted-foreground">
                          {[item.size, item.color].filter(Boolean).join(' · ')}
                          {[item.size, item.color].some(Boolean) ? ' · ' : ''}
                          {formatPrice(item.price_kobo)} × {item.quantity}
                        </span>
                      </span>
                      <b className="shrink-0">{formatPrice(item.price_kobo * item.quantity)}</b>
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex items-baseline justify-between border-t border-border pt-3">
                  <span className="font-bold">Delivery</span>
                  <b>{fees[gi] === null ? (quoting ? 'Calculating…' : 'Share your location') : formatPrice(fees[gi] as number)}</b>
                </div>
                {quotes[gi] && quotes[gi]!.discount_kobo > 0 && fees[gi] !== null && (
                  <p className="mt-2 rounded-lg bg-success-muted px-3 py-1.5 text-[0.82rem] font-bold text-success">
                    {quotes[gi]!.promo_label ?? 'Delivery discount'}: {quotes[gi]!.promo_percent}% off, you save {formatPrice(quotes[gi]!.discount_kobo)}.
                  </p>
                )}
                {quotes[gi] && quotes[gi]!.special_fee_kobo > 0 && fees[gi] !== null && (
                  <small className="mt-1 block text-muted-foreground">Includes {formatPrice(quotes[gi]!.special_fee_kobo)} for bulky items.</small>
                )}
              </div>
            ))}
          </section>
        </div>

        {/* Order summary */}
        <aside className={`${box} space-y-3 lg:sticky lg:top-24`}>
          <h2 className="text-[1.3rem] font-bold tracking-[-0.02em]">Order summary</h2>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Items</span>
            <b>{formatPrice(totalKobo())}</b>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Delivery{groups.length > 1 ? ` (${groups.length} stores)` : ''}</span>
            <b>{allFeesKnown ? formatPrice(deliveryTotalKobo) : quoting ? 'Calculating…' : 'Share your location'}</b>
          </div>
          <Separator />
          <div className="flex items-baseline justify-between">
            <span className="font-bold">Total</span>
            <b className="text-[1.5rem] tracking-[-0.02em]">{formatPrice(grandTotalKobo)}</b>
          </div>
          {placedOrder ? (
            <Button type="button" className="h-[54px] w-full gap-2 rounded-xl text-[1.03rem] font-bold" size="lg" disabled={isLoading} onClick={onPay}>
              {isInitiating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Redirecting to payment…
                </>
              ) : (
                <>
                  <Lock className="h-[18px] w-[18px]" aria-hidden />
                  Pay {formatPrice(grandTotalKobo)}
                </>
              )}
            </Button>
          ) : (
            <p className="text-[0.85rem] text-muted-foreground">Add your address and location, then continue to payment.</p>
          )}
          <p className="text-center text-[0.82rem] text-muted-foreground">
            Paid securely with Paystack. You&apos;ll be redirected after clicking Pay.
          </p>
        </aside>
      </div>
    </div>
  )
}
