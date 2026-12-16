import { notFound } from 'next/navigation'

/** Unknown addresses get the 404 inside the signed-in shell. */
export default function Page() {
  notFound()
}
