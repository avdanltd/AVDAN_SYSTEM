'use client'

import { HeroCarousel } from './hero-carousel'
import { CategoryRow } from './category-row'
import { PromoPair, SellerPromo, StripBanner } from './promo-banners'
import { ProductSections, TopVendors, TrustAndHowItWorks } from './home-sections'
import { useHomeContent } from '../hooks/use-home-content'

const SELL_URL = process.env.NEXT_PUBLIC_VENDOR_URL ?? 'https://vendor.avdanstore.com/register'

/** Customer home page (Handoff 03, section 02). Campaign content comes from the admin-managed feed. */
export function HomePage() {
  const content = useHomeContent()
  return (
    <div className="avhome">
      <HeroCarousel slides={content.slides} />
      <CategoryRow />
      {content.strip && <StripBanner banner={content.strip} />}
      <ProductSections />
      <PromoPair banners={content.pair} />
      <TopVendors />
      {content.seller && <SellerPromo banner={content.seller} href={SELL_URL} />}
      <TrustAndHowItWorks />
    </div>
  )
}
