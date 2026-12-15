'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { Check, MapPin, Plus, Star } from 'lucide-react'
import { toast } from 'sonner'
import { formatVendorLocation } from '@avdan/types'

import { ROUTES } from '@/config/routes'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { STORE_TONES } from '@/modules/categories/lib/category-art'
import { useFollowingStore } from '@/modules/following/store/following.store'
import type { Vendor } from '../types'

function initials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

/** A stable tone per store, so a card keeps its colour between visits. */
function toneFor(id: string): string {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return STORE_TONES[h % STORE_TONES.length] ?? '#edf3ff'
}

export function VendorCard({ vendor }: { vendor: Vendor }) {
  const router = useRouter()
  const isSignedIn = useAuthStore((s) => s.isAuthenticated)
  const following = useFollowingStore((s) => s.ids.includes(vendor.id))
  const toggleFollow = useFollowingStore((s) => s.toggle)

  // A brand with several branches is one card ("Bokku Mart · 3 branches") that opens the business page.
  const isBrand = (vendor.branch_count ?? 1) > 1 && Boolean(vendor.business_slug)
  const title = isBrand ? (vendor.business_name ?? vendor.name) : vendor.name
  const places = isBrand ? (vendor.branch_places ?? []).join(' · ') : formatVendorLocation(vendor.city, vendor.state)
  const href = isBrand ? ROUTES.business(vendor.business_slug as string) : ROUTES.vendor(vendor.slug)
  const closed = !isBrand && (vendor.status !== 'active' || vendor.is_open === false)
  const hasRating = vendor.rating !== null && (vendor.review_count ?? 0) > 0

  function handleFollow() {
    if (!isSignedIn) {
      toast('Sign in to follow stores', { action: { label: 'Sign in', onClick: () => router.push(ROUTES.login) } })
      return
    }
    toggleFollow(vendor.id)
  }

  return (
    <article className="avstore" style={{ ['--tone' as string]: toneFor(vendor.id) }}>
      <Link href={href} className="storeopen">
        <span className="storepic">
          <b className="monogram">
            {vendor.logo_url ? (
              <Image src={vendor.logo_url} alt="" fill sizes="48px" />
            ) : (
              initials(title)
            )}
          </b>
        </span>
        <b className="stitle">{title}</b>
        <span className="place">
          <MapPin size={15} aria-hidden />
          <span className="line">
            {places || 'Nigeria'}
            {vendor.distance_km != null ? ` · ${vendor.distance_km} km away` : ''}
          </span>
        </span>
      </Link>
      <div className="vmeta">
        {isBrand ? (
          <span className="pill">{vendor.branch_count} branches</span>
        ) : closed ? (
          <span className="pill closed">Closed</span>
        ) : hasRating ? (
          <span className="rating">
            <Star size={14} /> {(vendor.rating as number).toFixed(1)}
            <span className="count">({vendor.review_count})</span>
          </span>
        ) : (
          <span>No reviews yet</span>
        )}
        {isBrand ? (
          <Link href={href} className="follow">
            See branches
          </Link>
        ) : (
          <button
            type="button"
            className="follow"
            aria-pressed={isSignedIn && following}
            aria-label={`${isSignedIn && following ? 'Unfollow' : 'Follow'} ${title}`}
            onClick={handleFollow}
          >
            {isSignedIn && following ? (
              <>
                <Check size={16} /> Following
              </>
            ) : (
              <>
                <Plus size={16} /> Follow
              </>
            )}
          </button>
        )}
      </div>
    </article>
  )
}
