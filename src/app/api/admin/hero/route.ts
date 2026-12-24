import { revalidatePath } from 'next/cache'
import { NextResponse } from 'next/server'
import { isMongoConfigured } from '@/lib/mongodb'
import { getHeroAdminRecord, HeroValidationError, publishHero, saveHeroDraft } from '@/lib/hero'
import { authErrorResponse, requireAdmin, serverErrorResponse } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' }

function notConfigured() {
  return NextResponse.json(
    { ok: false, error: 'MONGODB_URI not set on the server.' },
    { status: 503, headers: NO_STORE_HEADERS },
  )
}

// GET /api/admin/hero -> { draft, published, hasUnpublishedChanges, timestamps }
export async function GET(req: Request) {
  try {
    await requireAdmin(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()
  try {
    const hero = await getHeroAdminRecord()
    return NextResponse.json({ ok: true, hero }, { headers: NO_STORE_HEADERS })
  } catch (e) {
    return serverErrorResponse(e, 'api/admin/hero')
  }
}

// PUT /api/admin/hero
//   body: { action: 'save-draft', config: HeroConfig }
//      or { action: 'publish', config: HeroConfig }
//
// save-draft never changes the live homepage. publish validates the complete
// configuration, stores it as both draft and published, and revalidates `/`.
export async function PUT(req: Request) {
  let admin
  try {
    admin = await requireAdmin(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()

  let body: { action?: unknown; config?: unknown }
  try {
    body = (await req.json()) as { action?: unknown; config?: unknown }
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 })
  }

  const action = body?.action
  if (action !== 'save-draft' && action !== 'publish') {
    return NextResponse.json(
      { ok: false, error: 'action must be "save-draft" or "publish".' },
      { status: 400 },
    )
  }

  try {
    if (action === 'save-draft') {
      const hero = await saveHeroDraft(body.config, admin.email)
      return NextResponse.json({ ok: true, hero }, { headers: NO_STORE_HEADERS })
    }

    const hero = await publishHero(body.config, admin.email)
    // The homepage renders dynamically from MongoDB, so every new request sees
    // this immediately; revalidatePath additionally clears any cached route or
    // client router entries for `/` without requiring a redeploy.
    try {
      revalidatePath('/')
    } catch (e) {
      console.error('[hero] revalidatePath("/") failed after publish:', e)
    }
    return NextResponse.json({ ok: true, hero }, { headers: NO_STORE_HEADERS })
  } catch (e) {
    if (e instanceof HeroValidationError) {
      return NextResponse.json(
        { ok: false, error: e.message, errors: e.errors },
        { status: 400, headers: NO_STORE_HEADERS },
      )
    }
    return serverErrorResponse(e, 'api/admin/hero')
  }
}
