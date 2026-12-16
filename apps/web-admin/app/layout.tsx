import type { Metadata } from 'next'
import localFont from 'next/font/local'
import { cookies } from 'next/headers'

import { Providers } from './providers'
import type { User } from '@/modules/auth/services/auth.service'
import '@/styles/globals.css'

// DM Sans 400/700 plus a naira-only face (U+20A6) so the ₦ sign always renders.
const dmSans = localFont({
  src: [
    { path: '../../../packages/ui/src/fonts/dm-400.woff', weight: '400', style: 'normal' },
    { path: '../../../packages/ui/src/fonts/dm-700.woff', weight: '700', style: 'normal' },
  ],
  variable: '--font-dm',
  display: 'swap',
})

const naira = localFont({
  src: [
    { path: '../../../packages/ui/src/fonts/naira-400.woff', weight: '400', style: 'normal' },
    { path: '../../../packages/ui/src/fonts/naira-700.woff', weight: '700', style: 'normal' },
  ],
  variable: '--font-naira',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'AVDAN Admin',
  description: 'AVDAN platform administration',
}

async function getSessionUser(): Promise<User | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get('avdan_token')?.value
  if (!token) return null

  try {
    const res = await fetch(`${process.env.API_INTERNAL_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    if (!res.ok) return null
    return res.json() as Promise<User>
  } catch {
    return null
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser()

  return (
    <html lang="en" className={`${dmSans.variable} ${naira.variable}`} suppressHydrationWarning>
      <body>
        <Providers user={user}>{children}</Providers>
      </body>
    </html>
  )
}
