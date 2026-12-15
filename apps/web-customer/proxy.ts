import { type NextRequest, NextResponse } from 'next/server'
import { jwtVerify } from 'jose'

// Fail closed: with no real secret configured (an empty key still "verifies" a token signed with an
// empty key), no token is accepted and every protected page sends the visitor to sign in.
const SECRET_TEXT = process.env.JWT_SECRET ?? ''
const SECRET = SECRET_TEXT.length >= 32 ? new TextEncoder().encode(SECRET_TEXT) : null

function requireSecret(): Uint8Array {
  if (!SECRET) throw new Error('JWT_SECRET is missing or too short')
  return SECRET
}
const API_INTERNAL_URL = process.env.API_INTERNAL_URL ?? 'http://localhost:8000'

// Routes that require a valid session. Everything else is publicly browsable.
const PROTECTED_PATHS = ['/orders', '/checkout', '/profile', '/notifications']

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}

// Sign-in screens. A visitor with a valid session is redirected away from them (set-password stays
// open: it is the emailed invitation link and must work whoever is signed in).
const AUTH_PAGES = ['/login', '/register', '/forgot-password', '/reset-password']

function isAuthPage(pathname: string): boolean {
  return AUTH_PAGES.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl

  // Proxy /api/* → FastAPI backend (always, auth header injected if token present)
  if (pathname.startsWith('/api/')) {
    const backendPath = pathname.replace('/api', '')
    const url = `${API_INTERNAL_URL}${backendPath}${request.nextUrl.search}`

    const token = request.cookies.get('avdan_token')?.value
    const headers = new Headers(request.headers)
    headers.delete('x-user-id')
    headers.delete('x-user-role')
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }

    return NextResponse.rewrite(url, { request: { headers } })
  }

  // Signed-in visitors have no business on the sign-in screens: send them to where they were going.
  if (isAuthPage(pathname)) {
    const existing = request.cookies.get('avdan_token')?.value
    if (existing) {
      try {
        const { payload } = await jwtVerify(existing, requireSecret())
        const role = String(payload.role ?? '')
        if (role === 'customer') {
          const from = request.nextUrl.searchParams.get('from')
          const target = from && from.startsWith('/') && !from.startsWith('//') ? from : '/'
          return NextResponse.redirect(new URL(target, request.url))
        }
      } catch {
        // Expired or invalid token: fall through and show the sign-in screen.
      }
    }
    return NextResponse.next()
  }

  // Public routes — no auth required (home, vendor pages, etc.)
  if (!isProtectedPath(pathname)) {
    return NextResponse.next()
  }

  // Auth gate — only runs for protected routes
  const token = request.cookies.get('avdan_token')?.value

  if (!token) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('from', pathname)
    return NextResponse.redirect(loginUrl)
  }

  try {
    const { payload } = await jwtVerify(token, requireSecret())

    const response = NextResponse.next()
    response.headers.set('x-user-id', String(payload.sub ?? ''))
    response.headers.set('x-user-role', String(payload.role ?? ''))
    return response
  } catch {
    // Token invalid or expired — attempt silent refresh
    const refreshToken = request.cookies.get('avdan_refresh_token')?.value
    if (refreshToken) {
      try {
        const refreshResponse = await fetch(`${API_INTERNAL_URL}/auth/refresh`, {
          method: 'POST',
          headers: { Cookie: `avdan_refresh_token=${refreshToken}` },
        })
        if (refreshResponse.ok) {
          const setCookies = refreshResponse.headers.getSetCookie()
          const response = NextResponse.next()
          for (const cookie of setCookies) {
            response.headers.append('Set-Cookie', cookie)
          }
          return response
        }
      } catch {
        // Refresh failed — fall through to redirect
      }
    }

    const loginUrl = new URL('/login', request.url)
    // The session ended (an expired token that could not be refreshed): the login page says so.
    loginUrl.searchParams.set('session', 'expired')
    const response = NextResponse.redirect(loginUrl)
    response.cookies.delete('avdan_token')
    response.cookies.delete('avdan_refresh_token')
    return response
  }
}

export const config = {
  matcher: ['/((?!set-password|maintenance|_next|favicon).*)'],
}
