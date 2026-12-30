import type { Metadata } from 'next'

import { SupportPage } from '@/modules/support/components/support-page'

export const metadata: Metadata = { title: 'Support chat | AVDAN' }

export default function Page() {
  return <SupportPage />
}
