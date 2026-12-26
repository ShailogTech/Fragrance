import { NextResponse } from 'next/server'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import { authErrorResponse, readJsonObject, requireUserStrict } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

const MAX_LINES = 100

interface StoredCartLine {
  id: number
  name: string
  price: number
  image: string
  quantity: number
}

interface CartDoc {
  _id: string
  items: StoredCartLine[]
}

function notConfigured() {
  return NextResponse.json({ ok: false, error: 'Your saved cart is temporarily unavailable.' }, { status: 503 })
}

// Name, price and image are display snapshots only: checkout prices every line
// from the catalog. Malformed lines are dropped instead of being stored.
function sanitizeItems(raw: unknown): StoredCartLine[] {
  if (!Array.isArray(raw)) return []
  const lines = new Map<number, StoredCartLine>()
  for (const value of raw.slice(0, MAX_LINES)) {
    if (!value || typeof value !== 'object') continue
    const { id, name, price, image, quantity } = value as Record<string, unknown>
    if (typeof id !== 'number' || !Number.isInteger(id) || id < 1 || id > 1e9) continue
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1) continue
    if (typeof price !== 'number' || !(price > 0 && price < 1e7)) continue
    lines.set(id, {
      id,
      name: typeof name === 'string' ? name.slice(0, 200) : 'Product',
      price,
      image: typeof image === 'string' && image.length <= 500 && /^(\/(?!\/)|https:\/\/)/.test(image) ? image : '',
      quantity: Math.min(99, quantity),
    })
  }
  return [...lines.values()]
}

// GET /api/cart → the signed-in user's cart items
export async function GET(req: Request) {
  try {
    const user = await requireUserStrict(req)
    if (!isMongoConfigured) return notConfigured()
    const db = await getDb()
    const doc = await db.collection<CartDoc>('carts').findOne({ _id: user.uid })
    return NextResponse.json({ ok: true, items: sanitizeItems(doc?.items) })
  } catch (e) {
    return authErrorResponse(e)
  }
}

// PUT /api/cart  body = { items } → replace the signed-in user's cart
export async function PUT(req: Request) {
  try {
    const user = await requireUserStrict(req)
    if (!isMongoConfigured) return notConfigured()
    const { items } = await readJsonObject(req, 128 * 1024)
    if (!Array.isArray(items)) {
      return NextResponse.json({ ok: false, error: 'Cart items must be a list.' }, { status: 400 })
    }
    const db = await getDb()
    await db
      .collection<CartDoc>('carts')
      .updateOne({ _id: user.uid }, { $set: { items: sanitizeItems(items) } }, { upsert: true })
    return NextResponse.json({ ok: true })
  } catch (e) {
    return authErrorResponse(e)
  }
}
