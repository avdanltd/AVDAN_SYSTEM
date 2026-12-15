'use client'

import Image from 'next/image'
import { useSearchParams } from 'next/navigation'
import { Logo } from '@avdan/ui'

interface AuthCardProps {
  title: string
  subtitle?: React.ReactNode
  children: React.ReactNode
}

/**
 * The customer sign-in frame (Handoff 03 .auth). Wider than 700px: a photo panel beside the form.
 * At 700px and below: one card with the photo as a short header behind the heading, so the first
 * field sits just under the introduction. The photo is decorative; the heading stays real text.
 */
export function AuthCard({ title, subtitle, children }: AuthCardProps) {
  const expired = useSearchParams().get('session') === 'expired'
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-6 max-[700px]:items-start max-[700px]:px-3 max-[700px]:py-3">
      <div className="grid w-full max-w-[1040px] overflow-hidden rounded-3xl border border-border shadow-[0_18px_55px_rgba(22,52,112,0.06)] min-[701px]:grid-cols-[0.9fr_1.1fr] max-[700px]:max-w-[505px] max-[700px]:rounded-[19px]">
        <aside className="relative isolate hidden min-h-[490px] overflow-hidden bg-[#301004] px-9 py-[46px] text-white min-[701px]:block">
          <Image src="/banners/fashion.webp" alt="" fill sizes="520px" priority className="-z-10 object-cover object-right opacity-90" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-[#230b01]/80 via-[#301003]/40 to-transparent" />
          <h2 className="text-[clamp(2rem,3.2vw,3.2rem)] font-bold leading-[1.05] tracking-[-0.03em]">
            Everything you need, <em className="not-italic text-[#ffb52e]">delivered.</em>
          </h2>
          <p className="mt-4 max-w-xs">From trusted local stores to your door, with one payment across stores.</p>
        </aside>

        <section className="flex flex-col justify-center gap-3.5 p-[clamp(28px,4vw,60px)] max-[700px]:gap-3 max-[700px]:px-[clamp(16px,4.8vw,24px)] max-[700px]:pb-[18px] max-[700px]:pt-0">
          <Logo href="/" size="md" className="mb-3 max-[700px]:hidden" />
          <div className="relative isolate flex items-center overflow-hidden bg-[#321307] max-[700px]:-mx-[clamp(16px,4.8vw,24px)] max-[700px]:mb-1 max-[700px]:min-h-[clamp(104px,30vw,158px)] max-[700px]:px-[clamp(16px,4.8vw,24px)] max-[700px]:py-[15px] min-[701px]:bg-transparent">
            <Image src="/banners/fashion.webp" alt="" fill sizes="505px" className="-z-20 hidden object-cover object-right max-[700px]:block" />
            <div aria-hidden className="absolute inset-0 -z-10 hidden bg-[linear-gradient(90deg,rgba(35,11,1,0.85)_0%,rgba(48,16,3,0.73)_32%,rgba(52,22,5,0.44)_48%,transparent_65%)] max-[700px]:block" />
            <h1 className="font-display text-2xl font-bold text-foreground max-[700px]:w-1/2 max-[700px]:text-[clamp(1.32rem,6.1vw,1.72rem)] max-[700px]:leading-[1.11] max-[700px]:text-white max-[700px]:[text-wrap:balance] max-[380px]:[overflow-wrap:anywhere]">
              <span aria-hidden className="mb-2.5 hidden h-[3px] w-7 rounded bg-[#ffb52e] max-[700px]:block" />
              {title}
            </h1>
          </div>
          {expired && (
            <p role="status" className="rounded-xl bg-warning-muted px-3 py-2.5 text-sm font-bold text-warning">
              Your session ended. Please sign in again to continue.
            </p>
          )}
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
          {children}
        </section>
      </div>
    </div>
  )
}
