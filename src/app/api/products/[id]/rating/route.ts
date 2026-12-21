import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import { requireUser, serverErrorResponse } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

const RATER_COOKIE = 'shri_rater'

interface ProductRatingDoc {
  productId: number
  raterKey: string
  rating: number
  updatedAt: Date
}

function parseProductId(raw: string): number | null {
  const n = Number.parseInt(raw, 10)
  return Number.isInteger(n) && n > 0 ? n : null
}

function cookieValue(req: Request, name: string): string | null {
  const header = req.headers.get('cookie')
  if (!header) return null
  for (const pair of header.split(';')) {
    const idx = pair.indexOf('=')
    if (idx === -1) continue
    if (pair.slice(0, idx).trim() === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim()) || null
    }
  }
  return null
}

async function resolveRaterKey(req: Request): Promise<{ raterKey: string; newCookieId?: string }> {
  try {
    const user = await requireUser(req)
    if (user) return { raterKey: `user:${user.uid}` }
  } catch {
    // Fall back to guest cookie if session token is missing/expired
  }
  const existing = cookieValue(req, RATER_COOKIE)
  if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
    return { raterKey: `guest:${existing}` }
  }
  const fresh = randomUUID()
  return { raterKey: `guest:${fresh}`, newCookieId: fresh }
}

async function getProductRatingSummary(productId: number, raterKey: string | null) {
  const db = await getDb()
  const ratingsCol = db.collection<ProductRatingDoc>('product_ratings')
  const productsCol = db.collection<{ _id: number; rating?: number; ratingCount?: number }>('products')

  const [agg, userDoc, productDoc] = await Promise.all([
    ratingsCol
      .aggregate<{ _id: null; avg: number; count: number }>([
        { $match: { productId } },
        { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
      ])
      .toArray(),
    raterKey ? ratingsCol.findOne({ productId, raterKey }, { projection: { rating: 1 } }) : null,
    productsCol.findOne({ _id: productId }, { projection: { rating: 1, ratingCount: 1 } }),
  ])

  const count = agg[0]?.count ?? 0
  const avg = count > 0 ? Math.round(agg[0].avg * 10) / 10 : (productDoc?.rating ?? 0)

  return {
    rating: avg,
    ratingCount: count,
    userRating: userDoc?.rating ?? null,
  }
}

// GET /api/products/[id]/rating → live average rating, count, and current user's rating
export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  if (!isMongoConfigured) {
    return NextResponse.json({ ok: false, error: 'Database not configured.' }, { status: 503 })
  }
  const { id } = await context.params
  const productId = parseProductId(id)
  if (!productId) {
    return NextResponse.json({ ok: false, error: 'Invalid product id.' }, { status: 400 })
  }

  try {
    let raterKey: string | null = null
    try {
      const user = await requireUser(req)
      if (user) raterKey = `user:${user.uid}`
    } catch {
      /* ignore invalid token */
    }
    if (!raterKey) {
      const guest = cookieValue(req, RATER_COOKIE)
      if (guest) raterKey = `guest:${guest}`
    }

    const summary = await getProductRatingSummary(productId, raterKey)
    return NextResponse.json({ ok: true, ...summary })
  } catch (e) {
    return serverErrorResponse(e, 'api/products/[id]/rating GET')
  }
}

// POST /api/products/[id]/rating  body = { rating: 1..5 }
export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  if (!isMongoConfigured) {
    return NextResponse.json({ ok: false, error: 'Database not configured.' }, { status: 503 })
  }
  const { id } = await context.params
  const productId = parseProductId(id)
  if (!productId) {
    return NextResponse.json({ ok: false, error: 'Invalid product id.' }, { status: 400 })
  }

  let body: { rating?: unknown }
  try {
    body = (await req.json()) as { rating?: unknown }
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 })
  }

  const rating = typeof body.rating === 'number' ? body.rating : Number(body.rating)
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return NextResponse.json({ ok: false, error: 'Rating must be an integer between 1 and 5.' }, { status: 400 })
  }

  try {
    const db = await getDb()
    const ratingsCol = db.collection<ProductRatingDoc>('product_ratings')
    await ratingsCol.createIndex({ productId: 1, raterKey: 1 }, { unique: true })

    const { raterKey, newCookieId } = await resolveRaterKey(req)
    await ratingsCol.updateOne(
      { productId, raterKey },
      { $set: { productId, raterKey, rating, updatedAt: new Date() } },
      { upsert: true },
    )

    const summary = await getProductRatingSummary(productId, raterKey)

    // Persist the updated aggregate rating on the product document so all catalog views stay in sync.
    await db.collection<{ _id: number }>('products').updateOne(
      { _id: productId },
      { $set: { rating: summary.rating, ratingCount: summary.ratingCount } },
    )

    const res = NextResponse.json({ ok: true, ...summary })
    if (newCookieId) {
      const proto = (req.headers.get('x-forwarded-proto') || '').split(',')[0].trim()
      res.cookies.set(RATER_COOKIE, newCookieId, {
        httpOnly: true,
        sameSite: 'lax',
        secure: proto === 'https',
        path: '/',
        maxAge: 60 * 60 * 24 * 365,
      })
    }
    return res
  } catch (e) {
    return serverErrorResponse(e, 'api/products/[id]/rating POST')
  }
}
