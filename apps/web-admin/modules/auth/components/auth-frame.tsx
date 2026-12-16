'use client'

import { BrandMark, ThemeToggle } from '@avdan/ui'

/** Staff access frame: brand panel beside one form column; the panel leaves below 730px. */
export function AuthFrame({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-card min-[731px]:grid-cols-2">
      <aside className="relative flex flex-col justify-between overflow-hidden bg-[#102c70] p-8 text-white max-[730px]:hidden lg:p-12">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-44 -top-40 h-[470px] w-[470px] rounded-full border border-white/20 shadow-[0_0_0_40px_rgb(255_255_255/0.035),0_0_0_80px_rgb(255_255_255/0.03),0_0_0_120px_rgb(255_255_255/0.025)]"
        />
        <div className="relative flex items-center gap-4">
          <span className="rounded-xl bg-white px-3 py-2">
            <BrandMark />
          </span>
          <span className="text-sm font-bold">Admin workspace</span>
        </div>
        <div className="relative max-w-md">
          <p className="text-[clamp(2rem,3.4vw,2.8rem)] font-bold leading-[1.12] tracking-[-0.03em]">
            Manage your marketplace with confidence.
          </p>
          <p className="mt-4 text-[15px] text-[#dfe5ef]">One secure workspace for commerce, fulfilment and platform operations.</p>
          <div aria-hidden className="mt-7 h-[5px] w-16 rounded-full bg-[#ffb52e]" />
        </div>
        <p className="relative text-xs text-[#dfe5ef]">AVDAN · Operations</p>
      </aside>

      <main className="flex flex-col justify-center px-6 py-8 max-[730px]:justify-start">
        <div className="mx-auto w-full max-w-[430px]">
          <div className="mb-6 flex items-center justify-between max-[730px]:border-b max-[730px]:border-border max-[730px]:pb-3">
            <BrandMark />
            <ThemeToggle className="h-11 w-11" />
          </div>
          <h1 className="text-[clamp(1.8rem,3vw,2rem)] font-bold leading-tight tracking-[-0.02em]">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>}
          {/* The shared sign-in pieces get the redesign's 44px+ targets here. */}
          <div className="mt-5 space-y-4 [&_button[type=submit]]:min-h-12 [&_button[type=submit]]:font-bold [&_input]:min-h-11">
            {children}
          </div>
        </div>
      </main>
    </div>
  )
}
