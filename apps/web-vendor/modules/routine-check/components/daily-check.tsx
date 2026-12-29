'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, Check, ClipboardCheck, HelpCircle } from 'lucide-react'
import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@avdan/ui'

import { ROUTES } from '@/config/routes'
import { formatPrice } from '@/lib/format'
import { useConfirmRoutineCheck, useRoutineCheck, useSnoozeRoutineCheck } from '../hooks/use-routine-check'
import { CHECK_ITEMS } from '../lib/items'
import { tickFeedback } from '../lib/tick-feedback'

const STORAGE = 'avdan-vendor-daily-check'

interface Progress {
  ticked: string[]
  minimised: boolean
}

function load(): Progress {
  try {
    return { ticked: [], minimised: false, ...JSON.parse(sessionStorage.getItem(STORAGE) ?? '{}') }
  } catch {
    return { ticked: [], minimised: false }
  }
}

/**
 * Once a day, on the first visit, the vendor confirms eight things before carrying on. Opening
 * one of the pages tucks the check into a button, with the ticks kept, so it is not in the way
 * on every page. The server decides when it is due.
 */
export function DailyCheck() {
  const { data } = useRoutineCheck()
  const confirm = useConfirmRoutineCheck()
  const snooze = useSnoozeRoutineCheck()
  const [progress, setProgress] = useState<Progress>(() => (typeof window === 'undefined' ? { ticked: [], minimised: false } : load()))
  // Which "How to check?" examples are open.
  const [open, setOpen] = useState<string[]>([])

  if (!data?.due) return null

  const update = (next: Progress) => {
    setProgress(next)
    sessionStorage.setItem(STORAGE, JSON.stringify(next))
  }
  const toggle = (key: string) => {
    if (!progress.ticked.includes(key)) tickFeedback()
    update({
      ...progress,
      ticked: progress.ticked.includes(key) ? progress.ticked.filter((k) => k !== key) : [...progress.ticked, key],
    })
  }
  const toggleExample = (key: string) => setOpen((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]))
  // Only the first item still to do pulses, so the eye has one place to go.
  const nextKey = CHECK_ITEMS.find((i) => !progress.ticked.includes(i.key))?.key
  const allTicked = CHECK_ITEMS.every((i) => progress.ticked.includes(i.key))
  const finish = () => {
    sessionStorage.removeItem(STORAGE)
    setProgress({ ticked: [], minimised: false })
  }

  if (progress.minimised) {
    return (
      <Button
        onClick={() => update({ ...progress, minimised: false })}
        className="fixed bottom-4 right-4 z-40 min-h-11 shadow-modal"
      >
        <ClipboardCheck className="mr-2 h-4 w-4" aria-hidden />
        Daily check · {progress.ticked.length} of {CHECK_ITEMS.length}
      </Button>
    )
  }

  return (
    <Dialog open>
      <DialogContent
        className="max-h-[90dvh] max-w-xl overflow-y-auto [&>button]:hidden"
        onEscapeKeyDown={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Daily Vendor Routine Check</DialogTitle>
          <DialogDescription>Please confirm the following before you continue today:</DialogDescription>
          <div className="pt-1">
            <div
              role="progressbar"
              aria-label="Daily check progress"
              aria-valuemin={0}
              aria-valuemax={CHECK_ITEMS.length}
              aria-valuenow={progress.ticked.length}
              className="h-2 overflow-hidden rounded-full bg-secondary"
            >
              <div className="h-full bg-primary transition-[width]" style={{ width: `${(progress.ticked.length / CHECK_ITEMS.length) * 100}%` }} />
            </div>
            <p className="mt-1 text-xs text-muted-foreground" aria-live="polite">
              {progress.ticked.length} of {CHECK_ITEMS.length} confirmed
            </p>
          </div>
        </DialogHeader>

        {data.slow_orders.length > 0 && (
          <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
            <p className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4" aria-hidden />
              {data.slow_orders.length} order{data.slow_orders.length === 1 ? '' : 's'} waiting over 30 minutes
            </p>
            <ul className="mt-1 space-y-0.5">
              {data.slow_orders.map((o) => (
                <li key={o.id}>
                  <Link
                    href={ROUTES.order(o.id)}
                    onClick={() => update({ ...progress, minimised: true })}
                    className="inline-flex min-h-11 items-center font-semibold underline"
                  >
                    #{o.ref}
                  </Link>{' '}
                  · {formatPrice(o.total_kobo)} · waiting {o.minutes_waiting} min
                </li>
              ))}
            </ul>
          </div>
        )}

        <ul className="space-y-4">
          {CHECK_ITEMS.map((item, i) => {
            const on = progress.ticked.includes(item.key)
            const pulsing = item.key === nextKey
            const exampleOpen = open.includes(item.key)
            return (
              <li key={item.key}>
                <div className="flex flex-wrap items-start gap-3">
                  <span className="relative mt-0.5 inline-flex h-9 w-9 shrink-0">
                    {pulsing ? <span aria-hidden className="absolute inset-0 rounded-lg bg-success/40 motion-safe:animate-ping" /> : null}
                    <input
                      id={`check-${item.key}`}
                      type="checkbox"
                      checked={on}
                      onChange={() => toggle(item.key)}
                      className="peer absolute inset-0 h-9 w-9 cursor-pointer appearance-none rounded-lg border-2 border-muted-foreground bg-background transition-colors checked:border-success checked:bg-success focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-[3px]"
                    />
                    <Check aria-hidden strokeWidth={4} className="pointer-events-none absolute inset-0 m-auto h-6 w-6 text-success-foreground opacity-0 transition-opacity peer-checked:opacity-100" />
                  </span>
                  <label htmlFor={`check-${item.key}`} className="min-h-11 min-w-0 flex-1 cursor-pointer text-sm">
                    <span className="font-semibold text-foreground">
                      {i + 1}. {item.title}
                    </span>
                    <span className="block text-muted-foreground">{item.text}</span>
                  </label>
                  <div className="flex basis-full flex-wrap items-center gap-1 pl-12 sm:basis-auto sm:pl-0">
                    {item.links.map((l, n) => (
                      <Button
                        key={l.href}
                        asChild
                        size="sm"
                        variant={n === 0 ? 'default' : 'outline'}
                        className={n === 0 ? 'min-h-11 bg-success font-semibold text-success-foreground hover:bg-success/90' : 'min-h-11'}
                      >
                        <Link href={l.href} onClick={() => update({ ...progress, minimised: true })}>
                          {l.label}
                        </Link>
                      </Button>
                    ))}
                  </div>
                </div>
                {pulsing && progress.ticked.length === 0 ? (
                  <p className="ml-12 mt-1 text-xs font-semibold text-success">Tap this box when you have checked</p>
                ) : null}
                <div className="ml-12 mt-1">
                  <button
                    type="button"
                    onClick={() => toggleExample(item.key)}
                    aria-expanded={exampleOpen}
                    aria-controls={`example-${item.key}`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-md text-xs font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
                  >
                    <HelpCircle className="h-4 w-4" aria-hidden />
                    How to check?
                  </button>
                  {exampleOpen ? (
                    <p id={`example-${item.key}`} className="mt-1 rounded-lg bg-secondary p-3 text-sm text-foreground">
                      {item.example}
                    </p>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            className="min-h-11 flex-1"
            disabled={!allTicked || confirm.isPending}
            onClick={() => confirm.mutate(CHECK_ITEMS.map((i) => i.key), { onSuccess: finish })}
          >
            ✓ I have confirmed all above
          </Button>
          <Button
            variant="outline"
            className="min-h-11"
            disabled={snooze.isPending}
            onClick={() => snooze.mutate(undefined, { onSuccess: finish })}
          >
            Remind me later
          </Button>
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">Remind me later shows this again in 2 hours.</p>
          <Button variant="ghost" size="sm" className="min-h-11" onClick={() => update({ ...progress, minimised: true })}>
            Minimise
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
