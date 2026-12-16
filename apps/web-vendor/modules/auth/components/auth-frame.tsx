'use client'

import { Suspense } from 'react'
import Image from 'next/image'
import { useSearchParams } from 'next/navigation'
import { authPhotoUrl, ThemeToggle } from '@avdan/ui'

import { BrandMark, Notice } from '@/components/ui-vendor'

/** Shown above the form after the server ended the session (`/login?error=unauthorized`). */
function SessionEndedNotice() {
  const params = useSearchParams()
  if (params.get('error') !== 'unauthorized') return null
  return <Notice tone="gold" urgent>Your session expired. Sign in to continue.</Notice>
}

/**
 * Account access frame. Above 760px: seller photograph panel on the left, one form column on the
 * right (1160px max). At 760px and below: a shallow photograph band (clamp(104px, 30vw, 158px))
 * above the form with the heading on its darker left. The photograph is decorative; headings and
 * copy are real text and the original logo is kept separate from the image.
 */
export function AuthFrame({
  title,
  subtitle,
  children,
  wide = false,
}: {
  title: string
  subtitle?: string
  children: React.ReactNode
  /** Registration: lets fields pair up in two columns when there is room. */
  wide?: boolean
}) {
  return (
    <div className="min-h-screen bg-canvas px-[clamp(12px,3vw,24px)] py-4">
      <div className="mx-auto flex w-full max-w-[1160px] items-center justify-between pb-3">
        <BrandMark />
        <ThemeToggle className="h-11 w-11" />
      </div>

      <div className="mx-auto grid w-full max-w-[1160px] overflow-hidden rounded-2xl border border-border bg-card min-[761px]:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <aside className="relative isolate overflow-hidden bg-[#122e72] max-[760px]:flex max-[760px]:min-h-[clamp(104px,30vw,158px)] max-[760px]:items-center max-[760px]:px-5 max-[760px]:py-3 min-[761px]:min-h-[560px] min-[761px]:p-10">
          <Image
            src={authPhotoUrl}
            alt=""
            fill
            priority
            sizes="(max-width: 760px) 100vw, 520px"
            className="-z-20 object-cover object-right"
          />
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(10,26,64,0.88)_0%,rgba(10,26,64,0.62)_36%,rgba(10,26,64,0.2)_62%,transparent_80%)] min-[761px]:bg-[linear-gradient(180deg,transparent_30%,rgba(10,26,64,0.88)_100%)]"
          />
          <div className="text-white min-[761px]:absolute min-[761px]:inset-x-10 min-[761px]:bottom-10">
            <div aria-hidden className="mb-2.5 h-[3px] w-7 rounded bg-[#ffb52e]" />
            <p className="hidden text-[clamp(1.9rem,3vw,2.8rem)] font-bold leading-[1.05] tracking-[-0.03em] min-[761px]:block">
              Your store,
              <br />
              within reach.
            </p>
            <h1 className="max-w-[50%] text-[clamp(1.3rem,6vw,1.7rem)] font-bold leading-[1.1] tracking-[-0.02em] [text-wrap:balance] min-[761px]:hidden">
              {title}
            </h1>
          </div>
        </aside>

        <section className={`flex flex-col justify-center gap-4 p-[clamp(20px,4vw,56px)] max-[760px]:gap-3 ${wide ? '' : 'min-[761px]:px-[clamp(32px,5vw,72px)]'}`}>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-info">Vendor portal</p>
            <h1 className="mt-1 text-[clamp(1.6rem,2.4vw,2.2rem)] font-bold leading-tight tracking-[-0.03em] max-[760px]:hidden">
              {title}
            </h1>
            {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
          </div>
          <Suspense fallback={null}>
            <SessionEndedNotice />
          </Suspense>
          {children}
        </section>
      </div>
    </div>
  )
}
