import { NextResponse, type NextRequest } from 'next/server'
import { ADMIN_EMAILS, SESSION_COOKIE, verifyToken } from '@/lib/auth-core'

// The store is reached through a Cloudflare Tunnel, which passes the visitor's
// scheme and hostname in X-Forwarded-Proto / X-Forwarded-Host. A request that
// arrived over plain HTTP is upgraded here, so sign-in and session cookies are
// never sent in the clear. Local access (http://localhost:3000) is left alone.
export function proxy(request: NextRequest) {
  if (request.headers.get('x-forwarded-proto') === 'http') {
    const host = (request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? '')
      .split(',')[0]
      .trim()
    if (
      host &&
      !/^(localhost|127\.0\.0\.1|\[::1\]|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|[^:/]+\.local)(:\d+)?$/i.test(
        host,
      )
    ) {
      const { pathname, search } = new URL(request.url)
      return NextResponse.redirect(`https://${host}${pathname}${search}`, 308)
    }
  }

  const { pathname, search } = request.nextUrl
  if (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/analytics' ||
    pathname.startsWith('/analytics/')
  ) {
    const token = request.cookies.get(SESSION_COOKIE)?.value
    const claims = token ? verifyToken(token) : null
    const isAdmin =
      Boolean(claims) &&
      claims!.role === 'admin' &&
      ADMIN_EMAILS.has(claims!.email.toLowerCase())

    if (pathname === '/admin/login') {
      return NextResponse.redirect(new URL(isAdmin ? '/admin' : '/login?next=/admin', request.url))
    }

    if (!isAdmin) {
      if (claims) {
        return NextResponse.redirect(new URL('/dashboard?access=denied', request.url))
      }
      const loginUrl = new URL('/login', request.url)
      loginUrl.searchParams.set('next', `${pathname}${search}`)
      return NextResponse.redirect(loginUrl)
    }
  }

  if (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) {
    const token = request.cookies.get(SESSION_COOKIE)?.value
    const claims = token ? verifyToken(token) : null
    const isAdmin =
      Boolean(claims) &&
      claims!.role === 'admin' &&
      ADMIN_EMAILS.has(claims!.email.toLowerCase())
    if (isAdmin) {
      return NextResponse.redirect(new URL('/admin', request.url))
    }
  }

  return NextResponse.next()
}

export const config = {
  // Public static files are harmless over HTTP; everything else is handled here.
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}

export default proxy
