'use client'

import { BrandMark, ThemeToggle, authPhotoUrl } from '@avdan/ui'
import { CONTACT_EMAILS } from '@avdan/types'

/** Agent access: the approved photograph beside one form column; on phones a short strip of it
 *  above the form. The photograph is decorative and the logo stays separate from it. */
export function AuthFrame({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-card sm:grid sm:grid-cols-2">
      <aside className="relative flex items-end overflow-hidden bg-[#10285e] max-sm:h-[165px] max-sm:shrink-0 sm:p-7 lg:p-12">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={authPhotoUrl} alt="" className="absolute inset-0 h-full w-full object-cover object-[80%_center] max-sm:object-[center_36%]" />
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(16,40,94,0.06)_25%,rgba(13,30,71,0.91)_100%)] max-sm:bg-[linear-gradient(0deg,rgba(16,40,94,0.2),transparent)]" />
        <div className="relative max-w-[470px] text-white max-sm:hidden">
          <p className="text-[clamp(1.8rem,3vw,2.4rem)] font-bold leading-[1.1] tracking-[-0.03em]">
            Every parcel.
            <br />
            Checked with care.
          </p>
          <p className="mt-3.5 text-base text-[#e4edff]">Secure receiving and quality assurance for AVDAN marketplace orders.</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col px-5 py-4 sm:px-7 lg:px-9 lg:py-6">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandMark />
            <span className="leading-snug">
              <strong className="block text-base">Agent Hub</strong>
              <span className="block text-xs text-muted-foreground">Operations portal</span>
            </span>
          </div>
          <ThemeToggle className="h-11 w-11" />
        </header>
        <main className="mx-auto my-auto w-full max-w-[415px] py-7">
          <h1 className="text-[clamp(1.75rem,3vw,2rem)] font-bold leading-tight tracking-[-0.02em]">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>}
          {/* The shared sign-in pieces get the redesign's 44px+ targets here. */}
          <div className="mt-5 space-y-4 [&_button[type=submit]]:min-h-12 [&_button[type=submit]]:font-bold [&_input]:min-h-11">
            {children}
          </div>
        </main>
        <footer className="text-center text-xs text-muted-foreground">
          <a href={`mailto:${CONTACT_EMAILS.business}`} className="inline-flex min-h-11 items-center px-2 text-info hover:underline">
            {CONTACT_EMAILS.business}
          </a>
        </footer>
      </div>
    </div>
  )
}
