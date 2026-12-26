import { NextResponse } from 'next/server'
import type { Collection, Db } from 'mongodb'
import { invalidateCatalog } from '@/lib/catalog-server'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import {
  AuthError,
  authErrorResponse,
  readJsonObject,
  requireUser,
  requireUserStrict,
  type VerifiedUser,
} from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

interface ProductRatingDoc {
  productId: number
  raterKey: string // `user:<uid>`
  rating: number
  // Set only here, after a delivered order was found. Ratings from the time
  // when anyone could submit one lack it and are never counted.
  verified?: boolean
  status?: 'approved' | 'hidden'
  updatedAt: Date
}

type Context = { params: Promise<{ id: string }> }

function notConfigured() {
  return NextResponse.json({ ok: false, error: 'Ratings are temporarily unavailable.' }, { status: 503 })
}

async function productIdFrom({ params }: Context): Promise<number> {
  const { id } = await params
  if (!/^[1-9]\d{0,8}$/.test(id)) throw new AuthError(400, 'Invalid product id.')
  return Number(id)
}

const ratingsOf = (db: Db) => db.collection<ProductRatingDoc>('product_ratings')

/** Average of real customer ratings; null when there are none. */
async function summarize(col: Collection<ProductRatingDoc>, productId: number) {
  const [agg] = await col
    .aggregate<{ avg: number; count: number }>([
      { $match: { productId, verified: true, status: { $ne: 'hidden' } } },
      { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ])
    .toArray()
  return { rating: agg ? Math.round(agg.avg * 10) / 10 : null, ratingCount: agg?.count ?? 0 }
}

async function hasReceived(db: Db, uid: string, productId: number): Promise<boolean> {
  const order = await db
    .collection('orders')
    .findOne({ uid, status: 'Delivered', 'items.id': productId }, { projection: { _id: 1 } })
  return order !== null
}

// GET /api/products/[id]/rating
// → { ok, rating: number | null, ratingCount, userRating: number | null, canRate }
export async function GET(req: Request, context: Context) {
  try {
    const productId = await productIdFrom(context)
    if (!isMongoConfigured) return notConfigured()
    let user: VerifiedUser | null = null
    try {
      user = await requireUser(req)
    } catch (e) {
      if (!(e instanceof AuthError)) throw e // an expired session reads as a guest
    }
    const db = await getDb()
    const col = ratingsOf(db)
    const [summary, own, canRate] = await Promise.all([
      summarize(col, productId),
      user ? col.findOne({ productId, raterKey: `user:${user.uid}`, verified: true }, { projection: { rating: 1 } }) : null,
      user ? hasReceived(db, user.uid, productId) : false,
    ])
    return NextResponse.json({ ok: true, ...summary, userRating: own?.rating ?? null, canRate })
  } catch (e) {
    return authErrorResponse(e)
  }
}

let indexReady = false

// POST /api/products/[id]/rating  body = { rating: 1..5 }
// One rating per customer (a later one replaces it), delivered orders only.
export async function POST(req: Request, context: Context) {
  try {
    const user = await requireUserStrict(req)
    const productId = await productIdFrom(context)
    if (!isMongoConfigured) return notConfigured()
    const { rating } = await readJsonObject(req)
    if (typeof rating !== 'number' || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ ok: false, error: 'Rating must be a whole number from 1 to 5.' }, { status: 400 })
    }

    const db = await getDb()
    if (!(await hasReceived(db, user.uid, productId))) {
      return NextResponse.json(
        { ok: false, error: 'You can rate this product once an order containing it has been delivered to you.' },
        { status: 403 },
      )
    }

    const col = ratingsOf(db)
    if (!indexReady) {
      await col.createIndex({ productId: 1, raterKey: 1 }, { unique: true })
      indexReady = true
    }
    await col.updateOne(
      { productId, raterKey: `user:${user.uid}` },
      { $set: { rating, verified: true, updatedAt: new Date() } },
      { upsert: true },
    )

    // Keep the copy on the product document, which catalog views read, in step.
    const summary = await summarize(col, productId)
    await db
      .collection<{ _id: number }>('products')
      .updateOne({ _id: productId }, { $set: { rating: summary.rating ?? 0, ratingCount: summary.ratingCount } })
    invalidateCatalog()

    return NextResponse.json({ ok: true, ...summary, userRating: rating, canRate: true })
  } catch (e) {
    return authErrorResponse(e)
  }
}
