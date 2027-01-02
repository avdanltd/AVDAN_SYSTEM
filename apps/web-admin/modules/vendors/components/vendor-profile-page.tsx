'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowLeft, CheckCircle2, CircleDashed, ExternalLink, XCircle } from 'lucide-react'

import { Button, Notice, PageHeader, Panel, RecordStatusPill, Skeleton, StateView, formatDay } from '@avdan/ui'
import { ReadOnlyNotice } from '@/components/common/read-only-notice'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { ROUTES } from '@/config/routes'
import { useCan } from '@/modules/auth/hooks/use-session'
import { useVendorProfile } from '../hooks/use-vendor-profile'
import { VendorBusinessCard } from './vendor-business-card'
import { VendorMessages } from './vendor-messages'
import { VendorStatusDialog, type VendorStatusAction } from './vendor-status-dialog'

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-2 text-sm">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right font-bold [overflow-wrap:anywhere]">
        {value || <span className="font-normal text-muted-foreground">—</span>}
      </dd>
    </div>
  )
}

const contactLink = 'inline-flex min-h-11 items-center text-info hover:underline'

/**
 * Everything on one vendor an admin needs to decide on their application: what they've filled in,
 * what is still missing, their pickup pin, who they are, what they've listed, their branches and
 * the conversation with them. Approve / suspend / reject live here too.
 */
