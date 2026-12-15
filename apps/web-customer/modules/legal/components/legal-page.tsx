import type { ReactNode } from 'react'
import { LEGAL_DOCS, legalSlug, parseLegalInline, type LegalBlock, type LegalDocKey } from '@avdan/types'
import { Crumbs, PageHead } from '@/components/common/page-head'
import { ROUTES } from '@/config/routes'

/** Renders the shared inline markup (**bold**, *italic*, [label](url)) from @avdan/types. */
function Inline({ text }: { text: string }) {
  return (
    <>
      {parseLegalInline(text).map((seg, i) => {
        if (seg.kind === 'bold') return <strong key={i}>{seg.text}</strong>
        if (seg.kind === 'italic') return <em key={i}>{seg.text}</em>
        if (seg.kind === 'link') return <a key={i} href={seg.href}>{seg.text}</a>
        return <span key={i}>{seg.text}</span>
      })}
    </>
  )
}

function Blocks({ blocks }: { blocks: LegalBlock[] }): ReactNode {
  return blocks.map((b, i) =>
    b.type === 'p' ? (
      <p key={i}><Inline text={b.text} /></p>
    ) : (
      <ul key={i}>
        {b.items.map((item, j) => (
          <li key={j}><Inline text={item} /></li>
        ))}
      </ul>
    ),
  )
}

const slug = legalSlug

/**
 * The policy layout (Handoff 03 .legal): a numbered table of contents beside the text. On phones
 * the contents sit above the text as a compact list. Shared by privacy, terms and account deletion.
 */
export function LegalPage({ doc }: { doc: LegalDocKey }) {
  const { updated, documents } = LEGAL_DOCS
  const { title, intro, sections } = documents[doc]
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
          <div className="text-[1.05rem] text-foreground"><Blocks blocks={intro} /></div>
          {sections.map((s, i) => (
            <section key={s.heading} id={slug(s.heading)} className="scroll-mt-28 space-y-2">
              <h2 className="text-[1.3rem] font-bold tracking-[-0.02em] text-foreground">
                {i + 1}. {s.heading}
              </h2>
              <div className="space-y-2 [&_a]:font-bold [&_a]:text-info [&_a]:underline [&_li]:ml-5 [&_li]:list-disc"><Blocks blocks={s.body} /></div>
            </section>
          ))}
        </article>
      </div>
    </div>
  )
}
