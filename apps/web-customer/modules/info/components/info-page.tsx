import Link from 'next/link'
import { Mail, Phone } from 'lucide-react'
import { CONTACT_EMAILS } from '@avdan/types'

import { ROUTES } from '@/config/routes'

export const CARE_LINE = '020 1330 0269'

interface Faq {
  question: string
  answer: string
}

interface InfoPageProps {
  title: string
  intro: string
  faqs: Faq[]
}

/** Shared layout for the Help Centre and Delivery information pages (Handoff 03, section 24). */
export function InfoPage({ title, intro, faqs }: InfoPageProps) {
  return (
    <div className="mx-auto w-full max-w-5xl">
      <h1 className="text-[clamp(1.75rem,3vw,2.5rem)] font-bold tracking-tight text-foreground">{title}</h1>
      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <p className="text-lg text-muted-foreground">{intro}</p>
          <div className="space-y-3">
            {faqs.map((f) => (
              <details key={f.question} className="group rounded-2xl border border-border p-4 open:bg-secondary">
                <summary className="cursor-pointer list-none text-base font-bold text-foreground marker:hidden">
                  {f.question}
                </summary>
                <p className="mt-2 text-muted-foreground">{f.answer}</p>
              </details>
            ))}
          </div>
          <Link href={ROUTES.orders} className="inline-flex min-h-11 items-center font-bold text-info hover:underline">
            My orders
          </Link>
        </div>

        <aside className="h-fit space-y-3 rounded-2xl border border-border p-5">
          <h2 className="text-xl font-bold text-foreground">Customer care</h2>
          <a
            href={`mailto:${CONTACT_EMAILS.customer}`}
            className="flex min-h-11 items-center gap-2 font-bold text-info hover:underline"
          >
            <Mail className="h-[18px] w-[18px]" /> {CONTACT_EMAILS.customer}
          </a>
          <a
            href={`tel:${CARE_LINE.replace(/\s/g, '')}`}
            className="flex min-h-11 items-center gap-2 font-bold text-info hover:underline"
          >
            <Phone className="h-[18px] w-[18px]" /> {CARE_LINE}
          </a>
          <Link
            href={ROUTES.products}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-[11px] border border-border font-bold text-foreground transition-colors hover:bg-accent"
          >
            Browse products
          </Link>
        </aside>
      </div>
    </div>
  )
}
