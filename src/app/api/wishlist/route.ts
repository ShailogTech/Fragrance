import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import {
  adminProductsSeed,
  parseProductPrice,
  resolveParentCategory,
  resolveProductImage,
  resolveProductOriginalPrice,
  type AdminProduct,
} from '@/lib/catalog-data'
import { authErrorResponse, requireUserStrict, serverErrorResponse } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

export interface WishlistItemRecord {
  wishlist_id: string
  user_id: string
  product_id: number
  created_at: string
  // Snapshot fields kept in sync with product catalog for fast rendering
  name: string
  category: string
  price: number
  originalPrice: number
  image: string
  inStock: boolean
}

interface LegacyWishDoc {
  _id: string
  items?: Array<{
    id?: number
    name?: string
    category?: string
    price?: number
    originalPrice?: number
    image?: string
    inStock?: boolean
  }>
}

let indexEnsured = false

async function ensureWishlistIndexes(db: Awaited<ReturnType<typeof getDb>>) {
  if (indexEnsured) return
  try {
    await db
      .collection<WishlistItemRecord>('wishlist_items')
      .createIndex({ user_id: 1, product_id: 1 }, { unique: true, name: 'user_product_unique' })
    indexEnsured = true
  } catch {
    // Index may already exist
  }
}

function notConfigured() {
  return NextResponse.json(
    { ok: false, error: 'MONGODB_URI not set on the server.' },
    { status: 503 },
  )
}

async function resolveCatalogMap(db: Awaited<ReturnType<typeof getDb>>) {
  const col = db.collection<AdminProduct & { _id: number }>('products')
  let docs = await col.find({}).toArray()
  if (docs.length === 0) {
    docs = adminProductsSeed.map((p) => ({ ...p, _id: p.id }))
  }
  return new Map(docs.map((p) => [Number(p.id ?? p._id), p]))
}

function toClientEntry(record: WishlistItemRecord, product?: AdminProduct) {
  const price = product ? parseProductPrice(product.price) : record.price
  const inStock = product
    ? product.status !== 'Out of Stock' && (product.stock ?? 0) > 0
    : record.inStock
  return {
    wishlist_id: record.wishlist_id,
    id: record.product_id,
    name: product?.name || record.name,
    category: product ? resolveParentCategory(product) : record.category,
    price,
    originalPrice: product ? resolveProductOriginalPrice(product, price) : price || record.originalPrice,
    image: product ? resolveProductImage(product) : record.image,
    inStock,
    created_at: record.created_at,
  }
}

async function fetchUserWishlist(db: Awaited<ReturnType<typeof getDb>>, userId: string) {
  await ensureWishlistIndexes(db)
  const col = db.collection<WishlistItemRecord>('wishlist_items')
  let records = await col.find({ user_id: userId }).sort({ created_at: -1 }).toArray()

  // One-time migration from legacy `wishlists` collection if present
  if (records.length === 0) {
    const legacy = await db.collection<LegacyWishDoc>('wishlists').findOne({ _id: userId })
    if (legacy?.items && legacy.items.length > 0) {
      const now = new Date().toISOString()
      for (const item of legacy.items) {
        const productId = Number(item?.id)
        if (!Number.isFinite(productId) || productId <= 0) continue
        await col.updateOne(
          { user_id: userId, product_id: productId },
          {
            $setOnInsert: {
              wishlist_id: randomUUID(),
              user_id: userId,
              product_id: productId,
              created_at: now,
              name: String(item.name || 'Product'),
              category: String(item.category || 'Agarbathis'),
              price: Number(item.price) || 0,
              originalPrice: Number(item.originalPrice) || Number(item.price) || 0,
              image: String(item.image || ''),
              inStock: item.inStock !== false,
            },
          },
          { upsert: true },
        )
      }
      records = await col.find({ user_id: userId }).sort({ created_at: -1 }).toArray()
    }
  }

  const catalogMap = await resolveCatalogMap(db)
  return records.map((rec) => toClientEntry(rec, catalogMap.get(rec.product_id)))
}

