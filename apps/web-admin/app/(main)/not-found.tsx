import { DeadEnd } from '@/components/common/dead-end'
import { PageWrapper } from '@/components/layout/page-wrapper'

export default function NotFound() {
  return (
    <PageWrapper>
      <DeadEnd
        title="Page not found"
        description="404 · The page may have moved."
        art="search"
        heading="This page isn’t available"
        message="Return to the dashboard or choose another page from the menu."
      />
    </PageWrapper>
  )
}
