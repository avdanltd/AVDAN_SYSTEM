'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Heart, Minus, Plus, ShoppingCart, Store, Truck } from 'lucide-react'
import { toast } from 'sonner'
import { formatVendorLocation } from '@avdan/types'

import { Button, ConfirmDialog, EmptyState, OptionChoice, Skeleton, StarRating, hasPriceRange, missingChoice, unitsLeft } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { Crumbs } from '@/components/common/page-head'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useSignInPrompt } from '@/modules/auth/store/sign-in-prompt.store'
import { useCartStore } from '@/modules/cart/store/cart.store'
import { ReviewList } from '@/modules/reviews/components/review-list'
import { useWishlistStore } from '@/modules/wishlist/store/wishlist.store'
import { useProduct } from '../hooks/use-product'
import { ProductGrid } from './product-grid'

function formatPrice(kobo: number): string {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(kobo / 100)
}

export function ProductDetailPage({ productId }: { productId: string }) {
  const { data: product, isLoading, error } = useProduct(productId)
  const { addItem, clearCart, vendorId } = useCartStore()
  const isSignedIn = useAuthStore((s) => s.isAuthenticated)
  const openPrompt = useSignInPrompt((s) => s.open)
  const saved = useWishlistStore((s) => s.ids.includes(productId))
  const toggleSaved = useWishlistStore((s) => s.toggle)
  const [quantity, setQuantity] = useState(1)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [activeImage, setActiveImage] = useState(0)
  const [pickedSize, setPickedSize] = useState<string | null>(null)
  const [sizeMissing, setSizeMissing] = useState(false)
  const [pickedColor, setPickedColor] = useState<string | null>(null)

  const sizes = product?.sizes ?? []
  const colors = product?.colors ?? []
  const size = pickedSize && sizes.includes(pickedSize) ? pickedSize : null
  const color = pickedColor && colors.includes(pickedColor) ? pickedColor : null
  // What can still be added: the stock of the chosen size and colour (or the product's), less what's in the cart.
  const available = (product ? unitsLeft(product, size, color) : undefined) ?? product?.stock_qty ?? 0
  const optionPrice = size ? product?.size_prices?.[size] : undefined
  // With no unit chosen yet, show the lowest unit price ("From ...").
  const lowest = Object.values(product?.size_prices ?? {}).map((o) => o.price_kobo)
  const unitPrice = optionPrice?.price_kobo ?? (lowest.length > 1 ? Math.min(...lowest) : product?.price_kobo) ?? 0
  const unitCompareAt = optionPrice ? optionPrice.compare_at_price_kobo : product?.compare_at_price_kobo
  const inCart = useCartStore(
    (s) => s.items.find((i) => i.product_id === product?.id && (i.size ?? null) === size && (i.color ?? null) === color)?.quantity ?? 0,
  )
  const room = Math.max(available - inCart, 0)
  const wanted = Math.min(quantity, Math.max(room, 1))

  function doAddToCart() {
    if (!product) return
    const added = addItem({
      product_id: product.id,
      vendor_id: product.vendor_id,
      vendorName: product.vendor_name,
      name: product.name,
      price_kobo: unitPrice,
      quantity: wanted,
      max: available,
      image_url: product.image_urls?.[0] ?? null,
      size,
      color,
    })
    const chosen = [size, color].filter(Boolean).join(', ')
    if (added) toast.success(`${product.name}${chosen ? ` (${chosen})` : ''} added to cart`)
    else toast.error(`All ${available} available are already in your cart`)
  }

  function handleAddToCart() {
    if (!product) return
    const missing = missingChoice(product, size, color)
    if (missing) {
      setSizeMissing(true)
      toast.error(missing)
      return
    }
    if (vendorId && vendorId !== product.vendor_id) {
      setConfirmOpen(true)
      return
    }
    doAddToCart()
  }

  if (isLoading) {
    return (
      <div className="grid gap-10 lg:grid-cols-2">
        <Skeleton className="aspect-square w-full rounded-[20px]" />
        <div className="space-y-4">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-12 w-3/4" />
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-14 w-full" />
        </div>
      </div>
    )
  }

  if (error || !product) {
    return (
      <EmptyState
        title="Product not found"
        description="It may have been removed, or the link is wrong."
        action={{ label: 'Browse products', onClick: () => (window.location.href = ROUTES.products) }}
      />
    )
  }

  const images = product.image_urls ?? []
  const outOfStock = !(product.available && product.stock_qty > 0)
  const storeClosed = product.vendor_is_open === false
  const needsChoice = Boolean(missingChoice(product, size, color))
  const soldCombo = !outOfStock && !needsChoice && available === 0
  const blocked = outOfStock || storeClosed || soldCombo
  const discount = unitCompareAt && unitCompareAt > unitPrice ? Math.round((1 - unitPrice / unitCompareAt) * 100) : 0
  const place = formatVendorLocation(product.vendor_city, product.vendor_state)
  const reviews = product.review_count ?? 0
  const scarce = !blocked && !needsChoice && available > 0 && available <= 3 ? available : 0
  const priceTag = (
    <div className="flex flex-wrap items-baseline gap-3">
      <b className="text-[1.9rem] font-bold tracking-[-0.03em]">
        {hasPriceRange(product) && !size ? 'From ' : ''}
        {formatPrice(unitPrice)}
      </b>
      {unitCompareAt && unitCompareAt > unitPrice ? <s className="text-base text-muted-foreground">{formatPrice(unitCompareAt)}</s> : null}
    </div>
  )

  const crumbs = [
    { label: 'Home', href: ROUTES.home },
    { label: 'Products', href: ROUTES.products },
    ...(product.category_name ? [{ label: product.category_name, href: product.category_id ? `${ROUTES.products}?category_id=${product.category_id}` : ROUTES.products }] : []),
    { label: product.name },
  ]

  return (
    <>
      <div className="avpd">
        <Crumbs items={crumbs} />

        <div className="grid gap-[5%] max-lg:gap-6 lg:grid-cols-2">
          <div className="gallery">
            <div className="hero">
              {images[activeImage] ? (
                <Image src={images[activeImage]} alt={product.name} fill sizes="(max-width: 1024px) 100vw, 50vw" priority />
              ) : (
                <span className="grid h-full place-items-center text-muted-foreground/40">
                  <ShoppingCart size={64} />
                </span>
              )}
              {discount > 0 && <b className="discount">−{discount}%</b>}
              <button
                type="button"
                className="heart"
                aria-pressed={isSignedIn && saved}
                aria-label={isSignedIn && saved ? 'Remove from wishlist' : 'Save to wishlist'}
                onClick={() => (isSignedIn ? toggleSaved(productId) : openPrompt('save'))}
              >
                <Heart size={20} />
              </button>
            </div>
            {images.length > 1 && (
              <div className="thumbs">
                {images.map((url, i) => (
                  <button key={url + i} type="button" className="thumb" aria-pressed={i === activeImage} aria-label={`View photo ${i + 1}`} onClick={() => setActiveImage(i)}>
                    <span>
                      <Image src={url} alt="" fill sizes="76px" />
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex max-w-[640px] flex-col gap-5">
            <div>
              <Link href={ROUTES.vendor(product.vendor_slug)} className="inline-flex min-h-8 items-center gap-2 font-bold text-info hover:underline hover:underline-offset-4">
                <Store className="h-[18px] w-[18px]" aria-hidden />
                {product.vendor_name}
              </Link>
              <h1 className="mt-1 text-[clamp(1.8rem,3vw,2.5rem)] font-bold leading-[1.1] tracking-[-0.04em]">{product.name}</h1>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.95rem] text-muted-foreground">
              {reviews > 0 ? (
                <span className="inline-flex items-center gap-2">
                  <StarRating value={product.rating ?? 0} size={16} />
                  <span className="font-bold text-foreground">{(product.rating ?? 0).toFixed(1)}</span>
                  <span>({reviews})</span>
                </span>
              ) : (
                <span>No reviews yet</span>
              )}
              {place && (
                <>
                  <span aria-hidden>·</span>
                  <span className="text-foreground">{place}</span>
                </>
              )}
            </div>

            <div className="border-b border-border pb-5">{priceTag}</div>

            {(sizes.length > 0 || colors.length > 0) && (
              <OptionChoice product={product} size={size} color={color} onSize={setPickedSize} onColor={setPickedColor} highlight={sizeMissing} />
            )}

            {storeClosed ? (
              <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
                This store is closed. Please check back when it reopens.
              </p>
            ) : outOfStock ? (
              <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
                This item is sold out.
              </p>
            ) : soldCombo ? (
              <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
                This size and colour are sold out. Choose another combination.
              </p>
            ) : null}

            <div className="flex items-center justify-between gap-3">
              <b>Quantity</b>
              <div className="flex items-center gap-3">
                {scarce > 0 && <span className="rounded-md bg-[#fff1d6] px-2 py-0.5 text-[0.82rem] font-bold text-[#8a5a00]">{scarce} left</span>}
                <div className="inline-flex overflow-hidden rounded-xl border border-border">
                  <button
                    type="button"
                    aria-label="Fewer"
                    onClick={() => setQuantity(Math.max(1, wanted - 1))}
                    disabled={wanted <= 1}
                    className="grid h-11 w-11 place-items-center hover:bg-secondary disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <b className="grid min-w-[2.2rem] place-items-center" aria-live="polite">
                    {wanted}
                  </b>
                  <button
                    type="button"
                    aria-label="More"
                    onClick={() => setQuantity(wanted + 1)}
                    disabled={wanted >= room}
                    className="grid h-11 w-11 place-items-center hover:bg-secondary disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            <Button size="lg" disabled={blocked} onClick={handleAddToCart} className="h-[54px] w-full gap-2 rounded-xl text-[1.03rem] font-bold">
              <ShoppingCart className="h-5 w-5" aria-hidden />
              {storeClosed ? 'Store closed' : outOfStock || soldCombo ? 'Sold out' : needsChoice ? 'Choose an option' : 'Add to cart'}
            </Button>

            <div className="grid grid-cols-[auto_1fr] gap-3.5 rounded-2xl bg-secondary p-4">
              <Truck className="h-6 w-6 text-info" aria-hidden />
              <div>
                <b>Delivery</b>
                <p className="mt-0.5 text-[0.92rem] text-muted-foreground">
                  {product.special_delivery_fee_kobo
                    ? `Bulky item: ${formatPrice(product.special_delivery_fee_kobo)} extra delivery per unit, added to your delivery fee at checkout. `
                    : ''}
                  Enter your address at checkout for a quote from this store.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          <section className="rounded-[20px] border border-border p-6 max-sm:p-5">
            <h2 className="text-[1.3rem] font-bold tracking-[-0.02em]">Product details</h2>
            <p className="mt-3 leading-relaxed text-muted-foreground">{product.description || `${product.name} from ${product.vendor_name}.`}</p>
            <Link href={ROUTES.vendor(product.vendor_slug)} className="mt-4 inline-flex min-h-11 items-center font-bold text-info hover:underline hover:underline-offset-4">
              Visit store
            </Link>
          </section>
          <section className="rounded-[20px] border border-border p-6 max-sm:p-5">
            <ReviewList target="product" id={product.id} title="Customer reviews" />
          </section>
        </div>

        {product.related_products && product.related_products.length > 0 && (
          <section className="mt-10">
            <div className="mb-4 flex items-baseline justify-between gap-3">
              <h2 className="text-[1.5rem] font-bold tracking-[-0.03em]">More from {product.vendor_name}</h2>
              <Link href={ROUTES.vendor(product.vendor_slug)} className="font-bold text-info hover:underline hover:underline-offset-4">
                Visit store
              </Link>
            </div>
            <ProductGrid products={product.related_products} loading={false} skeletonCount={5} />
          </section>
        )}

        {product.similar_products && product.similar_products.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-4 text-[1.5rem] font-bold tracking-[-0.03em]">You may also like</h2>
            <ProductGrid products={product.similar_products} loading={false} skeletonCount={5} />
          </section>
        )}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Replace cart?"
        description="Your cart has items from a different store. Adding this item will clear your current cart. Continue?"
        confirmLabel="Clear & add"
        onConfirm={() => {
          clearCart()
          doAddToCart()
        }}
      />
    </>
  )
}
