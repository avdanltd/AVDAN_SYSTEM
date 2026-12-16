import { DeadEnd } from '@/components/common/dead-end'
import { PageWrapper } from '@/components/layout/page-wrapper'

export const metadata = { title: 'Access restricted — AVDAN Admin' }

export default function Page() {
  return (
    <PageWrapper>
      <DeadEnd
        title="Access restricted"
        description="403 · This page requires administrator access."
        art="lock"
        heading="You don’t have permission"
        message="Your account cannot open this area. Ask an administrator if you need something from it."
      />
    </PageWrapper>
  )
}
