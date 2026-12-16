import { PageHeader, StateView, type StateArt } from '@avdan/ui'
import { ROUTES } from '@/config/routes'

/** A page that cannot be shown (403, 404), with one way back. */
export function DeadEnd({
  title,
  description,
  art,
  heading,
  message,
  back = { label: 'Back to Dashboard', href: ROUTES.home },
}: {
  title: string
  description: string
  art: StateArt
  heading: string
  message: string
  back?: { label: string; href: string }
}) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <StateView art={art} title={heading} message={message} action={back} />
    </>
  )
}
