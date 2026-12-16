'use client'

import Link from 'next/link'
import { ArrowRight, BarChart2, ClipboardCheck, PackageCheck, Truck, Warehouse } from 'lucide-react'

import { Button, PageBody, PageHeader, StatCard } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { useMyHub } from '@/modules/profile/hooks/use-my-hub'
import { useHubStats } from '../hooks/use-hub-stats'
import { useOrderCount } from '../hooks/use-order-count'
import { AT_HUB_STATUSES, INCOMING_STATUSES } from '../lib/hub-status'
import { HubGate } from './hub-gate'
import { ParcelQueue } from './parcel-queue'
import { RefreshButton } from './refresh-button'

function Summary({ waiting, qa }: { waiting: number; qa: number }) {
  const { data: hub } = useMyHub()
  const next = waiting
    ? {
        title: `${waiting} ${waiting === 1 ? 'parcel is' : 'parcels are'} ready to receive`,
        text: 'Receive arrived parcels before starting their quality checks.',
        action: 'Open receiving queue',
        href: `${ROUTES.orders}?tab=inbound`,
      }
    : qa
      ? {
          title: `${qa} ${qa === 1 ? 'parcel needs' : 'parcels need'} inspection`,
          text: 'Complete the pending inspections before rider collection.',
          action: 'Open QA queue',
          href: `${ROUTES.orders}?tab=qa`,
        }
      : { title: 'You’re up to date', text: 'New assignments will appear in your queues.', action: 'View incoming', href: ROUTES.incoming }

  return (
    <section className="relative flex items-center justify-between gap-5 overflow-hidden rounded-2xl bg-[#102c70] px-6 py-6 text-white max-sm:flex-col max-sm:items-stretch max-sm:p-5">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-24 h-96 w-96 rounded-full border border-white/10 shadow-[0_0_0_34px_rgb(255_255_255/0.03),0_0_0_70px_rgb(255_255_255/0.03)]"
      />
      <div className="relative min-w-0">
        {hub && (
          <p className="flex items-center gap-1.5 text-xs text-[#d9e4fa]">
            <Warehouse className="h-4 w-4" aria-hidden />
            {hub.name}
          </p>
        )}
        <h2 className="my-1 text-2xl font-bold tracking-[-0.02em]">{next.title}</h2>
        <p className="text-sm text-[#d9e4fa]">{next.text}</p>
      </div>
      <Button asChild className="relative min-h-11 bg-[#ffb52e] font-bold text-[#14254b] hover:bg-[#ffc258]">
        <Link href={next.href}>
          {next.action}
          <ArrowRight aria-hidden />
        </Link>
      </Button>
    </section>
  )
}

function Dashboard() {
  const stats = useHubStats()
  const incoming = useOrderCount(INCOMING_STATUSES)
  const arrived = useOrderCount('ARRIVED_AT_HUB')
  const inQa = useOrderCount('AT_HUB,QA_IN_PROGRESS')

  const decided = stats.data ? stats.data.qa_pass_count + stats.data.qa_fail_count : 0
  const figure = (q: { total: number | undefined }) => q.total ?? '—'
  const hint = (q: { error: unknown }, text: string) => (q.error ? 'Could not refresh' : text)
  const loading = (q: { total: number | undefined; error: unknown }) => q.total === undefined && !q.error

  return (
    <>
      {arrived.total !== undefined && inQa.total !== undefined && <Summary waiting={arrived.total} qa={inQa.total} />}

      <div className="grid grid-cols-2 gap-4 max-sm:gap-2.5 xl:grid-cols-4">
        <StatCard label="Incoming" value={figure(incoming)} hint={hint(incoming, 'On the way to the hub')} loading={loading(incoming)} icon={<Truck className="h-5 w-5" />} />
        <StatCard label="Awaiting receive" value={figure(arrived)} hint={hint(arrived, 'Arrived at your hub')} loading={loading(arrived)} icon={<PackageCheck className="h-5 w-5" />} />
        <StatCard label="QA in progress" value={figure(inQa)} hint={hint(inQa, 'Ready for inspection')} loading={loading(inQa)} icon={<ClipboardCheck className="h-5 w-5" />} />
        <StatCard
          label="QA pass rate"
          value={stats.data && decided > 0 ? `${stats.data.qa_pass_rate_pct.toFixed(0)}%` : '—'}
          hint={stats.error ? 'Could not refresh' : stats.data && decided === 0 ? 'No completed inspections' : `Last ${stats.data?.period_days ?? 7} days`}
          loading={stats.isLoading}
          icon={<BarChart2 className="h-5 w-5" />}
          href={ROUTES.analytics}
          linkAs={Link}
        />
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[1fr_1.15fr] md:grid-cols-2">
        <ParcelQueue title="Incoming" description="Ready for pickup or travelling" statuses={INCOMING_STATUSES} emptyMessage="New parcels will appear here when they are assigned." />
        <ParcelQueue title="At hub / QA" description="Oldest orders first" statuses={AT_HUB_STATUSES} emptyMessage="Parcels that reach your hub will appear here." />
      </div>
    </>
  )
}

export function DashboardPage() {
  return (
    <PageBody>
      <PageHeader title="Hub dashboard" description="Track arrivals, receive parcels and inspect orders." actions={<RefreshButton />} />
      <HubGate>
        <Dashboard />
      </HubGate>
    </PageBody>
  )
}
