'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, Heart, ShoppingCart, Star } from 'lucide-react'
import { toast } from 'sonner'

import { ConfirmDialog, hasPriceRange } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useSignInPrompt } from '@/modules/auth/store/sign-in-prompt.store'
import { useCartStore } from '@/modules/cart/store/cart.store'
import { useQuickView } from '../store/quick-view.store'
import { useWishlistStore } from '@/modules/wishlist/store/wishlist.store'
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
  /** Kept for callers that label a rail; the design shows only the discount badge. */
  badgeLabel?: string
  /** Wide horizontal card used for Today's deals. */
  large?: boolean
}

export function ProductCard({ product, large = false }: ProductCardProps) {
  const router = useRouter()
  const { addItem, clearCart, vendorId } = useCartStore()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const isSignedIn = useAuthStore((st) => st.isAuthenticated)
  const saved = useWishlistStore((st) => st.ids.includes(product.id))
  const toggleSaved = useWishlistStore((st) => st.toggle)
  const openPrompt = useSignInPrompt((st) => st.open)
  const openQuickView = useQuickView((st) => st.open)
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

  const outOfStock = !product.available || product.stock_qty === 0
  const storeClosed = product.vendor_is_open === false && !outOfStock
  const needsOptions = Boolean(product.sizes?.length || product.colors?.length)
  const discount = product.compare_at_price_kobo && product.compare_at_price_kobo > product.price_kobo
    ? Math.round((1 - product.price_kobo / product.compare_at_price_kobo) * 100)
    : 0
  const reviews = product.review_count ?? 0
  const scarce = !outOfStock && product.stock_qty > 0 && product.stock_qty <= 5 ? product.stock_qty : 0

  function handleHeart(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    if (!isSignedIn) {
      openPrompt('save')
      return
    }
    toggleSaved(product.id)
  }

  return (
    <>
      <article className={`avcard${large ? ' large' : ''}`}>
        <div className="media">
          <Link href={productHref} className="openpic" aria-label={product.name}>
            {imageUrl ? (
              <Image
                src={imageUrl}
                alt=""
                fill
                sizes="(max-width: 700px) 50vw, (max-width: 1190px) 25vw, 20vw"
              />
            ) : (
              <span className="noimg">
                <ShoppingCart size={36} />
              </span>
            )}
            {(outOfStock || storeClosed) && (
              <span className="shade">
                <span>{outOfStock ? 'Out of stock' : 'Store closed'}</span>
              </span>
            )}
          </Link>
          {discount > 0 && <b className="discount">−{discount}%</b>}
          <button
            type="button"
            className="heart"
            onClick={handleHeart}
            aria-pressed={isSignedIn && saved}
            aria-label={`${isSignedIn && saved ? 'Remove from wishlist' : 'Save to wishlist'} · ${product.name}`}
          >
            <Heart />
          </button>
          <button type="button" className="peek" aria-label={`Quick view · ${product.name}`} onClick={() => openQuickView(product)}>
            <Eye size={17} />
            <span>Quick view</span>
          </button>
        </div>
        <div className="info">
          <Link href={ROUTES.vendor(product.vendor_slug)} className="byline">
            {product.vendor_name}
          </Link>
          <Link href={productHref} className="title">
            {product.name}
          </Link>
          <div className="meta">
            {reviews > 0 ? (
              <span className="rating">
                <Star size={14} /> {(product.rating ?? 0).toFixed(1)}
                <span style={{ color: 'hsl(var(--muted-foreground))' }}>({reviews})</span>
              </span>
            ) : (
              <span>No reviews yet</span>
            )}
            {scarce > 0 && <span className="scarce">{scarce} left</span>}
          </div>
          <div className="baseline">
            <div className="price">
              {hasPriceRange(product) && <small>From</small>}
              <b>{formatPrice(product.price_kobo)}</b>
              {discount > 0 && <s>{formatPrice(product.compare_at_price_kobo as number)}</s>}
            </div>
            <button
              type="button"
              className="add"
              disabled={outOfStock || product.vendor_is_open === false}
              onClick={handleAddToCart}
              aria-label={needsOptions ? `Choose options for ${product.name}` : `Add ${product.name} to cart`}
            >
              <ShoppingCart size={19} />
              <span>{needsOptions ? 'Choose options' : 'Quick add'}</span>
            </button>
          </div>
        </div>
      </article>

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
