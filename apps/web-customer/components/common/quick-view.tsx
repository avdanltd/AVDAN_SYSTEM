'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Heart, ShoppingCart, Star } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog, Dialog, DialogContent, DialogDescription, DialogTitle, hasPriceRange } from '@avdan/ui'

import { ROUTES } from '@/config/routes'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useSignInPrompt } from '@/modules/auth/store/sign-in-prompt.store'
import { useCartStore } from '@/modules/cart/store/cart.store'
import { useQuickView } from '@/modules/products/store/quick-view.store'
import { useWishlistStore } from '@/modules/wishlist/store/wishlist.store'

const naira = (kobo: number) =>
  new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(kobo / 100)

/**
 * Quick view (Handoff 03 inspect()): picture, store, rating, size or unit choice, price and Add to cart,
 * as a bottom sheet on phones and a centred dialog on larger screens. Products with colours as well as
 * sizes send the shopper to the product page, where both are chosen together.
 */
export function QuickView() {
  const router = useRouter()
  const { product, close } = useQuickView()
  const { addItem, clearCart, vendorId } = useCartStore()
  const isSignedIn = useAuthStore((s) => s.isAuthenticated)
  const openPrompt = useSignInPrompt((s) => s.open)
  const saved = useWishlistStore((s) => (product ? s.ids.includes(product.id) : false))
  const toggleSaved = useWishlistStore((s) => s.toggle)
  const [size, setSize] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)

  useEffect(() => setSize(null), [product?.id])

  if (!product) return <Dialog open={false} />

  const sizes = product.sizes ?? []
  const colors = product.colors ?? []
  const needsPage = colors.length > 0
  const href = ROUTES.product(product.id)
  const outOfStock = !product.available || product.stock_qty === 0
  const closed = product.vendor_is_open === false
  const picked = size ? product.size_prices?.[size] : undefined
  const unit = picked?.price_kobo ?? product.price_kobo
  const compare = picked ? picked.compare_at_price_kobo : product.compare_at_price_kobo
  const stock = size ? (product.size_stock?.[size] ?? product.stock_qty) : product.stock_qty
  const reviews = product.review_count ?? 0
  const image = product.image_urls?.[0] ?? null
  const canAdd = !outOfStock && !closed && (sizes.length === 0 || size !== null)

  function add() {
    if (!product) return
    const added = addItem({
      product_id: product.id,
      vendor_id: product.vendor_id,
      vendorName: product.vendor_name,
      name: product.name,
      price_kobo: unit,
      quantity: 1,
      max: stock,
      image_url: image,
      size,
      color: null,
    })
    if (added) {
      toast.success(`${product.name}${size ? ` (${size})` : ''} added to cart`)
      close()
    } else toast.error(`All ${stock} available are already in your cart`)
  }

  function onAdd() {
    if (!product) return
    if (vendorId && vendorId !== product.vendor_id) setConfirm(true)
    else add()
  }

  function onHeart() {
    if (!product) return
    if (!isSignedIn) return openPrompt('save')
    toggleSaved(product.id)
  }

  return (
    <>
      <Dialog open onOpenChange={(o) => !o && close()}>
        <DialogContent
          className={[
            'max-h-[90dvh] max-w-[26rem] gap-0 overflow-y-auto rounded-3xl p-5',
            'max-md:bottom-0 max-md:left-0 max-md:top-auto max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0',
            'max-md:rounded-b-none max-md:pb-[calc(1.25rem+env(safe-area-inset-bottom))]',
            'max-md:data-[state=closed]:slide-out-to-bottom max-md:data-[state=open]:slide-in-from-bottom',
            'max-md:data-[state=closed]:zoom-out-100 max-md:data-[state=open]:zoom-in-100',
          ].join(' ')}
        >
          <DialogTitle className="mb-3 text-base">Quick view</DialogTitle>
          <DialogDescription className="sr-only">Details and options for {product.name}</DialogDescription>

          <div className="relative aspect-square overflow-hidden rounded-2xl bg-secondary">
            {image && <Image src={image} alt={product.name} fill sizes="(max-width: 768px) 90vw, 26rem" className="object-cover" />}
            <button
              type="button"
              onClick={onHeart}
              aria-pressed={isSignedIn && saved}
              aria-label={`${isSignedIn && saved ? 'Remove from wishlist' : 'Save to wishlist'} · ${product.name}`}
              className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full bg-white/95 text-[#14203b] shadow hover:text-[#0e4cda]"
            >
              <Heart className={`h-[18px] w-[18px] ${isSignedIn && saved ? 'fill-current text-[#0e4cda]' : ''}`} />
            </button>
          </div>

          <Link href={ROUTES.vendor(product.vendor_slug)} onClick={close} className="mt-4 block truncate text-[0.8125rem] text-muted-foreground hover:text-info">
            {product.vendor_name}
          </Link>
          <h3 className="mt-1 text-xl font-bold leading-snug tracking-tight">{product.name}</h3>
          <div className="mt-1.5 flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
            {reviews > 0 ? (
              <span className="flex items-center gap-1.5 text-foreground">
                <Star className="h-3.5 w-3.5 fill-[#ffb52e] text-[#ffb52e]" /> {(product.rating ?? 0).toFixed(1)} ({reviews})
              </span>
            ) : (
              <span>No reviews yet</span>
            )}
            {!outOfStock && stock > 0 && stock <= 5 && (
              <span className="rounded-md bg-warning-muted px-2 py-0.5 font-bold text-warning">{stock} left</span>
            )}
          </div>

          {needsPage ? (
            <p className="mt-4 text-sm text-muted-foreground">Choose your size and colour on the product page.</p>
          ) : (
            sizes.length > 0 && (
              <div className="mt-4 border-t border-border pt-4">
                <b className="text-sm">Choose a {product.size_prices && Object.keys(product.size_prices).length ? 'unit' : 'size'}</b>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {sizes.map((s) => {
                    const left = product.size_stock?.[s]
                    const sold = left !== undefined && left <= 0
                    return (
                      <button
                        key={s}
                        type="button"
                        disabled={sold}
                        aria-pressed={size === s}
                        onClick={() => setSize(s)}
                        className={`min-h-11 rounded-xl border px-4 text-[0.9375rem] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40 disabled:line-through ${
                          size === s ? 'border-info bg-accent text-info' : 'border-border hover:border-info hover:text-info'
                        }`}
                      >
                        {s}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          )}

          <Link href={href} onClick={close} className="mt-4 inline-flex min-h-11 items-center font-bold text-info hover:underline hover:underline-offset-4">
            View product details
          </Link>

          <div className="mt-2 flex items-center justify-between gap-3 border-t border-border pt-4">
            <div className="flex flex-wrap items-baseline gap-x-1.5">
              {hasPriceRange(product) && size === null && <small className="text-muted-foreground">From</small>}
              <b className="text-xl tracking-tight">{naira(unit)}</b>
              {compare && compare > unit && <s className="text-sm text-muted-foreground">{naira(compare)}</s>}
            </div>
            {needsPage ? (
              <button
                type="button"
                onClick={() => {
                  close()
                  router.push(href)
                }}
                className="inline-flex h-11 items-center rounded-xl bg-primary px-5 font-bold text-primary-foreground hover:opacity-90"
              >
                Choose options
              </button>
            ) : (
              <button
                type="button"
                disabled={!canAdd}
                onClick={onAdd}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 font-bold text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ShoppingCart className="h-[18px] w-[18px]" />
                {outOfStock ? 'Out of stock' : closed ? 'Store closed' : 'Add to cart'}
              </button>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Replace cart?"
        description="Your cart has items from a different vendor. Adding this item will clear your current cart. Continue?"
        confirmLabel="Clear & add"
        onConfirm={() => {
          clearCart()
          add()
        }}
      />
    </>
  )
}
