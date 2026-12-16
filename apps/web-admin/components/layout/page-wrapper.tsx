import { cn } from '@avdan/ui'

/** Standard page padding and rhythm inside the shell (which already caps the width at 1376px). */
export function PageWrapper({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-[18px] px-7 pt-6 max-lg:px-5 max-sm:gap-3.5 max-sm:px-3.5 max-sm:pt-4 [&>[data-page-header]]:mb-0', className)}>
      {children}
    </div>
  )
}
