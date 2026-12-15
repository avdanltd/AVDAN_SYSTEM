import { AppShell } from '@/components/layout/app-shell'

/** Sign in, sign up and password recovery sit inside the normal site frame: header, logo and footer stay reachable. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <AppShell fullWidth>{children}</AppShell>
}
