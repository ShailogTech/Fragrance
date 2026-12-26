import { NextResponse } from 'next/server'
import { assertSameOrigin, authErrorResponse, clearSessionCookie } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

// POST /api/auth/logout → clears the session cookie.
export async function POST(req: Request) {
  try {
    assertSameOrigin(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  return clearSessionCookie(NextResponse.json({ ok: true }))
}
