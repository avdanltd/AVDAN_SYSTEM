import Link from 'next/link'
import type { ComponentProps } from 'react'

import { StatCard as SharedStatCard } from '@avdan/ui'

/** The shared stat card with client-side navigation. */
export function StatCard(props: Omit<ComponentProps<typeof SharedStatCard>, 'linkAs'>) {
  return <SharedStatCard {...props} linkAs={Link} />
}
