import { NextResponse } from 'next/server'
import { assertSameOrigin, authErrorResponse, clearSessionCookie, revokeSession } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

// POST /api/auth/logout → ends this session on the server and clears the cookie.
export async function POST(req: Request) {
  try {
    assertSameOrigin(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  // The browser must lose its cookie even when the database is unreachable.
  await revokeSession(req).catch((e: Error) => console.error('[auth] session was not revoked:', e.message))
  return clearSessionCookie(NextResponse.json({ ok: true }))
}