// GET /api/wishlist → the signed-in user's private wishlist items
export async function GET(req: Request) {
  let user
  try {
    user = await requireUserStrict(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()
  try {
    const db = await getDb()
    const items = await fetchUserWishlist(db, user.uid)
    return NextResponse.json({ ok: true, items })
  } catch (e) {
    return serverErrorResponse(e, 'api/wishlist')
  }
}

// POST /api/wishlist  body = { productId } → add a product to the user's wishlist (unique user_id + product_id)
export async function POST(req: Request) {
  let user
  try {
    user = await requireUserStrict(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()
  try {
    const body = (await req.json()) as { productId?: unknown; item?: { id?: unknown } }
    const productId = Number(body.productId ?? body.item?.id)
    if (!Number.isFinite(productId) || productId <= 0) {
      return NextResponse.json({ ok: false, error: 'Invalid product id.' }, { status: 400 })
    }

    const db = await getDb()
    await ensureWishlistIndexes(db)
    const catalogMap = await resolveCatalogMap(db)
    const product = catalogMap.get(productId)
    if (!product) {
      return NextResponse.json({ ok: false, error: 'Product not found.' }, { status: 404 })
    }

    const price = parseProductPrice(product.price)
    const col = db.collection<WishlistItemRecord>('wishlist_items')
    await col.updateOne(
      { user_id: user.uid, product_id: productId },
      {
        $setOnInsert: {
          wishlist_id: randomUUID(),
          user_id: user.uid,
          product_id: productId,
          created_at: new Date().toISOString(),
          name: product.name,
          category: resolveParentCategory(product),
          price,
          originalPrice: resolveProductOriginalPrice(product, price),
          image: resolveProductImage(product),
          inStock: product.status !== 'Out of Stock' && (product.stock ?? 0) > 0,
        },
      },
      { upsert: true },
    )

    const items = await fetchUserWishlist(db, user.uid)
    return NextResponse.json({ ok: true, items })
  } catch (e) {
    return serverErrorResponse(e, 'api/wishlist')
  }
}

// PUT /api/wishlist  body = { items, merge?: boolean } → sync/merge wishlist items for the signed-in user
export async function PUT(req: Request) {
  let user
  try {
    user = await requireUserStrict(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()
  try {
    const body = (await req.json()) as {
      items?: Array<{ id?: unknown }>
      merge?: boolean
    }
    const rawItems = Array.isArray(body.items) ? body.items.slice(0, 200) : []
    const db = await getDb()
    await ensureWishlistIndexes(db)
    const col = db.collection<WishlistItemRecord>('wishlist_items')
    const catalogMap = await resolveCatalogMap(db)

    const validIds = Array.from(
      new Set(
        rawItems
          .map((it) => Number(it?.id))
          .filter((id) => Number.isFinite(id) && id > 0 && catalogMap.has(id)),
      ),
    )

    if (!body.merge) {
      await col.deleteMany({
        user_id: user.uid,
        ...(validIds.length > 0 ? { product_id: { $nin: validIds } } : {}),
      })
    }

    for (const productId of validIds) {
      const product = catalogMap.get(productId)!
      const price = parseProductPrice(product.price)
      await col.updateOne(
        { user_id: user.uid, product_id: productId },
        {
          $setOnInsert: {
            wishlist_id: randomUUID(),
            user_id: user.uid,
            product_id: productId,
            created_at: new Date().toISOString(),
            name: product.name,
            category: resolveParentCategory(product),
            price,
            originalPrice: resolveProductOriginalPrice(product, price),
            image: resolveProductImage(product),
            inStock: product.status !== 'Out of Stock' && (product.stock ?? 0) > 0,
          },
        },
        { upsert: true },
      )
    }

    const items = await fetchUserWishlist(db, user.uid)
    return NextResponse.json({ ok: true, items })
  } catch (e) {
    return serverErrorResponse(e, 'api/wishlist')
  }
}

// DELETE /api/wishlist?productId=123 → remove a product from the signed-in user's wishlist (owner-checked)
export async function DELETE(req: Request) {
  let user
  try {
    user = await requireUserStrict(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()
  try {
    const url = new URL(req.url)
    let productId = Number(url.searchParams.get('productId'))
    const wishlistId = url.searchParams.get('wishlistId') || undefined
    if (!Number.isFinite(productId) && !wishlistId) {
      try {
        const body = (await req.json()) as { productId?: unknown; wishlistId?: unknown }
        productId = Number(body.productId)
      } catch {
        // ignore missing body
      }
    }

    const db = await getDb()
    const col = db.collection<WishlistItemRecord>('wishlist_items')
    if (wishlistId) {
      await col.deleteOne({ user_id: user.uid, wishlist_id: wishlistId })
    } else if (Number.isFinite(productId) && productId > 0) {
      await col.deleteOne({ user_id: user.uid, product_id: productId })
    } else {
      return NextResponse.json({ ok: false, error: 'Missing productId or wishlistId.' }, { status: 400 })
    }

    const items = await fetchUserWishlist(db, user.uid)
    return NextResponse.json({ ok: true, items })
  } catch (e) {
    return serverErrorResponse(e, 'api/wishlist')
  }
}
