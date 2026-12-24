import { NextResponse } from 'next/server'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import { authErrorResponse, requireAdmin, serverErrorResponse } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

export interface CategoryDoc {
  id: string
  name: string
  slug: string
  description?: string
  image?: string
  active: boolean
  createdAt: string
  updatedAt: string
}

function toSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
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
    const catCol = db.collection<CategoryDoc>('categories')
    const prodCol = db.collection<{ category?: string }>('products')

    const [stored, products] = await Promise.all([
      catCol.find({}).sort({ name: 1 }).toArray(),
      prodCol.find({}, { projection: { category: 1 } }).toArray(),
    ])

    const counts = new Map<string, number>()
    for (const p of products) {
      const cat = String(p.category || '').trim()
      if (!cat) continue
      counts.set(cat.toLowerCase(), (counts.get(cat.toLowerCase()) || 0) + 1)
    }

    // Seed any product categories not yet present in the categories collection
    const existingBySlug = new Set(stored.map((c) => c.slug.toLowerCase()))
    const toInsert: CategoryDoc[] = []
    const now = new Date().toISOString()

    for (const [lowerName] of counts) {
      const originalName =
        products.find((p) => String(p.category || '').trim().toLowerCase() === lowerName)
          ?.category?.trim() || lowerName
      const slug = toSlug(originalName)
      if (!slug || existingBySlug.has(slug)) continue
      existingBySlug.add(slug)
      toInsert.push({
        id: `cat-${slug}`,
        name: originalName,
        slug,
        description: `${originalName} collection`,
        image: '',
        active: true,
        createdAt: now,
        updatedAt: now,
      })
    }

    if (toInsert.length > 0) {
      await catCol.insertMany(toInsert)
    }

    const allCats = toInsert.length > 0
      ? await catCol.find({}).sort({ name: 1 }).toArray()
      : stored

    const categories = allCats.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description || '',
      image: c.image || '',
      active: c.active !== false,
      productCount: counts.get(c.name.toLowerCase()) || 0,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }))

    return NextResponse.json({ ok: true, categories })
  } catch (e) {
    return serverErrorResponse(e, 'api/admin/categories')
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()

  try {
    const body = (await req.json()) as Partial<CategoryDoc>
    const name = String(body.name || '').trim()
    if (!name) {
      return NextResponse.json({ ok: false, error: 'Category name is required.' }, { status: 400 })
    }
    const slug = toSlug(name)
    if (!slug) {
      return NextResponse.json({ ok: false, error: 'Invalid category name.' }, { status: 400 })
    }

    const db = await getDb()
    const col = db.collection<CategoryDoc>('categories')
    const dup = await col.findOne({ slug })
    if (dup) {
      return NextResponse.json({ ok: false, error: 'Category already exists.' }, { status: 409 })
    }

    const now = new Date().toISOString()
    const doc: CategoryDoc = {
      id: `cat-${slug}`,
      name,
      slug,
      description: String(body.description || '').trim(),
      image: String(body.image || '').trim(),
      active: body.active !== false,
      createdAt: now,
      updatedAt: now,
    }
    await col.insertOne(doc)
    return NextResponse.json({ ok: true, category: { ...doc, productCount: 0 } }, { status: 201 })
  } catch (e) {
    return serverErrorResponse(e, 'api/admin/categories')
  }
}

export async function PUT(req: Request) {
  try {
    await requireAdmin(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()

  try {
    const body = (await req.json()) as Partial<CategoryDoc>
    const id = String(body.id || '').trim()
    const name = String(body.name || '').trim()
    if (!id || !name) {
      return NextResponse.json({ ok: false, error: 'Category id and name are required.' }, { status: 400 })
    }

    const db = await getDb()
    const col = db.collection<CategoryDoc>('categories')
    const existing = await col.findOne({ id })
    if (!existing) {
      return NextResponse.json({ ok: false, error: 'Category not found.' }, { status: 404 })
    }

    const updated = {
      name,
      slug: toSlug(name) || existing.slug,
      description: String(body.description ?? existing.description ?? '').trim(),
      image: String(body.image ?? existing.image ?? '').trim(),
      active: body.active !== undefined ? Boolean(body.active) : existing.active,
      updatedAt: new Date().toISOString(),
    }

    await col.updateOne({ id }, { $set: updated })
    return NextResponse.json({ ok: true, category: { ...existing, ...updated } })
  } catch (e) {
    return serverErrorResponse(e, 'api/admin/categories')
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
    if (!id) {
      return NextResponse.json({ ok: false, error: 'Category id is required.' }, { status: 400 })
    }

    const db = await getDb()
    const col = db.collection<CategoryDoc>('categories')
    const existing = await col.findOne({ id })
    if (!existing) {
      return NextResponse.json({ ok: false, error: 'Category not found.' }, { status: 404 })
    }

    const linkedProducts = await db.collection('products').countDocuments({
      category: { $regex: `^${existing.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    })
    if (linkedProducts > 0) {
      return NextResponse.json(
        {
          ok: false,
          error: `Cannot delete "${existing.name}" because ${linkedProducts} product(s) still use this category.`,
        },
        { status: 409 },
      )
    }

    await col.deleteOne({ id })
    return NextResponse.json({ ok: true })
  } catch (e) {
    return serverErrorResponse(e, 'api/admin/categories')
  }
}
