import { randomUUID } from 'node:crypto'
import type { Db } from 'mongodb'
import { NextResponse } from 'next/server'
import { getPublicCatalog } from '@/lib/catalog-server'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import {
  parseProductPrice,
  resolveParentCategory,
  resolveProductImage,
  resolveProductOriginalPrice,
  type AdminProduct,
} from '@/lib/catalog-data'
import { AuthError, authErrorResponse, readJsonObject, requireUserStrict } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

interface WishlistItemRecord {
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
  items?: Array<{ id?: number }>
}

let indexEnsured = false

async function ensureWishlistIndexes(db: Db) {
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

async function resolveCatalogMap() {
  return new Map((await getPublicCatalog()).map((p) => [p.id, p]))
}

function isInStock(product: AdminProduct): boolean {
  return product.status !== 'Out of Stock' && (product.stock ?? 0) > 0
}

// The live product wins over the stored snapshot. A product that was removed
// or hidden keeps its snapshot but can no longer be bought.
function toClientEntry(record: WishlistItemRecord, product?: AdminProduct) {
  const price = product ? parseProductPrice(product.price) : record.price
  return {
    wishlist_id: record.wishlist_id,
    id: record.product_id,
    name: product?.name || record.name,
    category: product ? resolveParentCategory(product) : record.category,
    price,
    originalPrice: product ? resolveProductOriginalPrice(product, price) : price,
    image: product ? resolveProductImage(product) : record.image,
    inStock: product ? isInStock(product) : false,
    created_at: record.created_at,
  }
}

/** Add catalog products to a wishlist; ones already on it are left as they are. */
async function addProducts(db: Db, userId: string, products: AdminProduct[]) {
  if (products.length === 0) return
  const created_at = new Date().toISOString()
  await db.collection<WishlistItemRecord>('wishlist_items').bulkWrite(
    products.map((product) => {
      const price = parseProductPrice(product.price)
      return {
        updateOne: {
          filter: { user_id: userId, product_id: product.id },
          update: {
            $setOnInsert: {
              wishlist_id: randomUUID(),
              created_at,
              name: product.name,
              category: resolveParentCategory(product),
              price,
              originalPrice: resolveProductOriginalPrice(product, price),
              image: resolveProductImage(product),
              inStock: isInStock(product),
            },
          },
          upsert: true,
        },
      }
    }),
    { ordered: false },
  )
}

async function fetchUserWishlist(db: Db, userId: string) {
  await ensureWishlistIndexes(db)
  const catalog = await resolveCatalogMap()
  const col = db.collection<WishlistItemRecord>('wishlist_items')
  const read = () => col.find({ user_id: userId }).sort({ created_at: -1 }).toArray()
  let records = await read()

  // One-time move from the legacy `wishlists` collection. The old document is
  // removed, or emptying the wishlist would bring its items back.
  if (records.length === 0) {
    const legacy = await db.collection<LegacyWishDoc>('wishlists').findOneAndDelete({ _id: userId })
    const products = (legacy?.items ?? []).flatMap((item) => catalog.get(Number(item?.id)) ?? [])
    if (products.length > 0) {
      await addProducts(db, userId, products)
      records = await read()
    }
  }
  return records.map((rec) => toClientEntry(rec, catalog.get(rec.product_id)))
}

/** Run a wishlist operation for the signed-in user and answer with the new list. */
async function respond(req: Request, change?: (db: Db, uid: string) => Promise<void>) {
  try {
    const user = await requireUserStrict(req)
    if (!isMongoConfigured) {
      return NextResponse.json({ ok: false, error: 'Wishlist is temporarily unavailable.' }, { status: 503 })
    }
    const db = await getDb()
    if (change) {
      await ensureWishlistIndexes(db)
      await change(db, user.uid)
    }
    return NextResponse.json({ ok: true, items: await fetchUserWishlist(db, user.uid) })
  } catch (e) {
    return authErrorResponse(e)
  }
}

const toProductId = (value: unknown) => {
  const id = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value
  return typeof id === 'number' && Number.isInteger(id) && id > 0 ? id : null
}

// GET /api/wishlist → the signed-in user's private wishlist items
export async function GET(req: Request) {
  return respond(req)
}

// POST /api/wishlist  body = { productId } → add a product
export async function POST(req: Request) {
  return respond(req, async (db, uid) => {
    const productId = toProductId((await readJsonObject(req)).productId)
    if (!productId) throw new AuthError(400, 'Invalid product id.')
    const product = (await resolveCatalogMap()).get(productId)
    if (!product) throw new AuthError(404, 'This product is no longer available.')
    await addProducts(db, uid, [product])
  })
}

// PUT /api/wishlist  body = { items: [{ id }], merge?: boolean } → merge into
// the wishlist, or replace it when `merge` is not set
export async function PUT(req: Request) {
  return respond(req, async (db, uid) => {
    const { items, merge } = await readJsonObject(req, 256 * 1024)
    if (!Array.isArray(items)) throw new AuthError(400, 'Wishlist items must be a list.')
    const catalog = await resolveCatalogMap()
    const ids = new Set(items.slice(0, 200).map((it: { id?: unknown } | null) => toProductId(it?.id)))
    const products = [...ids].flatMap((id) => (id ? (catalog.get(id) ?? []) : []))
    if (!merge) {
      await db
        .collection<WishlistItemRecord>('wishlist_items')
        .deleteMany({ user_id: uid, product_id: { $nin: products.map((p) => p.id) } })
    }
    await addProducts(db, uid, products)
  })
}

// DELETE /api/wishlist?productId=123 → remove a product
export async function DELETE(req: Request) {
  return respond(req, async (db, uid) => {
    const productId = toProductId(new URL(req.url).searchParams.get('productId'))
    if (!productId) throw new AuthError(400, 'Invalid product id.')
    await db.collection<WishlistItemRecord>('wishlist_items').deleteOne({ user_id: uid, product_id: productId })
  })
}
