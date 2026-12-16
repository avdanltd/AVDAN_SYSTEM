import { BrandMark, StateView } from '@avdan/ui'
import { ROUTES } from '@/config/routes'

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col items-center justify-center gap-4 px-4">
      <BrandMark />
      <StateView
        art="search"
        title="Page not found"
        message="404 · This page isn’t available."
        action={{ label: 'Go to the dashboard', href: ROUTES.home }}
        className="w-full"
      />
    </main>
  )
}
