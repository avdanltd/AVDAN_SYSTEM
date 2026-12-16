'use client'

import { type ReactNode, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Circle, Lock } from 'lucide-react'

import { Spinner, toast } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import {
  EmptyState,
  Notice,
  Panel,
  PRE_APPROVAL_ROUTES,
  StatusPill,
  useVendorAccount,
  type VendorWithStatus,
} from '@/components/ui-vendor'
import { useSession } from '@/modules/auth/hooks/use-session'
import { messagesService } from '@/modules/messages/services/messages.service'

const READ_ONLY_OPEN_ROUTES = [ROUTES.messages, ROUTES.profile]

function onRoute(pathname: string, routes: readonly string[]): boolean {
  return routes.some((r) => pathname === r || pathname.startsWith(`${r}/`))
}

interface Readiness {
  label: string
  done: boolean
  optional?: boolean
  href: string
}

/**
 * Required for AVDAN's review: State/city/LGA, street, pickup pin, business description, phone.
 * Logo and payout account are optional for readiness (a missing payout account still blocks
 * release of earnings, which the payout reminder covers).
 */
export function readinessItems(vendor: VendorWithStatus, phone: string | null | undefined): Readiness[] {
  const has = (v: string | null | undefined) => Boolean(v && v.trim())
  return [
    { label: 'State, city and LGA', done: has(vendor.state) && has(vendor.city) && has(vendor.lga), href: ROUTES.profile },
    { label: 'Street address', done: has(vendor.street), href: ROUTES.profile },
    { label: 'Pickup pin', done: vendor.lat !== null && vendor.lng !== null, href: ROUTES.profile },
    { label: 'Business description', done: has(vendor.description), href: ROUTES.profile },
    { label: 'Phone number', done: has(phone), href: ROUTES.profile },
    { label: 'Store logo (optional)', done: has(vendor.logo_url), optional: true, href: ROUTES.profile },
    {
      label: 'Payout account (optional)',
      done: vendor.has_payout_account,
      optional: true,
      href: `${ROUTES.profile}?section=payout`,
    },
  ]
}

