'use client'

import { formatVendorLocation } from '@avdan/types'
import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ShoppingCart, Star } from 'lucide-react'
import { toast } from 'sonner'

import { Badge, Button, Card, CardContent, ConfirmDialog, hasPriceRange } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { useCartStore } from '@/modules/cart/store/cart.store'
import type { ProductListing } from '../types'

function formatPrice(kobo: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(kobo / 100)
}

interface ProductCardProps {
  product: ProductListing
  badgeLabel?: string
}

export function ProductCard({ product, badgeLabel }: ProductCardProps) {
  const router = useRouter()
  const { addItem, clearCart, vendorId } = useCartStore()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const imageUrl = product.image_urls?.[0] ?? null
  const productHref = ROUTES.product(product.id)

  function doAddToCart() {
    const added = addItem({
      product_id: product.id,
      vendor_id: product.vendor_id,
      vendorName: product.vendor_name,
      name: product.name,
      price_kobo: product.price_kobo,
      quantity: 1,
      max: product.stock_qty,
      image_url: imageUrl,
    })
    if (added) toast.success(`${product.name} added to cart`)
    else toast.error(`All ${product.stock_qty} available are already in your cart`)
  }

  function handleAddToCart(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    if (!product.available || product.stock_qty === 0 || product.vendor_is_open === false) return
    // Footwear needs a size, which is picked on the product page.
    if (product.sizes?.length || product.colors?.length) {
      router.push(productHref)
      return
    }
    if (vendorId && vendorId !== product.vendor_id) {
      setConfirmOpen(true)
      return
    }
    doAddToCart()
  }

  return (
    <>
      <div
        role="link"
        tabIndex={0}
        onClick={() => router.push(productHref)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            router.push(productHref)
          }
        }}
        className="group block h-full cursor-pointer"
      >
        <Card className="h-full overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card">
          {/* Image */}
          <div className="relative aspect-[4/3] overflow-hidden bg-secondary">
            {imageUrl ? (
              <Image
                src={imageUrl}
                alt={product.name}
                fill
                className="object-cover transition-transform duration-300 group-hover:scale-105"
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground/30">
                <ShoppingCart className="h-12 w-12" />
              </div>
            )}
            {/* Ribbon badge — "Popular" on the Popular Right Now rail, otherwise category */}
            {badgeLabel ? (
              <Badge
                variant="accent"
                className="absolute left-2 top-2 gap-1 text-[10px] shadow-sm"
              >
                <Star className="h-3 w-3 fill-current" />
                {badgeLabel}
              </Badge>
            ) : (
              product.category_name && (
                <Badge
                  variant="secondary"
                  className="absolute left-2 top-2 text-[10px] shadow-sm"
                >
                  {product.category_name}
                </Badge>
              )
            )}
            {/* Out of stock overlay */}
            {(!product.available || product.stock_qty === 0) && (
              <div className="absolute inset-0 flex items-center justify-center bg-background/70">
                <Badge variant="destructive">Out of stock</Badge>
              </div>
            )}
            {product.vendor_is_open === false && product.available && product.stock_qty > 0 && (
              <div className="absolute inset-0 flex items-center justify-center bg-background/70">
                <Badge variant="secondary">Store closed</Badge>
              </div>
            )}
          </div>

          <CardContent className="flex flex-1 flex-col gap-2 p-3">
            {/* Vendor */}
            <Link
              href={ROUTES.vendor(product.vendor_slug)}
              onClick={(e) => e.stopPropagation()}
              className="line-clamp-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-primary"
            >
              {product.vendor_name}
            </Link>
            {/* Optional lines keep their height when empty so all cards in a row match. */}
            <p className="line-clamp-1 min-h-4 text-[11px] text-muted-foreground">
              {formatVendorLocation(product.vendor_city, product.vendor_state)}
            </p>

            <p className="flex min-h-4 items-center gap-1 text-[11px] text-muted-foreground">
              {(product.review_count ?? 0) > 0 && (
                <>
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  <span className="font-medium text-foreground">{(product.rating ?? 0).toFixed(1)}</span>
                  <span>({product.review_count})</span>
                </>
              )}
            </p>

            {/* Name — reserves 2 lines of height always, so a short title doesn't shrink the
                card and break grid uniformity with its longer-titled neighbours. */}
            <p className="line-clamp-2 min-h-10 text-sm font-semibold leading-snug text-foreground">
              {product.name}
            </p>

            {/* Price + Add to Cart */}
            {/* Stacked on phones: price, struck-through price and discount badge need the full
                card width, so the button sits underneath instead of being squeezed off the edge. */}
            <div className="mt-auto flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className="text-lg font-bold text-primary">
                  {hasPriceRange(product) ? 'From ' : ''}
                  {formatPrice(product.price_kobo)}
                </span>
                {product.compare_at_price_kobo ? (
                  <span className="text-sm text-muted-foreground line-through">
                    {formatPrice(product.compare_at_price_kobo)}
                  </span>
                ) : null}
                {product.compare_at_price_kobo ? (
                  <span className="rounded bg-success/15 px-1 text-xs font-semibold text-success">
                    -{Math.round((1 - product.price_kobo / product.compare_at_price_kobo) * 100)}%
                  </span>
                ) : null}
              </div>
              <Button
                size="sm"
                variant={product.available && product.stock_qty > 0 ? 'default' : 'secondary'}
                disabled={!product.available || product.stock_qty === 0 || product.vendor_is_open === false}
                onClick={handleAddToCart}
                className="h-8 w-full shrink-0 gap-1 text-xs sm:w-auto"
                aria-label={product.sizes?.length || product.colors?.length ? `Choose options for ${product.name}` : `Add ${product.name} to cart`}
              >
                <ShoppingCart className="h-3.5 w-3.5" />
                {product.sizes?.length || product.colors?.length ? 'Choose options' : 'Quick Add'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Replace cart?"
        description="Your cart has items from a different vendor. Adding this item will clear your current cart. Continue?"
        confirmLabel="Clear & add"
        onConfirm={() => {
          clearCart()
          doAddToCart()
        }}
      />
    </>
  )
}
