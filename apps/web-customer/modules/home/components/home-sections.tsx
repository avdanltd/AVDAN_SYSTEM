'use client'

import Link from 'next/link'
import { Truck, ShieldCheck, Search, Zap } from 'lucide-react'

import { ROUTES } from '@/config/routes'
import { useProducts } from '@/modules/products/hooks/use-products'
import { ProductCard } from '@/modules/products/components/product-card'
import { ProductCardSkeleton } from '@/modules/products/components/product-card-skeleton'
import { useVendors } from '@/modules/vendors/hooks/use-vendors'
import { VendorCard } from '@/modules/vendors/components/vendor-card'
import { VendorCardSkeleton } from '@/modules/vendors/components/vendor-card-skeleton'
import type { ProductListing } from '@/modules/products/types'

function Heading({ title, href, icon }: { title: string; href: string; icon?: React.ReactNode }) {
  return (
    <div className="heading">
      <h2>
        {icon}
        {title}
      </h2>
      <Link href={href} className="textlink">
        View all
      </Link>
    </div>
  )
}

function ProductRow({
  id,
  title,
  href,
  icon,
  products,
  loading,
  large,
}: {
  id: string
  title: string
  href: string
  icon?: React.ReactNode
  products: ProductListing[] | undefined
  loading: boolean
  large?: boolean
}) {
  // A section with nothing to show is left out, rather than shown empty.
  if (!loading && (!products || products.length === 0)) return null
  return (
    <section id={id} className="section">
      <Heading title={title} href={href} icon={icon} />
      <div className={`items${large ? ' deals' : ''}`}>
        {loading
          ? Array.from({ length: large ? 2 : 5 }).map((_, i) => <ProductCardSkeleton key={i} />)
          : products!.map((p) => <ProductCard key={p.id} product={p} large={large} />)}
      </div>
    </section>
  )
}

const hasDiscount = (p: ProductListing) =>
  typeof p.compare_at_price_kobo === 'number' && p.compare_at_price_kobo > p.price_kobo

export function ProductSections() {
  const popular = useProducts({ sort: 'popular', limit: 30 })
  const fresh = useProducts({ sort: 'newest', limit: 5 })
  // Today's deals: products the platform has discounted. The section hides itself when there are none.
  const deals = popular.data?.items.filter(hasDiscount).slice(0, 2)
  const best = popular.data?.items.slice(0, 5)

  return (
    <>
      <ProductRow
        id="deals"
        title="Today’s deals"
        href={ROUTES.products}
        icon={<Zap size={25} style={{ color: '#ffac1c' }} />}
        products={deals}
        loading={popular.isLoading}
        large
      />
      <ProductRow id="best" title="Best sellers" href={`${ROUTES.products}?sort=popular`} products={best} loading={popular.isLoading} />
      <ProductRow id="new" title="New arrivals" href={`${ROUTES.products}?sort=newest`} products={fresh.data?.items} loading={fresh.isLoading} />
    </>
  )
}

export function TopVendors() {
  const { data, isLoading } = useVendors({ limit: '4', status: 'active' })
  const vendors = (data?.items ?? []).slice(0, 4)
  if (!isLoading && vendors.length === 0) return null
  return (
    <section id="stores" className="section">
      <Heading title="Top vendors" href={ROUTES.vendors} />
      <div className="stores">
        {isLoading ? Array.from({ length: 4 }).map((_, i) => <VendorCardSkeleton key={i} />) : vendors.map((v) => <VendorCard key={v.id} vendor={v} />)}
      </div>
    </section>
  )
}

const STEPS = [
  { Icon: Search, title: 'Discover', copy: 'Find products from local stores or search for a vendor.' },
  { Icon: ShieldCheck, title: 'Order', copy: 'Check delivery fees and pay securely with Paystack.' },
  { Icon: Truck, title: 'Receive', copy: 'Track each delivery. Share your code only when you receive your order.' },
]

export function TrustAndHowItWorks() {
  const { data } = useVendors({ limit: '6', status: 'active' })
  const vendors = (data?.items ?? []).slice(0, 6)
  return (
    <>
      {vendors.length > 0 && (
        <section className="section trusted">
          <h2>Stores on AVDAN</h2>
          <div>
            {vendors.map((v) => (
              <Link key={v.id} href={ROUTES.vendor(v.slug)}>
                <button type="button">{v.name}</button>
              </Link>
            ))}
          </div>
        </section>
      )}
      <div className="confidence">
        <ShieldCheck size={30} style={{ color: 'var(--blue)' }} />
        <div>
          <h3>Follow every delivery.</h3>
          <p>Pay securely and track your order from the store to your door.</p>
        </div>
        <Link href={ROUTES.vendors} className="textlink">
          Explore vendors
        </Link>
      </div>
      <section id="how" className="section works">
        <h2>How AVDAN works</h2>
        <div className="steps">
          {STEPS.map(({ Icon, title, copy }) => (
            <div key={title}>
              <span>
                <Icon size={25} style={{ color: 'var(--blue)' }} />
              </span>
              <div>
                <h3>{title}</h3>
                <p>{copy}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
