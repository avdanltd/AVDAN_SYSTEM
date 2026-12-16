import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="-mb-3 inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-bold text-info hover:underline">
      <ArrowLeft className="h-4 w-4" aria-hidden /> {label}
    </Link>
  )
}
