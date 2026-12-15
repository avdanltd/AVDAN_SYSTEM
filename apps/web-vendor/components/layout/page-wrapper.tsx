import { cn } from '@avdan/ui'

interface PageWrapperProps {
  children: React.ReactNode
  className?: string
}

/** Kept for existing pages. The shell already supplies the 1376px container and gutters. */
export function PageWrapper({ children, className }: PageWrapperProps) {
  return <div className={cn('mx-auto w-full', className)}>{children}</div>
}
