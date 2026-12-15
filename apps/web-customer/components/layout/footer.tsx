"use client"
import { CONTACT_EMAILS } from '@avdan/types'
import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { Lock } from 'lucide-react'
import { toast } from '@avdan/ui'
import { Brand } from './brand'
import { apiClient } from '@/lib/api-client'
import { ROUTES } from '@/config/routes'

interface FooterLink {
  label: string
  href: string
}

// Columns follow Handoff 03 (section 24). About, Careers and Blog are left out until we have
// real pages or official URLs for them; nothing in the footer points at a dead link.
const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: 'Marketplace',
    links: [
      { label: 'All products', href: ROUTES.products },
      { label: 'Categories', href: ROUTES.categories },
      { label: 'Vendors', href: ROUTES.vendors },
      { label: 'Today’s deals', href: ROUTES.productList('deals') },
      { label: 'Best sellers', href: ROUTES.productList('best') },
      { label: 'New arrivals', href: ROUTES.productList('new') },
    ],
  },
  {
    title: 'My shopping',
    links: [
      { label: 'My orders', href: ROUTES.orders },
      { label: 'Wishlist', href: ROUTES.wishlist },
      { label: 'Followed stores', href: ROUTES.following },
      { label: 'Profile', href: ROUTES.profile },
      { label: 'Notifications', href: ROUTES.notifications },
      { label: 'Delete my account', href: '/delete-account' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Terms of Service', href: '/terms' },
    ],
  },
  {
    title: 'Help & selling',
    links: [
      { label: 'Help Centre', href: ROUTES.help },
      { label: 'Delivery information', href: ROUTES.delivery },
      { label: 'Contact us', href: `mailto:${CONTACT_EMAILS.customer}` },
      { label: 'Raise a dispute', href: ROUTES.orders },
      { label: 'Sell on AVDAN', href: process.env.NEXT_PUBLIC_VENDOR_URL ?? 'https://vendor.avdanstore.com/register' },
    ],
  },
]

const CARE_LINE = '020 1330 0269'

// 24x24 simple-icons style glyphs.
const socialLinks = [
  {
    label: 'Facebook',
    href: 'https://www.facebook.com/share/1EDmnLDeBH/',
    path: 'M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z',
  },
  {
    label: 'Instagram',
    href: 'https://www.instagram.com/avdan_ltd',
    path: 'M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z',
  },
  {
    label: 'X (Twitter)',
    href: 'https://x.com/AVDAN_LTD',
    path: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.746l7.73-8.835L1.254 2.25H8.08l4.253 5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z',
  },
  {
    label: 'YouTube',
    href: 'https://www.youtube.com/@AVDANLTD',
    path: 'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z',
  },
  {
    label: 'TikTok',
    href: 'https://www.tiktok.com/@avdan.ltd',
    path: 'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z',
  },
  {
    label: 'WhatsApp',
    href: 'https://wa.me/2348103860863',
    path: 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z',
  },
]

function FooterColumn({ title, links }: { title: string; links: FooterLink[] }) {
  return (
    <div>
      <h4 className="mb-3.5 mt-2.5 text-base font-bold tracking-tight text-foreground">{title}</h4>
      <ul>
        {links.map((link) => (
          <li key={link.label}>
            <Link
              href={link.href}
              className="flex min-h-[35px] items-center text-[0.9rem] text-muted-foreground transition-colors hover:text-info"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Footer() {
  return (
    <footer className="mt-[35px] border-t border-border bg-secondary pb-[calc(69px+env(safe-area-inset-bottom))] text-[0.9rem] text-muted-foreground md:mt-[60px] md:pb-0">
      <div className="avdan-wrap">
        <div className="grid grid-cols-2 gap-x-[18px] gap-y-4 pb-6 pt-6 md:grid-cols-4 md:gap-6 md:pt-[30px] lg:grid-cols-[1.55fr_repeat(4,1fr)] lg:pb-8 lg:pt-[45px]">
          <div className="col-span-2 md:col-span-4 lg:col-span-1">
            <Link href={ROUTES.home} aria-label="AVDAN home" className="inline-flex">
              <Brand />
            </Link>
            <p className="my-3">Shop local stores across Nigeria.</p>
            <p className="my-3">
              Customer care{' '}
              <a href={`tel:${CARE_LINE.replace(/\s/g, '')}`} className="font-bold text-foreground hover:text-info">
                {CARE_LINE}
              </a>
              <br />
              <a href={`mailto:${CONTACT_EMAILS.customer}`} className="font-bold text-foreground hover:text-info">
                {CONTACT_EMAILS.customer}
              </a>
            </p>
            <p className="my-3">
              Vendors, riders &amp; investors
              <br />
              <a href={`mailto:${CONTACT_EMAILS.business}`} className="font-bold text-foreground hover:text-info">
                {CONTACT_EMAILS.business}
              </a>
            </p>
            <div className="-ml-2.5 flex flex-wrap">
              {socialLinks.map(({ label, href, path }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="grid h-11 w-[39px] place-items-center text-foreground transition-colors hover:text-info"
                >
                  <svg className="h-[18px] w-[18px]" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path d={path} />
                  </svg>
                </a>
              ))}
            </div>
          </div>

          {COLUMNS.map((c) => (
            <FooterColumn key={c.title} title={c.title} links={c.links} />
          ))}
        </div>

        <div className="flex flex-col items-start justify-between gap-4 border-t border-border py-[26px] md:flex-row md:items-center">
          <div>
            <h4 className="text-base font-bold tracking-tight text-foreground">Stay in the loop</h4>
            <p className="mt-1.5">Get deals and new vendor alerts in your inbox.</p>
          </div>
          <NewsletterForm />
        </div>

        <div className="flex flex-col items-start justify-between gap-4 border-t border-border py-[26px] text-sm md:flex-row md:items-center">
          <span>© {new Date().getFullYear()} AVDAN. All rights reserved.</span>
          <span className="inline-flex items-center gap-2">
            <Lock className="h-[15px] w-[15px]" /> Secure payments via <b className="text-foreground">Paystack</b>
          </span>
        </div>
      </div>
    </footer>
  )
}

/** The "Stay in the loop" box: saves the address on our list and tells the visitor it worked. */
function NewsletterForm() {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      await apiClient.post('/notifications/subscribe', { email: email.trim() })
      toast.success("You're subscribed — thanks for joining AVDAN!")
      setEmail('')
    } catch {
      toast.error('Could not subscribe. Check the email address and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex w-full gap-2 md:w-[min(420px,45%)]">
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
        aria-label="Email address"
        className="min-h-[46px] min-w-0 flex-1 rounded-[11px] border border-border bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-info focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent"
      />
      <button
        type="submit"
        disabled={busy}
        className="min-h-[46px] rounded-[11px] bg-primary px-[22px] text-[0.9375rem] font-bold tracking-tight text-primary-foreground transition-colors hover:brightness-90 disabled:opacity-60"
      >
        {busy ? 'Subscribing…' : 'Subscribe'}
      </button>
    </form>
  )
}
