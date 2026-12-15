import Link from 'next/link'
import { ChevronRight, Mail, Phone } from 'lucide-react'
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
    <div>
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href={ROUTES.home} className="hover:text-info">Home</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="text-foreground">{title}</span>
      </nav>
      <h1 className="mt-7 text-[clamp(2rem,3.4vw,2.75rem)] font-bold leading-tight tracking-tight text-foreground">
        {title}
      </h1>
      <div className="mt-7 grid items-start gap-8 lg:grid-cols-[1.65fr_1fr]">
        <div className="space-y-4">
          <h2 className="text-[1.25rem] font-bold leading-snug text-foreground">{intro}</h2>
          <div className="space-y-4">
            {faqs.map((f) => (
              <details key={f.question} className="rounded-[20px] border border-border px-6 py-6 open:bg-secondary">
                <summary className="cursor-pointer text-base font-bold text-foreground">{f.question}</summary>
                <p className="mt-3 text-muted-foreground">{f.answer}</p>
              </details>
            ))}
          </div>
          <Link href={ROUTES.orders} className="inline-flex min-h-11 items-center font-bold text-info hover:underline">
            My orders
          </Link>
        </div>

        <aside className="space-y-4 rounded-[20px] border border-border p-7">
          <h2 className="text-[1.25rem] font-bold text-foreground">Customer care</h2>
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
            className="inline-flex min-h-[46px] items-center justify-center rounded-[11px] border border-border px-5 font-bold text-foreground transition-colors hover:bg-accent"
          >
            Browse products
          </Link>
        </aside>
      </div>
    </div>
  )
}
