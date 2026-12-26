import { NextResponse, type NextRequest } from 'next/server'
import { isAdminEmail, SESSION_COOKIE, verifyToken } from '@/lib/auth-core'

const PRIVATE_HOST =
  /^(localhost|127\.0\.0\.1|\[::1\]|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|[^:/]+\.local)(:\d+)?$/i

const isUnder = (pathname: string, root: string) => pathname === root || pathname.startsWith(`${root}/`)

// The store is reached through a Cloudflare Tunnel, which passes the visitor's
// scheme and hostname in X-Forwarded-Proto / X-Forwarded-Host. A request that
// arrived over plain HTTP is upgraded here, so sign-in and session cookies are
// never sent in the clear. Local access (http://localhost:3000) is left alone.
//
// The redirects below only save a visitor from an empty page; every API route
// checks the session itself.
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl

  if (request.headers.get('x-forwarded-proto') === 'http') {
    const host = (request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? '')
      .split(',')[0]
      .trim()
    if (/^[a-z0-9.-]+(:\d+)?$/i.test(host) && !PRIVATE_HOST.test(host)) {
      return NextResponse.redirect(`https://${host}${pathname}${search}`, 308)
    }
  }

  const adminArea = isUnder(pathname, '/admin') || isUnder(pathname, '/analytics')
  if (!adminArea && !isUnder(pathname, '/dashboard')) return NextResponse.next()

  const token = request.cookies.get(SESSION_COOKIE)?.value
  const claims = token ? verifyToken(token) : null
  const isAdmin = claims?.role === 'admin' && isAdminEmail(claims.email)
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url))

  if (!adminArea) return isAdmin ? to('/admin') : NextResponse.next()
  if (pathname === '/admin/login') return to(isAdmin ? '/admin' : '/login?next=/admin')
  if (isAdmin) return NextResponse.next()
  if (claims) return to('/dashboard?access=denied')
  return to(`/login?next=${encodeURIComponent(`${pathname}${search}`)}`)
}

export const config = {
  // Pages and API routes only. Files in public/ and build output carry no
  // session and are requested from pages that were already upgraded to HTTPS.
  matcher: [
    '/((?!_next/static|_next/image|images/|videos/|audio/|assets/|fonts/|uploads/|wish-willow/|[^/]+\\.(?:ico|png|jpg|svg|txt|xml|webmanifest)$).*)',
  ],
}