export function VendorProfilePage({ vendorId }: { vendorId: string }) {
  const isAdmin = useCan('vendors:approve')
  const canRestore = useCan('vendors:restore')
  const { data: v, isLoading, error, refetch } = useVendorProfile(vendorId)
  const [action, setAction] = useState<VendorStatusAction | null>(null)

  const back = (
    <Button asChild variant="ghost" className="-ml-2 min-h-11 w-fit">
      <Link href={ROUTES.vendors}>
        <ArrowLeft className="mr-1 h-4 w-4" aria-hidden /> All vendors
      </Link>
    </Button>
  )

  if (isLoading) {
    return (
      <PageWrapper>
        {back}
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </PageWrapper>
    )
  }
  if (!v) {
    const missingRecord = error !== null && 'status' in error && error.status === 404
    return (
      <PageWrapper>
        {back}
        <StateView
          art={missingRecord ? 'search' : 'error'}
          title={missingRecord ? 'Vendor not found' : "Couldn't load this vendor"}
          message={missingRecord ? 'It may have been removed.' : 'Check your connection and try again.'}
          action={{ label: 'Retry', onClick: () => void refetch() }}
        />
      </PageWrapper>
    )
  }

  const place = [v.street, v.city, v.lga, v.state].filter(Boolean).join(', ')
  const mapsUrl =
    v.lat != null && v.lng != null
      ? `https://www.google.com/maps/search/?api=1&query=${v.lat},${v.lng}`
      : place
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`
        : null

  return (
    <PageWrapper>
      {back}
      <PageHeader
        title={v.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <RecordStatusPill status={v.status} />
            Joined {formatDay(v.created_at)}
          </span>
        }
        actions={
          isAdmin && (
            <>
              {v.status === 'deleted' && canRestore && (
                <Button className="min-h-11" onClick={() => setAction('restore')}>
                  Restore
                </Button>
              )}
              {v.status !== 'active' && v.status !== 'deleted' && (
                <Button className="min-h-11" onClick={() => setAction('approve')}>
                  <CheckCircle2 className="mr-2 h-4 w-4" aria-hidden /> Approve
                </Button>
              )}
              {v.status === 'active' && (
                <Button variant="outline" className="min-h-11" onClick={() => setAction('suspend')}>
                  Suspend
                </Button>
              )}
              {v.status !== 'rejected' && v.status !== 'deleted' && (
                <Button variant="outline" className="min-h-11" onClick={() => setAction('reject')}>
                  Reject
                </Button>
              )}
              {v.status !== 'deleted' && (
                <Button variant="outline" className="min-h-11 text-destructive" onClick={() => setAction('delete')}>
                  Delete
                </Button>
              )}
            </>
          )
        }
      />
      <ReadOnlyNotice permission="vendors:approve">You can view this profile and message the vendor. Approvals and branch links need an administrator.</ReadOnlyNotice>

      {v.missing.length > 0 && (
        <Notice tone="gold" icon={<AlertTriangle className="h-4 w-4" />}>
          <strong>{v.status === 'active' ? 'This live store has an incomplete profile.' : 'Not ready to approve yet.'}</strong>{' '}
          Still missing: {v.missing.join(', ')}. Message the vendor below so they can fix it.
        </Notice>
      )}

      <div className="grid gap-[18px] max-sm:gap-3.5 lg:grid-cols-2">
        <Panel>
          <h2 className="mb-3 text-base font-bold">Application checklist</h2>
          <ul className="space-y-3">
            {v.checklist.map((c) => (
              <li key={c.key} className="flex gap-2.5 text-sm">
                {c.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-label="Done" />
                ) : c.required ? (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-label="Missing" />
                ) : (
                  <CircleDashed className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-label="Not done" />
                )}
                <div className="min-w-0">
                  <p className="font-bold">
                    {c.label}
                    {!c.required && <span className="ml-1.5 text-xs font-normal text-muted-foreground">optional</span>}
                  </p>
                  {c.detail && <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{c.detail}</p>}
                </div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel>
          <div className="mb-3 flex items-center gap-3">
            {v.logo_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={v.logo_url} alt="" className="h-12 w-12 rounded-[10px] border border-border object-cover" />
            )}
            <h2 className="text-base font-bold">Business information</h2>
          </div>
          {v.description?.trim() ? (
            <p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{v.description}</p>
          ) : (
            <p className="text-sm text-warning">No business description written.</p>
          )}
          <dl className="mt-3 divide-y divide-border border-t border-border">
            <Row label="Store link" value={`avdanstore.com/vendors/${v.slug}`} />
            <Row label="Products" value={`${v.product_total} (${v.product_approved} live, ${v.product_pending} awaiting approval)`} />
          </dl>
          <Button asChild variant="outline" className="mt-2 min-h-11">
            <Link href={ROUTES.productsOfVendor(v.id)}>View products</Link>
          </Button>
        </Panel>

        <Panel>
          <h2 className="mb-1 text-base font-bold">Location &amp; pickup point</h2>
          <dl className="divide-y divide-border">
            <Row label="State" value={v.state} />
            <Row label="LGA" value={v.lga} />
            <Row label="City / town" value={v.city} />
            <Row label="Street" value={v.street ?? v.address} />
            <Row label="Landmark" value={v.landmark} />
            <Row label="Map pin" value={v.lat != null && v.lng != null ? `${v.lat.toFixed(5)}, ${v.lng.toFixed(5)}` : 'Not pinned'} />
          </dl>
          {mapsUrl && (
            <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className={`${contactLink} gap-1 text-sm font-bold`}>
              Open in Google Maps <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </a>
          )}
        </Panel>

        <Panel>
          <h2 className="mb-1 text-base font-bold">Owner &amp; payout</h2>
          <dl className="divide-y divide-border">
            <Row label="Name" value={v.owner_name} />
            <Row label="Phone" value={v.owner_phone ? <a className={contactLink} href={`tel:${v.owner_phone}`}>{v.owner_phone}</a> : null} />
            <Row label="Email" value={v.owner_email ? <a className={contactLink} href={`mailto:${v.owner_email}`}>{v.owner_email}</a> : null} />
            <Row label="Account status" value={v.owner_status ? <RecordStatusPill status={v.owner_status} /> : null} />
            <Row
              label="Payout account"
              value={v.payout_account_last4 ? [v.payout_bank_name ?? 'Bank', v.payout_account_name, `••••${v.payout_account_last4}`].filter(Boolean).join(' · ') : null}
            />
          </dl>
        </Panel>
      </div>

      <VendorBusinessCard vendor={v} />
      <VendorMessages vendorId={v.id} vendorName={v.name} />

      {action && (
        <VendorStatusDialog target={{ id: v.id, name: v.name, action }} onClose={() => setAction(null)} />
      )}
    </PageWrapper>
  )
}
