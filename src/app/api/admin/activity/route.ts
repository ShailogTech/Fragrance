import { NextResponse } from 'next/server'
import { listRecentActivity } from '@/lib/activity-log'
import { isMongoConfigured } from '@/lib/mongodb'
import { authErrorResponse, requireAdmin, serverErrorResponse } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

// GET /api/admin/activity?limit=6 → newest store events (admin only).
export async function GET(req: Request) {
  try {
    await requireAdmin(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) {
    return NextResponse.json({ ok: false, error: 'The store database is not configured.' }, { status: 503 })
  }
  try {
    const requested = Number.parseInt(new URL(req.url).searchParams.get('limit') ?? '', 10)
    const limit = Math.min(50, Math.max(1, requested || 10))
    return NextResponse.json({ ok: true, items: await listRecentActivity(limit) })
  } catch (e) {
    return serverErrorResponse(e, 'api/admin/activity')
  }
}
