import { NextResponse } from 'next/server'
import { ObjectId, type Db } from 'mongodb'
import { invalidateCatalog } from '@/lib/catalog-server'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import { authErrorResponse, readJsonObject, requireAdmin, serverErrorResponse } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

interface ProductRatingDoc {
  _id: ObjectId
  productId: number
  raterKey: string
  rating: number
  // Set by the rating route after it found a delivered order. Older ratings,
  // which anyone could submit, lack it and never count.
  verified?: boolean
  status?: 'approved' | 'hidden'
  updatedAt?: Date | string
}

const MAX_REVIEWS = 500

/** Store the product's average over its verified ratings that are not hidden. */
async function refreshProductRating(db: Db, productId: number): Promise<void> {
  const [agg] = await db
    .collection<ProductRatingDoc>('product_ratings')
    .aggregate<{ avg: number; count: number }>([
      { $match: { productId, verified: true, status: { $ne: 'hidden' } } },
      { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ])
    .toArray()
  await db
    .collection<{ _id: number; rating?: number; ratingCount?: number }>('products')
    .updateOne(
      { _id: productId },
      { $set: { rating: agg ? Math.round(agg.avg * 10) / 10 : 0, ratingCount: agg?.count ?? 0 } },
    )
  invalidateCatalog()
}

function notConfigured() {
  return NextResponse.json(
    { ok: false, error: 'MONGODB_URI not set on the server.' },
    { status: 503 },
  )
}

export async function GET(req: Request) {
  try {
    await requireAdmin(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()

  try {
    const db = await getDb()
    const [ratings, products] = await Promise.all([
      db.collection<ProductRatingDoc>('product_ratings').find({}).sort({ updatedAt: -1 }).limit(MAX_REVIEWS).toArray(),
      db
        .collection<{ id?: number; _id: number; name?: string; category?: string }>('products')
        .find({}, { projection: { id: 1, name: 1, category: 1 } })
        .toArray(),
    ])

    const prodMap = new Map<number, { name: string; category: string }>()
    for (const p of products) {
      const pid = Number(p.id ?? p._id)
      if (pid > 0) {
        prodMap.set(pid, {
          name: String(p.name || `Product #${pid}`),
          category: String(p.category || 'Agarbathis'),
        })
      }
    }

    const reviews = ratings.map((r) => {
      const prod = prodMap.get(r.productId)
      return {
        id: String(r._id),
        productId: r.productId,
        productName: prod?.name || `Product #${r.productId}`,
        category: prod?.category || 'Agarbathis',
        reviewerLabel: r.verified === true ? 'Verified Customer' : 'Unverified (not counted)',
        verified: r.verified === true,
        rating: Number(r.rating) || 0,
        status: r.status === 'hidden' ? 'hidden' : 'approved',
        updatedAt: r.updatedAt ? new Date(r.updatedAt).toISOString() : new Date().toISOString(),
      }
    })

    return NextResponse.json({ ok: true, reviews })
  } catch (e) {
    return serverErrorResponse(e, 'api/admin/reviews')
  }
}

export async function PATCH(req: Request) {
  try {
    await requireAdmin(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()

  try {
    const body = (await readJsonObject(req)) as { id?: unknown; status?: unknown } | null
    const id = typeof body?.id === 'string' ? body.id.trim() : ''
    const status = body?.status
    if (status !== 'approved' && status !== 'hidden') {
      return NextResponse.json({ ok: false, error: 'Status must be approved or hidden.' }, { status: 400 })
    }
    if (!id || !ObjectId.isValid(id)) {
      return NextResponse.json({ ok: false, error: 'Valid review id is required.' }, { status: 400 })
    }

    const db = await getDb()
    const review = await db
      .collection<ProductRatingDoc>('product_ratings')
      .findOneAndUpdate({ _id: new ObjectId(id) }, { $set: { status } })

    if (!review) {
      return NextResponse.json({ ok: false, error: 'Review not found.' }, { status: 404 })
    }
    await refreshProductRating(db, review.productId)
    return NextResponse.json({ ok: true, status })
  } catch (e) {
    return serverErrorResponse(e, 'api/admin/reviews')
  }
}

export async function DELETE(req: Request) {
  try {
    await requireAdmin(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()

  try {
    const url = new URL(req.url)
    const id = url.searchParams.get('id')?.trim() || ''
    if (!id || !ObjectId.isValid(id)) {
      return NextResponse.json({ ok: false, error: 'Valid review id is required.' }, { status: 400 })
    }

    const db = await getDb()
    const col = db.collection<ProductRatingDoc>('product_ratings')
    const doc = await col.findOne({ _id: new ObjectId(id) })
    if (!doc) {
      return NextResponse.json({ ok: false, error: 'Review not found.' }, { status: 404 })
    }

    await col.deleteOne({ _id: new ObjectId(id) })

    await refreshProductRating(db, doc.productId)
    return NextResponse.json({ ok: true })
  } catch (e) {
    return serverErrorResponse(e, 'api/admin/reviews')
  }
}
