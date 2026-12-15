import { NextResponse } from 'next/server'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import {
  adminProductsSeed,
  searchCatalogProducts,
  type AdminProduct,
} from '@/lib/catalog-data'
import { authErrorResponse, requireAdmin, serverErrorResponse } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

type ProductDoc = AdminProduct & { _id: number }

function notConfigured() {
  return NextResponse.json(
    { ok: false, error: 'MONGODB_URI not set on the server.' },
    { status: 503 },
  )
}

function strip(docs: ProductDoc[]): AdminProduct[] {
  // Each doc is an AdminProduct plus a mirrored `_id`; drop `_id`, keep `id`.
  return docs.map(({ _id, ...rest }) => rest)
}

// GET /api/products  → the whole catalog (or filtered via ?q= / ?id=).
// Seeds the collection from the default seed the first time it is empty.
export async function GET(req: Request) {
  if (!isMongoConfigured) return notConfigured()
  try {
    const url = new URL(req.url)
    const q = url.searchParams.get('q')
    const idParam = url.searchParams.get('id')

    const db = await getDb()
    const col = db.collection<ProductDoc>('products')
    let docs = await col.find({}).sort({ _id: 1 }).toArray()
    if (docs.length === 0) {
      await col.insertMany(adminProductsSeed.map(p => ({ ...p, _id: p.id })))
      docs = await col.find({}).sort({ _id: 1 }).toArray()
    }
    const products = strip(docs)

    if (idParam) {
      const targetId = Number(idParam)
      const found = products.find((p) => p.id === targetId)
      if (!found) {
        return NextResponse.json({ ok: false, error: 'Product not found.' }, { status: 404 })
      }
      return NextResponse.json({ ok: true, product: found })
    }

    if (q !== null) {
      const results = searchCatalogProducts(products, q, 12)
      return NextResponse.json({ ok: true, results })
    }

    return NextResponse.json({ ok: true, products })
  } catch (e) {
    return serverErrorResponse(e, 'api/products')
  }
}

// PUT /api/products  body = { products }  → replace the whole catalog
// (admin only, verified Bearer token).
export async function PUT(req: Request) {
  try {
    await requireAdmin(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()
  try {
    const { products } = await req.json()
    if (!Array.isArray(products) || products.length > 500) {
      return NextResponse.json({ ok: false, error: 'products must be an array (max 500).' }, { status: 400 })
    }
    const db = await getDb()
    const col = db.collection<ProductDoc>('products')
    await col.deleteMany({})
    if (products.length) {
      await col.insertMany(
        (products as AdminProduct[]).map(p => ({ ...p, _id: p.id })),
      )
    }
    return NextResponse.json({ ok: true })
  } catch (e) {
    return serverErrorResponse(e, 'api/products')
  }
}
