import { NextResponse } from 'next/server'
import { recordActivity } from '@/lib/activity-log'
import { searchCatalogProducts } from '@/lib/catalog-data'
import {
  getAdminCatalog,
  getPublicCatalog,
  invalidateCatalog,
  productsCollection,
  seedCatalogIfEmpty,
  type ProductDoc,
} from '@/lib/catalog-server'
import { validateProduct } from '@/lib/catalog-validation'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import { authErrorResponse, requireAdmin, serverErrorResponse } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

const MAX_PRODUCTS = 500

const fail = (status: number, error: string, extra: Record<string, unknown> = {}) =>
  NextResponse.json({ ok: false, error, ...extra }, { status })
const notConfigured = () => fail(503, 'The store database is not configured.')

function parseId(value: unknown): number | null {
  const n = typeof value === 'string' && /^\d{1,9}$/.test(value) ? Number(value) : value
  return typeof n === 'number' && Number.isInteger(n) && n > 0 ? n : null
}

async function readBody(req: Request): Promise<Record<string, unknown> | null> {
  const body = await req.json().catch(() => null)
  return body && typeof body === 'object' && !Array.isArray(body) ? body : null
}

// GET /api/products              → visible products, customer fields only
//     ?id= / ?q=                 → one of them / a search over them
//     ?scope=admin               → every product with internals (admin only)
// The admin list is opt-in, so the storefront gets the same data for everyone.
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams
  const adminScope = params.get('scope') === 'admin'
  if (adminScope) {
    try {
      await requireAdmin(req)
    } catch (e) {
      return authErrorResponse(e)
    }
  }
  if (!isMongoConfigured) return notConfigured()
  try {
    if (adminScope) {
      return NextResponse.json(
        { ok: true, products: await getAdminCatalog() },
        { headers: { 'Cache-Control': 'private, no-store' } },
      )
    }

    const products = await getPublicCatalog()
    const id = params.get('id')
    if (id !== null) {
      const product = products.find((p) => p.id === parseId(id))
      return product ? NextResponse.json({ ok: true, product }) : fail(404, 'Product not found.')
    }
    const q = params.get('q')
    if (q !== null) {
      return NextResponse.json({ ok: true, results: searchCatalogProducts(products, q.slice(0, 100), 12) })
    }
    return NextResponse.json({ ok: true, products })
  } catch (e) {
    return serverErrorResponse(e, 'api/products')
  }
}

// Writes touch one product at a time and only the fields the admin changed, so
// a stale admin tab can't undo someone else's edit, a customer's stock
// reservation, or wipe the catalog.

/** Next product id. Never reused: old orders and ratings refer to ids. */
async function nextProductId(): Promise<number> {
  const db = await getDb()
  const [last] = await db
    .collection<ProductDoc>('products')
    .find({}, { projection: { _id: 1 } })
    .sort({ _id: -1 })
    .limit(1)
    .toArray()
  const counter = await db.collection<{ _id: string; seq: number }>('counters').findOneAndUpdate(
    { _id: 'products' },
    [{ $set: { seq: { $add: [{ $max: ['$seq', last?._id ?? 0] }, 1] } } }],
    { upsert: true, returnDocument: 'after' },
  )
  return counter!.seq
}

// POST /api/products  body = { product }  → add a product (admin only).
export async function POST(req: Request) {
  try {
    await requireAdmin(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()
  try {
    const result = validateProduct((await readBody(req))?.product)
    if (!result.ok) return fail(400, result.error)

    const col = await productsCollection()
    // Otherwise this product would stop the default catalog from being seeded.
    await seedCatalogIfEmpty(col)
    if ((await col.countDocuments()) >= MAX_PRODUCTS) {
      return fail(400, `The catalog can hold up to ${MAX_PRODUCTS} products.`)
    }
    const id = await nextProductId()
    const doc = { visible: true, ...result.set, _id: id, id, sales: 0, rating: 0 } as ProductDoc
    await col.insertOne(doc)
    invalidateCatalog()
    await recordActivity({ type: 'product', label: `Product added: ${doc.name}`, target: 'products' })
    return NextResponse.json({ ok: true, id }, { status: 201 })
  } catch (e) {
    return serverErrorResponse(e, 'api/products POST')
  }
}

// PATCH /api/products  body = { id, changes, expectedStock? }  → change only
// the given fields. `stock` also needs `expectedStock`, the value the admin was
// looking at: when orders moved it meanwhile the answer is 409 + current stock.
export async function PATCH(req: Request) {
  try {
    await requireAdmin(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()
  try {
    const body = await readBody(req)
    const id = parseId(body?.id)
    if (!body || id === null) return fail(400, 'A valid product id is required.')

    const col = await productsCollection()
    const current = await col.findOne(
      { _id: id },
      { projection: { name: 1, price: 1, mrp: 1, stock: 1 } },
    )
    if (!current) return fail(404, 'Product not found.')

    const result = validateProduct(body.changes, current)
    if (!result.ok) return fail(400, result.error)
    const { set, unset } = result
    if (Object.keys(set).length === 0 && unset.length === 0) return fail(400, 'Nothing to change.')

    const filter: { _id: number; stock?: number } = { _id: id }
    if (set.stock !== undefined) {
      if (typeof body.expectedStock !== 'number') {
        return fail(400, 'expectedStock is required when changing stock.')
      }
      filter.stock = body.expectedStock
    }
    const res = await col.updateOne(filter, {
      ...(Object.keys(set).length > 0 ? { $set: set } : {}),
      ...(unset.length > 0 ? { $unset: Object.fromEntries(unset.map((k) => [k, ''])) } : {}),
    })
    if (res.matchedCount === 0) {
      const now = await col.findOne({ _id: id }, { projection: { stock: 1 } })
      if (!now) return fail(404, 'Product not found.')
      return fail(409, `Stock changed to ${now.stock} while you were editing. Check it and save again.`, {
        stock: now.stock,
      })
    }
    invalidateCatalog()
    const name = set.name ?? current.name
    await recordActivity(
      set.stock !== undefined && set.stock !== current.stock
        ? {
            type: 'inventory',
            label: `Stock updated: ${name}`,
            detail: `${body.expectedStock} → ${set.stock}`,
            target: 'inventory',
          }
        : { type: 'product', label: `Product updated: ${name}`, target: 'products' },
    )
    return NextResponse.json({ ok: true })
  } catch (e) {
    return serverErrorResponse(e, 'api/products PATCH')
  }
}

// DELETE /api/products?id=  → remove one product (admin only).
export async function DELETE(req: Request) {
  try {
    await requireAdmin(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()
  try {
    const id = parseId(new URL(req.url).searchParams.get('id'))
    if (id === null) return fail(400, 'A valid product id is required.')
    const col = await productsCollection()
    const product = await col.findOne({ _id: id }, { projection: { name: 1 } })
    if (!product) return fail(404, 'Product not found.')
    if ((await col.countDocuments({}, { limit: 2 })) < 2) {
      return fail(409, 'The last product cannot be deleted. Hide it or add another one first.')
    }
    await col.deleteOne({ _id: id })
    invalidateCatalog()
    await recordActivity({ type: 'product', label: `Product deleted: ${product.name}`, target: 'products' })
    return NextResponse.json({ ok: true })
  } catch (e) {
    return serverErrorResponse(e, 'api/products DELETE')
  }
}
