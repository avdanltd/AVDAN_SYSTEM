'use client'

import Link from 'next/link'
import { ShoppingBag, Check } from 'lucide-react'

import { bannerSrc } from '../lib/default-content'
import { useBannerHref } from '../hooks/use-banner-href'
import type { PromoBanner, SellerBanner, StripBanner } from '../types'

export function StripBanner({ banner }: { banner: StripBanner }) {
  return (
    <aside className="strip">
      <span className="tileicon">
        <ShoppingBag size={28} />
        <b>
          <Check size={14} strokeWidth={3} />
        </b>
      </span>
      <div>
        <h3>{banner.title}</h3>
        <p>{banner.copy}</p>
      </div>
      {banner.action && banner.href && (
        <a href={banner.href} className="btn secondary">
          {banner.action}
        </a>
      )}
    </aside>
  )
}

export function PromoPair({ banners }: { banners: PromoBanner[] }) {
  const hrefFor = useBannerHref()
  if (banners.length === 0) return null
  return (
    <div className="pair section">
      {banners.slice(0, 2).map((b) => (
        <section key={b.id} className="promocard" style={{ ['--base' as string]: b.colour }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={bannerSrc(b.art)} alt="" />
          <div>
            <span className="kicker">{b.label}</span>
            <h2>{b.title}</h2>
            {b.button && (
              <Link href={hrefFor(b)} className="btn">
                {b.button}
              </Link>
            )}
          </div>
        </section>
      ))}
    </div>
  )
}

export function SellerPromo({ banner, href }: { banner: SellerBanner; href: string }) {
  return (
    <section className="seller section">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={bannerSrc('sell')} alt="" />
      <div>
        <span className="kicker">{banner.label}</span>
        <h2>{banner.title}</h2>
        <p>{banner.copy}</p>
        <a href={href} className="btn gold">
          {banner.action}
        </a>
      </div>
    </section>
  )
}
