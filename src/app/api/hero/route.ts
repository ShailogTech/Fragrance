import { NextResponse } from 'next/server'
import { getPublishedHero } from '@/lib/hero'
import { serverErrorResponse } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'
export const revalidate = 0

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' }

// GET /api/hero -> the currently published homepage hero configuration.
// This endpoint is read-only and public; writes only exist under /api/admin/hero.
export async function GET() {
  try {
    const hero = await getPublishedHero()
    return NextResponse.json({ ok: true, hero }, { headers: NO_STORE_HEADERS })
  } catch (e) {
    return serverErrorResponse(e, 'api/hero')
  }
}
