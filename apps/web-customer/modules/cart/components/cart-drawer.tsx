'use client'

import { useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { Minus, Plus, Store, Trash2, ShoppingCart } from 'lucide-react'

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
  Button,
} from '@avdan/ui'
import { lineKey, useCartStore } from '../store/cart.store'
import { ROUTES } from '@/config/routes'

function formatPrice(kobo: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(kobo / 100)
}

interface CartDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CartDrawer({ open, onOpenChange }: CartDrawerProps) {
  const router = useRouter()
  const { items, updateQuantity, removeItem, totalKobo, vendorName, itemCount } = useCartStore()
  const count = itemCount()

  function handleCheckout() {
    onOpenChange(false)
    // Full page load, not router.push: checkout is behind the auth gate, and a guest's
    // client-side RSC navigation hit a proxy redirect to the (auth) layout and rendered
    // a 404. A document request lets the browser follow the redirect to /login natively.
    window.location.assign(ROUTES.checkout)
  }

  function handleStartShopping() {
    onOpenChange(false)
    router.push(ROUTES.products)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col p-0 sm:max-w-[26rem]">
        <SheetHeader className="space-y-0 border-b border-border px-5 py-4 text-left">
          <SheetTitle className="text-[1.3rem] font-bold tracking-[-0.02em]">
            Your cart
            {count > 0 && <span className="ml-2 text-base font-normal text-muted-foreground">({count} {count === 1 ? 'item' : 'items'})</span>}
          </SheetTitle>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-10 text-center">
            <span className="grid h-20 w-20 place-items-center rounded-full bg-accent text-info">
              <ShoppingCart className="h-9 w-9" aria-hidden />
            </span>
            <div>
              <p className="text-[1.15rem] font-bold">Your cart is empty</p>
              <p className="mt-1 text-sm text-muted-foreground">Add items from local stores to get started.</p>
            </div>
            <Button onClick={handleStartShopping} className="mt-2 h-12 rounded-xl px-6 font-bold">
              Start shopping
            </Button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {/* One group per store; a cart holds one store today, and more groups slot in here. */}
              <section aria-label={vendorName ? `Items from ${vendorName}` : 'Items'}>
                {vendorName && (
                  <p className="mb-1 inline-flex items-center gap-2 font-bold text-info">
                    <Store className="h-[18px] w-[18px]" aria-hidden />
                    {vendorName}
                  </p>
                )}
                <ul className="divide-y divide-border">
                  {items.map((item) => {
                    const atMax = item.max !== undefined && item.quantity >= item.max
                    const option = [item.size, item.color].filter(Boolean).join(' · ')
                    return (
                      <li key={lineKey(item)} className="grid grid-cols-[72px_1fr] gap-3.5 py-4">
                        <Link href={ROUTES.product(item.product_id)} onClick={() => onOpenChange(false)} className="relative block aspect-square overflow-hidden rounded-xl bg-secondary">
                          {item.image_url ? (
                            <Image src={item.image_url} alt="" fill className="object-cover" sizes="72px" />
                          ) : (
                            <span className="grid h-full place-items-center text-muted-foreground/40">
                              <ShoppingCart className="h-5 w-5" />
                            </span>
                          )}
                        </Link>
                        <div className="min-w-0">
                          <Link href={ROUTES.product(item.product_id)} onClick={() => onOpenChange(false)} className="line-clamp-2 font-bold leading-snug hover:text-info">
                            {item.name}
                          </Link>
                          {option && <p className="mt-0.5 text-[0.88rem] text-muted-foreground">{option}</p>}
                          <div className="mt-1 flex items-baseline justify-between gap-2">
                            <small className="text-muted-foreground">
                              {formatPrice(item.price_kobo)} × {item.quantity}
                            </small>
                            <b>{formatPrice(item.price_kobo * item.quantity)}</b>
                          </div>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <div className="inline-flex overflow-hidden rounded-xl border border-border">
                              <button type="button" onClick={() => updateQuantity(lineKey(item), item.quantity - 1)} aria-label={`Fewer ${item.name}`} className="grid h-11 w-11 place-items-center hover:bg-secondary">
                                <Minus className="h-4 w-4" />
                              </button>
                              <b className="grid min-w-9 place-items-center" aria-live="polite">{item.quantity}</b>
                              <button type="button" onClick={() => updateQuantity(lineKey(item), item.quantity + 1)} disabled={atMax} aria-label={`More ${item.name}`} className="grid h-11 w-11 place-items-center hover:bg-secondary disabled:opacity-40">
                                <Plus className="h-4 w-4" />
                              </button>
                            </div>
                            <button type="button" onClick={() => removeItem(lineKey(item))} aria-label={`Remove ${item.name}`} className="inline-flex min-h-11 items-center gap-1.5 px-2 text-[0.88rem] font-bold text-muted-foreground hover:text-destructive">
                              <Trash2 className="h-4 w-4" />
                              Remove
                            </button>
                          </div>
                          {atMax && <p className="mt-1 text-[0.82rem] font-bold text-[#8a5a00]">That is all the store has.</p>}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </section>
            </div>

            <SheetFooter className="flex-col gap-3 border-t border-border px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 sm:flex-col sm:space-x-0">
              <div className="flex items-baseline justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <b className="text-[1.4rem] tracking-[-0.02em]">{formatPrice(totalKobo())}</b>
              </div>
              <p className="-mt-1 text-[0.85rem] text-muted-foreground">Delivery is quoted from your address at checkout.</p>
              <Button className="h-[54px] w-full rounded-xl text-[1.03rem] font-bold" size="lg" onClick={handleCheckout}>
                Checkout
              </Button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
