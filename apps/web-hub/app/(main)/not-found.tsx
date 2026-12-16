import { PageBody, PageHeader, StateView } from '@avdan/ui'
import { ROUTES } from '@/config/routes'

export default function NotFound() {
  return (
    <PageBody>
      <PageHeader title="Page not found" description="404 · The page may have moved." />
      <StateView
        art="search"
        title="This page isn’t available"
        message="Return to the dashboard or choose another page from the menu."
        action={{ label: 'Back to Dashboard', href: ROUTES.home }}
      />
    </PageBody>
  )
}
