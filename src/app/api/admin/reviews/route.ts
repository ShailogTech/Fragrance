import { NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import { authErrorResponse, requireAdmin, serverErrorResponse } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

interface ProductRatingDoc {
  _id: ObjectId
  productId: number
  raterKey: string
  rating: number
  status?: 'approved' | 'hidden'
  updatedAt?: Date | string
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
      db.collection<ProductRatingDoc>('product_ratings').find({}).sort({ updatedAt: -1 }).toArray(),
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
      const isUser = r.raterKey?.startsWith('user:')
      return {
        id: String(r._id),
        productId: r.productId,
        productName: prod?.name || `Product #${r.productId}`,
        category: prod?.category || 'Agarbathis',
        reviewerLabel: isUser ? 'Verified Customer' : 'Storefront Visitor',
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
    const body = (await req.json()) as { id?: string; status?: 'approved' | 'hidden' }
    const id = String(body.id || '').trim()
    const status = body.status === 'hidden' ? 'hidden' : 'approved'
    if (!id || !ObjectId.isValid(id)) {
      return NextResponse.json({ ok: false, error: 'Valid review id is required.' }, { status: 400 })
    }

    const db = await getDb()
    const res = await db
      .collection<ProductRatingDoc>('product_ratings')
      .updateOne({ _id: new ObjectId(id) }, { $set: { status } })

    if (res.matchedCount === 0) {
      return NextResponse.json({ ok: false, error: 'Review not found.' }, { status: 404 })
    }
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

    // Recompute product aggregate rating
    const agg = await col
      .aggregate<{ _id: null; avg: number; count: number }>([
        { $match: { productId: doc.productId } },
        { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
      ])
      .toArray()
    const avg = agg[0] ? Math.round(agg[0].avg * 10) / 10 : 0
    const count = agg[0]?.count ?? 0
    await db
      .collection<{ _id: number; rating?: number; ratingCount?: number }>('products')
      .updateOne({ _id: doc.productId }, { $set: { rating: avg, ratingCount: count } })

    return NextResponse.json({ ok: true })
  } catch (e) {
    return serverErrorResponse(e, 'api/admin/reviews')
  }
}
