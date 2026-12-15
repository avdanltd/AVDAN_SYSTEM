import type { ReactNode } from 'react'
import { Crumbs, PageHead } from '@/components/common/page-head'
import { ROUTES } from '@/config/routes'

export interface LegalSection {
  heading: string
  body: ReactNode
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

/**
 * The policy layout (Handoff 03 .legal): a numbered table of contents beside the text. On phones
 * the contents sit above the text as a compact list. Shared by privacy, terms and account deletion.
 */
export function LegalPage({
  title,
  updated,
  intro,
  sections,
}: {
  title: string
  updated: string
  intro: ReactNode
  sections: LegalSection[]
}) {
  return (
    <div>
      <Crumbs items={[{ label: 'Home', href: ROUTES.home }, { label: title }]} />
      <PageHead title={title} intro={`Last updated ${updated}`} />

      <div className="grid gap-8 lg:grid-cols-[220px_1fr] lg:gap-12">
        <nav aria-label="Contents" className="lg:sticky lg:top-28 lg:self-start">
          <b className="mb-2 block text-[0.95rem]">Contents</b>
          <ol className="space-y-0.5 text-[0.92rem]">
            {sections.map((s, i) => (
              <li key={s.heading}>
                <a href={`#${slug(s.heading)}`} className="flex min-h-9 items-center gap-2 rounded-lg px-2 text-muted-foreground hover:bg-secondary hover:text-foreground">
                  <span className="w-5 shrink-0 text-right tabular-nums">{i + 1}.</span>
                  <span>{s.heading}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="max-w-3xl space-y-8 text-[0.97rem] leading-relaxed text-muted-foreground">
          <div className="text-[1.05rem] text-foreground">{intro}</div>
          {sections.map((s, i) => (
            <section key={s.heading} id={slug(s.heading)} className="scroll-mt-28 space-y-2">
              <h2 className="text-[1.3rem] font-bold tracking-[-0.02em] text-foreground">
                {i + 1}. {s.heading}
              </h2>
              <div className="space-y-2 [&_a]:font-bold [&_a]:text-info [&_a]:underline [&_li]:ml-5 [&_li]:list-disc">{s.body}</div>
            </section>
          ))}
        </article>
      </div>
    </div>
  )
}
