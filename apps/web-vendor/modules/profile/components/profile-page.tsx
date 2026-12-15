'use client'

import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Banknote, HelpCircle, Lock, Store, User } from 'lucide-react'
import { cn } from '@avdan/ui'

import { PageHeader } from '@/components/ui-vendor'

import { AccountForm } from './account-form'
import { BankForm } from './bank-form'
import { BusinessForm } from './business-form'
import { ChangePasswordCard } from './change-password-card'
import { StorePreview } from './store-preview'
import { SupportSection } from './support-section'

const SECTIONS = [
  { id: 'account', label: 'Account', icon: User, blurb: 'Your name and how AVDAN reaches you.', Body: AccountForm },
  { id: 'business', label: 'Business', icon: Store, blurb: 'Your store logo, description and pickup location.', Body: BusinessForm },
  { id: 'payout', label: 'Payout account', icon: Banknote, blurb: 'The bank account approved withdrawals are sent to.', Body: BankForm },
  { id: 'password', label: 'Password', icon: Lock, blurb: 'Change the password you sign in with.', Body: ChangePasswordCard },
  { id: 'support', label: 'Support', icon: HelpCircle, blurb: 'Contact the AVDAN team.', Body: SupportSection },
] as const

type SectionId = (typeof SECTIONS)[number]['id']

const isSection = (v: string | null): v is SectionId => SECTIONS.some((s) => s.id === v)

export function ProfilePage() {
  const params = useSearchParams()
  const requested = params.get('section')
  const [active, setActive] = useState<SectionId>(isSection(requested) ? requested : 'account')
  const navRef = useRef<HTMLElement>(null)

  // A deep link (for example from Earnings) can change the section while this page is mounted.
  useEffect(() => {
    if (isSection(requested)) setActive(requested)
  }, [requested])

  // Keep the chosen pill visible in the phone/tablet strip without scrolling the whole page.
  useEffect(() => {
    navRef.current
      ?.querySelector<HTMLElement>('[aria-current="true"]')
      ?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
  }, [active])

  return (
    <div className="space-y-6">
      <PageHeader className="mb-0" title="Profile" description="Manage your account, store and payout details." actions={<StorePreview />} />

      <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start">
        <nav
          ref={navRef}
          aria-label="Profile sections"
          className="flex gap-2 overflow-x-auto rounded-2xl border border-border bg-card p-2 shadow-card lg:sticky lg:top-24 lg:flex-col lg:overflow-visible"
        >
          {SECTIONS.map((s) => {
            const selected = s.id === active
            return (
              <button
                key={s.id}
                type="button"
                aria-current={selected ? 'true' : undefined}
                onClick={() => setActive(s.id)}
                className={cn(
                  'flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-bold transition-colors',
                  'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                  selected ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted',
                )}
              >
                <s.icon className="h-4 w-4" aria-hidden />
                {s.label}
              </button>
            )
          })}
        </nav>

        <div className="min-w-0">
          {/* Every section stays mounted so unsaved typing survives a switch; only the active one shows. */}
          {SECTIONS.map((s) => (
            <section
              key={s.id}
              id={`profile-${s.id}`}
              aria-labelledby={`profile-${s.id}-title`}
              hidden={s.id !== active}
              className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6"
            >
              <h2 id={`profile-${s.id}-title`} className="text-xl font-bold text-foreground">
                {s.label}
              </h2>
              <p className="mb-5 mt-1 text-sm text-muted-foreground">{s.blurb}</p>
              <s.Body />
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
