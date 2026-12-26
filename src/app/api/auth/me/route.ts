import { NextResponse } from 'next/server'
import { authErrorResponse, requireUserStrict } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

// GET /api/auth/me → { ok, session: { email, name, role } }, or 401 when the
// session is missing, expired or revoked.
export async function GET(req: Request) {
  try {
    const { email, name, isAdmin } = await requireUserStrict(req)
    return NextResponse.json(
      { ok: true, session: { email, name, role: isAdmin ? 'admin' : 'customer' } },
      { headers: { 'Cache-Control': 'private, no-store' } },
    )
  } catch (e) {
    return authErrorResponse(e)
  }
}