function ReadinessChecklist({ vendor }: { vendor: VendorWithStatus }) {
  const { user } = useSession()
  const items = readinessItems(vendor, user?.phone)
  const requiredDone = items.filter((i) => !i.optional).every((i) => i.done)
  return (
    <Panel className="mx-auto mt-4 w-full max-w-2xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Readiness checklist</h2>
        <StatusPill tone={requiredDone ? 'green' : 'amber'}>
          {requiredDone ? 'Ready for review' : 'Details missing'}
        </StatusPill>
      </div>
      <ul className="divide-y divide-border">
        {items.map((item) => (
          <li key={item.label} className="flex min-h-12 items-center justify-between gap-3 py-2">
            <span className="flex items-center gap-2.5 text-sm">
              {item.done ? (
                <CheckCircle2 className="h-5 w-5 text-success" aria-hidden />
              ) : (
                <Circle className="h-5 w-5 text-muted-foreground" aria-hidden />
              )}
              {item.label}
            </span>
            {item.done ? (
              <StatusPill tone="green">Saved</StatusPill>
            ) : (
              <Link href={item.href} className="inline-flex min-h-11 items-center font-bold text-info hover:underline">
                Add
              </Link>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  )
}

/** The latest message from AVDAN staff, shown to a rejected vendor as the reason. */
function useAdminNote(enabled: boolean) {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: ['store-gate-admin-note'],
    enabled,
    queryFn: async () => {
      const rows = await messagesService.list()
      void queryClient.invalidateQueries({ queryKey: ['attention'] })
      const fromAdmin = rows.filter((m) => m.sender_role === 'admin')
      return fromAdmin.length ? fromAdmin[fromAdmin.length - 1]!.body : null
    },
  })
}

function GateScreen({ vendor, status }: { vendor: VendorWithStatus; status: 'pending' | 'rejected' }) {
  const rejected = status === 'rejected'
  const note = useAdminNote(rejected)
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col">
      <EmptyState
        art={rejected ? 'alert' : 'review'}
        title={rejected ? 'Application not approved' : 'Application under review'}
        message={
          rejected
            ? 'Read the note from AVDAN, correct your store details and we will review again.'
            : 'We will notify you when AVDAN finishes reviewing your store. You can keep your details up to date meanwhile.'
        }
        action={{ label: 'Open messages', href: ROUTES.messages }}
        secondary={{ label: 'Store details', href: ROUTES.profile }}
      >
        {rejected && (
          <div className="mt-5 w-full max-w-md text-left">
            {note.isPending ? (
              <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
                <Spinner size="sm" /> Loading the note from AVDAN…
              </div>
            ) : note.data ? (
              <Notice tone="gold">
                <b>From AVDAN</b> · {note.data}
              </Notice>
            ) : (
              <Notice tone="gold">AVDAN has not left a note. Open messages to ask what needs to change.</Notice>
            )}
          </div>
        )}
      </EmptyState>
      <ReadinessChecklist vendor={vendor} />
    </div>
  )
}

const MUTATING = /^(accept|reject|mark|save|delete|remove|add|create|new|request|withdraw|send|confirm|apply|submit|upload|import|resubmit|update|publish|change|edit|leave)/i

/**
 * Suspended stores are read-only. The API rejects writes anyway; this keeps the UI honest by
 * stopping save-type controls (submit buttons, switches, checkboxes, and buttons named for a
 * change) outside Messages and Profile, and tells the vendor why. Reading and navigating still work.
 */
function ReadOnlyGuard({ pathname }: { pathname: string }) {
  useEffect(() => {
    if (onRoute(pathname, READ_ONLY_OPEN_ROUTES)) return
    const say = () => toast.info('Your store is suspended. You can view your records, but changes are paused.')

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      const control = target?.closest<HTMLElement>('button, [role="switch"], [role="checkbox"], input[type="checkbox"]')
      if (!control || control.closest('[data-readonly-ok]') || control.closest('header, aside, nav')) return
      const label = (control.getAttribute('aria-label') ?? control.textContent ?? '').trim()
      // Leaving the account is never a store change, so a suspended vendor can always sign out.
      if (/sign.?out|log.?out/i.test(label) || control.closest('[role="dialog"]')?.textContent?.match(/sign out\?/i)) return
      const isSubmit = control instanceof HTMLButtonElement && control.type === 'submit'
      const isToggle = control.getAttribute('role') === 'switch' || control.getAttribute('role') === 'checkbox' || control.matches('input[type="checkbox"]')
      if (isSubmit || isToggle || MUTATING.test(label)) {
        e.preventDefault()
        e.stopPropagation()
        say()
      }
    }
    const onSubmit = (e: Event) => {
      e.preventDefault()
      e.stopPropagation()
      say()
    }
    document.addEventListener('click', onClick, true)
    document.addEventListener('submit', onSubmit, true)
    return () => {
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('submit', onSubmit, true)
    }
  }, [pathname])
  return null
}

/**
 * Resolves the server's vendor status before any selling control mounts, then:
 *  - active: everything, plus `activeOnly` extras (daily check, etc.)
 *  - pending / rejected: only Profile, Messages and Notifications; everywhere else the gate screen
 *  - suspended: all pages visible but read-only, with a banner
 *  - unknown / failed to load: a retry screen (never assumes the store may sell)
 */
export function StoreGate({ children, activeOnly }: { children: ReactNode; activeOnly?: ReactNode }) {
  const pathname = usePathname()
  const { vendor, status, isLoading, isError, refetch } = useVendorAccount()

  if (isLoading) {
    return (
      <div className="grid min-h-[40vh] place-items-center" role="status" aria-label="Loading your store">
        <Spinner size="lg" />
      </div>
    )
  }

  if (isError || !vendor || !status) {
    return (
      <EmptyState
        art="error"
        title="Couldn’t load your store"
        message="Check your connection and try again."
        action={{ label: 'Try again', onClick: () => void refetch() }}
      />
    )
  }

  if (status === 'active') {
    return (
      <>
        {activeOnly}
        {children}
      </>
    )
  }

  if (status === 'suspended') {
    return (
      <>
        <ReadOnlyGuard pathname={pathname} />
        <Notice
          tone="red"
          urgent
          icon={<Lock className="h-5 w-5" />}
          className="mb-4"
          action={
            <Link href={ROUTES.messages} className="inline-flex min-h-11 items-center font-bold text-destructive underline underline-offset-4">
              Open messages
            </Link>
          }
        >
          <b>Store suspended.</b> Your store is hidden from customers. You can view your records while selling is paused.
          Contact AVDAN for help.
        </Notice>
        <div data-readonly="true">{children}</div>
      </>
    )
  }

  // pending or rejected
  if (onRoute(pathname, PRE_APPROVAL_ROUTES)) {
    return (
      <>
        <Notice tone={status === 'rejected' ? 'gold' : 'blue'} className="mb-4" urgent={status === 'rejected'}>
          {status === 'rejected' ? (
            <>
              <b>Application not approved.</b> Correct your store details, then contact AVDAN in Messages.
            </>
          ) : (
            <>
              <b>Application under review.</b> You can complete your store details while AVDAN reviews them.
            </>
          )}
        </Notice>
        {children}
      </>
    )
  }
  return <GateScreen vendor={vendor} status={status} />
}
