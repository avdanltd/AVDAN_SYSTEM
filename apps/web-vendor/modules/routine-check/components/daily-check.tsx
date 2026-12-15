'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, ClipboardCheck } from 'lucide-react'
import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@avdan/ui'

import { ROUTES } from '@/config/routes'
import { formatPrice } from '@/lib/format'
import { useConfirmRoutineCheck, useRoutineCheck, useSnoozeRoutineCheck } from '../hooks/use-routine-check'
import { CHECK_ITEMS } from '../lib/items'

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

  if (!data?.due) return null

  const update = (next: Progress) => {
    setProgress(next)
    sessionStorage.setItem(STORAGE, JSON.stringify(next))
  }
  const toggle = (key: string) =>
    update({
      ...progress,
      ticked: progress.ticked.includes(key) ? progress.ticked.filter((k) => k !== key) : [...progress.ticked, key],
    })
  const allTicked = CHECK_ITEMS.every((i) => progress.ticked.includes(i.key))
  const finish = () => {
    sessionStorage.removeItem(STORAGE)
    setProgress({ ticked: [], minimised: false })
  }

  if (progress.minimised) {
    return (
      <Button
        onClick={() => update({ ...progress, minimised: false })}
        className="fixed bottom-4 right-4 z-40 shadow-modal"
      >
        <ClipboardCheck className="mr-2 h-4 w-4" aria-hidden />
        Daily check · {progress.ticked.length} of {CHECK_ITEMS.length}
      </Button>
    )
  }

  return (
    <Dialog open>
      <DialogContent
        className="max-w-xl [&>button]:hidden"
        onEscapeKeyDown={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Daily Vendor Routine Check</DialogTitle>
          <DialogDescription>Please confirm the following before you continue today:</DialogDescription>
        </DialogHeader>

        {data.slow_orders.length > 0 && (
          <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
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
                    className="underline"
                  >
                    #{o.ref}
                  </Link>{' '}
                  · {formatPrice(o.total_kobo)} · waiting {o.minutes_waiting} min
                </li>
              ))}
            </ul>
          </div>
        )}

        <ul className="space-y-3">
          {CHECK_ITEMS.map((item, i) => (
            <li key={item.key} className="flex flex-wrap items-start gap-3">
              <input
                id={`check-${item.key}`}
                type="checkbox"
                checked={progress.ticked.includes(item.key)}
                onChange={() => toggle(item.key)}
                className="mt-1 h-5 w-5 shrink-0 accent-primary"
              />
              <label htmlFor={`check-${item.key}`} className="min-w-0 flex-1 cursor-pointer text-sm">
                <span className="font-semibold text-foreground">
                  {i + 1}. {item.title}
                </span>
                <span className="block text-muted-foreground">{item.text}</span>
              </label>
              <div className="flex gap-1">
                {item.links.map((l) => (
                  <Button key={l.href} asChild size="sm" variant="outline">
                    <Link href={l.href} onClick={() => update({ ...progress, minimised: true })}>
                      {l.label}
                    </Link>
                  </Button>
                ))}
              </div>
            </li>
          ))}
        </ul>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            className="flex-1"
            disabled={!allTicked || confirm.isPending}
            onClick={() => confirm.mutate(CHECK_ITEMS.map((i) => i.key), { onSuccess: finish })}
          >
            ✓ I have confirmed all above
          </Button>
          <Button
            variant="outline"
            disabled={snooze.isPending}
            onClick={() => snooze.mutate(undefined, { onSuccess: finish })}
          >
            Remind me later
          </Button>
        </div>
        <p className="text-center text-xs text-muted-foreground">Remind me later shows this again in 2 hours.</p>
      </DialogContent>
    </Dialog>
  )
}
