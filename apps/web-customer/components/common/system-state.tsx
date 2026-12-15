import Link from 'next/link'
import type { ReactNode } from 'react'

/** A full-page notice (Handoff 03 .result): tinted icon, a title, one plain sentence, up to two actions. */
export function SystemState({
  icon,
  title,
  message,
  primary,
  secondary,
  tone = 'info',
  children,
}: {
  icon: ReactNode
  title: string
  message: string
  primary?: { label: string; href?: string; onClick?: () => void }
  secondary?: { label: string; href: string }
  tone?: 'info' | 'danger' | 'warning'
  children?: ReactNode
}) {
  const toneCls = { info: 'bg-accent text-info', danger: 'bg-destructive/10 text-destructive', warning: 'bg-warning-muted text-warning' }[tone]
  const btn = 'inline-flex h-[54px] w-full items-center justify-center rounded-xl bg-primary px-6 text-[1.03rem] font-bold text-primary-foreground hover:opacity-90'
  return (
    <div className="mx-auto my-[6vh] max-w-[525px] rounded-[20px] border border-border bg-background p-8 text-center max-sm:my-6 max-sm:p-5">
      <span className={`mx-auto grid h-20 w-20 place-items-center rounded-full ${toneCls}`}>{icon}</span>
      <h1 className="mt-5 text-[clamp(1.7rem,3vw,2.2rem)] font-bold tracking-[-0.03em]">{title}</h1>
      <p className="mx-auto mt-2 max-w-sm text-muted-foreground">{message}</p>
      {children}
      <div className="mt-6 flex flex-col items-center gap-2">
        {primary &&
          (primary.href ? (
            <Link href={primary.href} className={btn}>
              {primary.label}
            </Link>
          ) : (
            <button type="button" onClick={primary.onClick} className={btn}>
              {primary.label}
            </button>
          ))}
        {secondary && (
          <Link href={secondary.href} className="inline-flex min-h-11 items-center font-bold text-info hover:underline hover:underline-offset-4">
            {secondary.label}
          </Link>
        )}
      </div>
    </div>
  )
}
