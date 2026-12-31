import { type NextRequest, NextResponse } from 'next/server'
import { jwtVerify } from 'jose'

import { canOpenPath, landingFor } from '@/config/access'
import { isStaffRole } from '@avdan/types'

// Fail closed: with no real secret configured (an empty key still "verifies" a token signed with an
// empty key), no token is accepted and every protected page sends the visitor to sign in.
const SECRET_TEXT = process.env.JWT_SECRET ?? ''
const SECRET = SECRET_TEXT.length >= 32 ? new TextEncoder().encode(SECRET_TEXT) : null

function requireSecret(): Uint8Array {
  if (!SECRET) throw new Error('JWT_SECRET is missing or too short')
  return SECRET
}
const API_INTERNAL_URL = process.env.API_INTERNAL_URL ?? 'http://localhost:8000'

// Sign-in screens. A visitor with a valid session is redirected away from them (set-password stays
// open: it is the emailed invitation link and must work whoever is signed in).
const AUTH_PAGES = ['/login', '/register', '/forgot-password', '/reset-password']

function isAuthPage(pathname: string): boolean {
  return AUTH_PAGES.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}

/** The branded 403: the address stays, the restricted page is never rendered. */
function forbidden(request: NextRequest): NextResponse {
  return NextResponse.rewrite(new URL('/forbidden', request.url), { status: 403 })
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl

  // Proxy /api/* → FastAPI backend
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
        if (isStaffRole(role)) {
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

  // Auth gate — validate JWT from cookie
  const token = request.cookies.get('avdan_token')?.value

  if (!token) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('from', pathname)
    return NextResponse.redirect(loginUrl)
  }

  try {
    const { payload } = await jwtVerify(token, requireSecret())
    const role = String(payload.role ?? '')

    if (!isStaffRole(role)) {
      const loginUrl = new URL('/login', request.url)
      loginUrl.searchParams.set('error', 'unauthorized')
      const response = NextResponse.redirect(loginUrl)
      response.cookies.delete('avdan_token')
      response.cookies.delete('avdan_refresh_token')
      return response
    }

    // A page the role has no permission for: the home page sends them to the first page they can
    // use; any other address gets the branded 403 (the API refuses the data as well).
    if (!canOpenPath(role, pathname)) {
      return pathname === '/' ? NextResponse.redirect(new URL(landingFor(role), request.url)) : forbidden(request)
    }

    // Attach claims to headers for server components
    const response = NextResponse.next()
    response.headers.set('x-user-id', String(payload.sub ?? ''))
    response.headers.set('x-user-role', role)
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
          let newAccessToken = ''
          for (const cookie of setCookies) {
            if (cookie.includes('avdan_token=')) {
              const match = cookie.match(/avdan_token=([^;]+)/)
              if (match) newAccessToken = match[1]!
            }
          }

          if (newAccessToken) {
            const { payload: newPayload } = await jwtVerify(newAccessToken, requireSecret())
            const role = String(newPayload.role ?? '')
            if (!isStaffRole(role)) {
              const loginUrl = new URL('/login', request.url)
              loginUrl.searchParams.set('error', 'unauthorized')
              const response = NextResponse.redirect(loginUrl)
              response.cookies.delete('avdan_token')
              response.cookies.delete('avdan_refresh_token')
              return response
            }

            const response = canOpenPath(role, pathname)
              ? NextResponse.next()
              : pathname === '/'
                ? NextResponse.redirect(new URL(landingFor(role), request.url))
                : forbidden(request)
            for (const cookie of setCookies) {
              response.headers.append('Set-Cookie', cookie)
            }
            response.headers.set('x-user-id', String(newPayload.sub ?? ''))
            response.headers.set('x-user-role', role)
            return response
          }
        }
      } catch {
        // Refresh failed — fall through to redirect
      }
    }

    // A session was there and could not be renewed: the sign-in screen says so.
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('error', 'expired')
    loginUrl.searchParams.set('from', pathname)
    const response = NextResponse.redirect(loginUrl)
    response.cookies.delete('avdan_token')
    response.cookies.delete('avdan_refresh_token')
    return response
  }
}

export const config = {
  // /api/* is listed on its own so that uploaded files (evidence photos ending .jpg, .png) are
  // still forwarded to the API; the extension exclusion is only for this app's own static files.
  matcher: [
    '/api/:path*',
    '/((?!set-password|_next|favicon|.*\\.(?:png|jpg|jpeg|svg|gif|webp|ico)$).*)',
  ],
}
