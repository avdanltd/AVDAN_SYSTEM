'use client'

import { ReviewList } from '@/modules/reviews/components/review-list'
import { formatVendorLocation } from '@avdan/types'
import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ShoppingCart, Minus, Plus } from 'lucide-react'
import { toast } from 'sonner'

import { Badge, Button, StarRating, ConfirmDialog, OptionChoice, hasPriceRange, missingChoice, unitsLeft, Skeleton } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { useProduct } from '../hooks/use-product'
import { useCartStore } from '@/modules/cart/store/cart.store'
import { ProductGrid } from './product-grid'

function formatPrice(kobo: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(kobo / 100)
}

interface ProductDetailPageProps {
  productId: string
}

export function ProductDetailPage({ productId }: ProductDetailPageProps) {
  const { data: product, isLoading, error } = useProduct(productId)
  const { addItem, clearCart, vendorId } = useCartStore()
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
  // What can still be added: the stock of the chosen size and colour (or the product's), less
  // what's in the cart.
  const available = (product ? unitsLeft(product, size, color) : undefined) ?? product?.stock_qty ?? 0
  const optionPrice = size ? product?.size_prices?.[size] : undefined
  const unitPrice = optionPrice?.price_kobo ?? product?.price_kobo ?? 0
  const unitCompareAt = optionPrice ? optionPrice.compare_at_price_kobo : product?.compare_at_price_kobo
  const inCart = useCartStore(
    (s) =>
      s.items.find((i) => i.product_id === product?.id && (i.size ?? null) === size && (i.color ?? null) === color)
        ?.quantity ?? 0,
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
      <div className="space-y-6">
        <div className="grid gap-8 lg:grid-cols-2">
          <Skeleton className="aspect-square w-full rounded-xl" />
          <div className="space-y-4">
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-9 w-3/4" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
      </div>
    )
  }

  if (error || !product) {
    return (
      <div className="py-20 text-center">
        <p className="text-muted-foreground">Product not found.</p>
        <Button asChild className="mt-4">
          <Link href={ROUTES.products}>Browse products</Link>
        </Button>
      </div>
    )
  }

  const images = product.image_urls?.length > 0 ? product.image_urls : []
  const currentImage = images[activeImage] ?? null
  const inStock = product.available && product.stock_qty > 0
  const storeClosed = product.vendor_is_open === false

  return (
    <>
      <div className="space-y-10">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Link href={ROUTES.home} className="hover:text-foreground">Home</Link>
          <span>/</span>
          {product.category_name && (
            <>
              <Link
                href={product.category_id ? `${ROUTES.categories}` : ROUTES.products}
                className="hover:text-foreground"
              >
                {product.category_name}
              </Link>
              <span>/</span>
            </>
          )}
          <span className="line-clamp-1 text-foreground font-medium">{product.name}</span>
        </nav>

        {/* Main product layout */}
        <div className="grid gap-8 lg:grid-cols-2">
          {/* Image column */}
          <div className="space-y-3">
            <div className="relative aspect-square overflow-hidden rounded-xl bg-secondary">
              {currentImage ? (
                <Image
                  src={currentImage}
                  alt={product.name}
                  fill
                  className="object-cover"
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  priority
                />
              ) : (
                <div className="flex h-full items-center justify-center text-muted-foreground/30">
                  <ShoppingCart className="h-20 w-20" />
                </div>
              )}
            </div>
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {images.map((url, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImage(i)}
                    className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition-colors ${
                      i === activeImage ? 'border-primary' : 'border-border hover:border-primary/50'
                    }`}
                  >
                    <Image src={url} alt={`${product.name} ${i + 1}`} fill className="object-cover" sizes="64px" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details column */}
          <div className="flex flex-col gap-4">
            {product.category_name && (
              <Badge variant="secondary" className="w-fit">
                {product.category_name}
              </Badge>
            )}

            <h1 className="text-3xl font-bold tracking-tight text-foreground">{product.name}</h1>

            {(product.review_count ?? 0) > 0 && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <StarRating value={product.rating ?? 0} size={16} />
                <span className="font-medium text-foreground">{(product.rating ?? 0).toFixed(1)}</span>
                <span>({product.review_count} review{product.review_count === 1 ? '' : 's'})</span>
              </div>
            )}

            <Link
              href={ROUTES.vendor(product.vendor_slug)}
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-primary"
            >
              <span className="font-medium">{product.vendor_name}</span>
            </Link>
            {formatVendorLocation(product.vendor_city, product.vendor_state) && (
              <p className="-mt-1 text-xs text-muted-foreground">
                {formatVendorLocation(product.vendor_city, product.vendor_state)}
              </p>
            )}

            <div className="flex items-center gap-3">
              <span className="text-3xl font-bold text-foreground">
                {hasPriceRange(product) && !size ? 'From ' : ''}
                {formatPrice(unitPrice)}
              </span>
              {unitCompareAt ? (
                <span className="text-lg text-muted-foreground line-through">
                  {formatPrice(unitCompareAt)}
                </span>
              ) : null}
              <Badge variant={inStock ? 'secondary' : 'destructive'} className={inStock ? 'bg-success-muted text-success' : ''}>
                {inStock ? `In stock (${product.stock_qty})` : 'Out of stock'}
              </Badge>
            </div>

            {product.special_delivery_fee_kobo ? (
              <p className="text-sm text-muted-foreground">
                Bulky item: {formatPrice(product.special_delivery_fee_kobo)} extra delivery per unit, added to your
                delivery fee at checkout.
              </p>
            ) : null}

            {product.description && (
              <p className="text-sm leading-relaxed text-muted-foreground">{product.description}</p>
            )}

            {(sizes.length > 0 || colors.length > 0) && (
              <OptionChoice
                product={product}
                size={size}
                color={color}
                onSize={setPickedSize}
                onColor={setPickedColor}
                highlight={sizeMissing}
              />
            )}

            {/* Quantity stepper */}
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-foreground">Quantity</span>
              <div className="flex items-center gap-1 rounded-lg border border-border">
                <button
                  onClick={() => setQuantity(Math.max(1, wanted - 1))}
                  disabled={wanted <= 1}
                  className="flex h-9 w-9 items-center justify-center rounded-l-lg text-muted-foreground transition-colors hover:bg-secondary disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="min-w-8 text-center text-sm font-medium">{wanted}</span>
                <button
                  onClick={() => setQuantity(wanted + 1)}
                  disabled={wanted >= room}
                  className="flex h-9 w-9 items-center justify-center rounded-r-lg text-muted-foreground transition-colors hover:bg-secondary disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Add to cart */}
            <div className="flex gap-3">
              <Button
                size="lg"
                disabled={!inStock || storeClosed}
                onClick={handleAddToCart}
                className="flex-1 gap-2"
              >
                <ShoppingCart className="h-4 w-4" />
                {storeClosed ? 'Store closed' : inStock ? 'Add to Cart' : 'Out of Stock'}
              </Button>
              <Button variant="outline" size="lg" asChild>
                <Link href={ROUTES.vendor(product.vendor_slug)}>
                  Visit Store
                </Link>
              </Button>
            </div>
          </div>
        </div>

        <ReviewList target="product" id={product.id} title="Customer reviews" />

        {/* Related products */}
        {product.related_products && product.related_products.length > 0 && (
          <section className="space-y-5">
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              More from {product.vendor_name}
            </h2>
            <ProductGrid products={product.related_products} loading={false} skeletonCount={4} />
          </section>
        )}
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
