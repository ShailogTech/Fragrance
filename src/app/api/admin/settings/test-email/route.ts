import { NextResponse } from 'next/server'
import { AuthError, authErrorResponse, readJsonObject, requireAdmin } from '@/lib/server-auth'
import { sendTestEmail } from '@/lib/mailer'

export const dynamic = 'force-dynamic'

// POST /api/admin/settings/test-email  body = { to }
// Verifies the saved SMTP settings by sending a test message (admin only).
export async function POST(req: Request) {
  try {
    await requireAdmin(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  try {
    const body = (await readJsonObject(req)) as { to?: unknown } | null
    const to = typeof body?.to === 'string' ? body.to.trim() : ''
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to)) {
      return NextResponse.json({ ok: false, error: 'Enter one valid recipient email.' }, { status: 400 })
    }
    await sendTestEmail(to)
    return NextResponse.json({ ok: true })
  } catch (e) {
    if (e instanceof AuthError) return authErrorResponse(e)
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 502 })
  }
}
