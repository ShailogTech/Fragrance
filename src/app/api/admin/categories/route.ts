import { randomUUID } from 'node:crypto'
import type { Collection, Db } from 'mongodb'
import { NextResponse } from 'next/server'
import { MAIN_CATEGORIES } from '@/lib/catalog-data'
import { invalidateCatalog } from '@/lib/catalog-server'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import { authErrorResponse, requireAdmin, serverErrorResponse } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

export interface CategoryDoc {
  id: string
  name: string
  slug: string
  description?: string
  image?: string
  /** Products of a disabled category are hidden from the storefront. */
  active: boolean
  createdAt: string
  updatedAt: string
}

const fail = (status: number, error: string) => NextResponse.json({ ok: false, error }, { status })
const notConfigured = () => fail(503, 'The store database is not configured.')
const isDuplicate = (e: unknown) => (e as { code?: number }).code === 11000

function toSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

const newId = () => `cat-${randomUUID().slice(0, 12)}`

/** Matches products of a category the way the list counts them: any case. */
const productsIn = (name: string) => ({
  category: { $regex: `^\\s*${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, $options: 'i' },
})

let slugIndexReady = false

async function categories(db: Db): Promise<Collection<CategoryDoc>> {
  const col = db.collection<CategoryDoc>('categories')
  if (!slugIndexReady) {
    try {
      await col.createIndex({ slug: 1 }, { unique: true })
    } catch (e) {
      if (!isDuplicate(e)) throw e
      // Earlier versions could insert the same category twice; keep the oldest.
      const doubles = await col
        .aggregate<{ ids: unknown[] }>([
          { $sort: { _id: 1 } },
          { $group: { _id: '$slug', ids: { $push: '$_id' } } },
          { $match: { 'ids.1': { $exists: true } } },
        ])
        .toArray()
      await col.deleteMany({ _id: { $in: doubles.flatMap((d) => d.ids.slice(1)) as never[] } })
      await col.createIndex({ slug: 1 }, { unique: true })
    }
    slugIndexReady = true
  }
  return col
}

type Fields = Pick<CategoryDoc, 'name' | 'slug' | 'description' | 'image' | 'active'>

function readFields(body: unknown, existing?: CategoryDoc): Fields | string {
  const src = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const text = (key: 'name' | 'description' | 'image') => {
    const value = src[key] ?? existing?.[key] ?? ''
    return typeof value === 'string' ? value.trim() : ''
  }
  const name = text('name')
  const slug = toSlug(name)
  if (!name || !slug) return 'Enter a category name with letters or numbers.'
  if (name.length > 60) return 'Category name can be up to 60 characters.'
  const description = text('description')
  if (description.length > 500) return 'Description can be up to 500 characters.'
  const image = text('image')
  if (image && !/^\/(?!\/)[^\s"'<>\\]{1,300}$/.test(image)) return 'Category image must be a path on this site.'
  return {
    name,
    slug,
    description,
    image,
    active: typeof src.active === 'boolean' ? src.active : (existing?.active ?? true),
  }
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
    const col = await categories(db)
    const [stored, used] = await Promise.all([
      col.find({}).toArray(),
      db
        .collection('products')
        .aggregate<{ _id: unknown; count: number }>([{ $group: { _id: '$category', count: { $sum: 1 } } }])
        .toArray(),
    ])

    const counts = new Map<string, number>()
    const now = new Date().toISOString()
    const knownSlugs = new Set(stored.map((c) => c.slug))
    // List every category products already use, even if nobody created it here.
    const missing: CategoryDoc[] = []
    for (const { _id, count } of used) {
      const name = String(_id ?? '').trim()
      const slug = toSlug(name)
      if (!slug) continue
      counts.set(name.toLowerCase(), (counts.get(name.toLowerCase()) ?? 0) + count)
      if (knownSlugs.has(slug)) continue
      const doc: CategoryDoc = {
        id: newId(), name, slug, description: '', image: '', active: true, createdAt: now, updatedAt: now,
      }
      knownSlugs.add(slug)
      missing.push(doc)
    }
    if (missing.length > 0) {
      try {
        await col.insertMany(missing, { ordered: false })
      } catch (e) {
        if (!isDuplicate(e)) throw e // another request added them first
      }
    }

    const all = missing.length > 0 ? await col.find({}).toArray() : stored
    return NextResponse.json({
      ok: true,
      categories: all
        .map(({ _id, ...c }) => ({
          ...c,
          description: c.description || '',
          image: c.image || '',
          active: c.active !== false,
          productCount: counts.get(c.name.toLowerCase()) ?? 0,
        }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    })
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
    const fields = readFields(await req.json().catch(() => null))
    if (typeof fields === 'string') return fail(400, fields)
    const now = new Date().toISOString()
    const doc: CategoryDoc = { id: newId(), ...fields, createdAt: now, updatedAt: now }
    try {
      await (await categories(await getDb())).insertOne({ ...doc })
    } catch (e) {
      if (isDuplicate(e)) return fail(409, 'Category already exists.')
      throw e
    }
    invalidateCatalog()
    return NextResponse.json({ ok: true, category: { ...doc, productCount: 0 } }, { status: 201 })
  } catch (e) {
    return serverErrorResponse(e, 'api/admin/categories')
  }
}

// PUT body = { id, name?, description?, image?, active? }. A rename carries
// the products along; the storefront's own sections cannot be renamed.
export async function PUT(req: Request) {
  try {
    await requireAdmin(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()

  try {
    const body = await req.json().catch(() => null)
    const id = typeof body?.id === 'string' ? body.id.trim() : ''
    if (!id) return fail(400, 'Category id is required.')

    const db = await getDb()
    const col = await categories(db)
    const existing = await col.findOne({ id })
    if (!existing) return fail(404, 'Category not found.')

    const fields = readFields(body, existing)
    if (typeof fields === 'string') return fail(400, fields)
    const renamed = fields.name !== existing.name
    if (renamed && (MAIN_CATEGORIES as readonly string[]).includes(existing.name)) {
      return fail(409, `"${existing.name}" is a section of the storefront menu and cannot be renamed.`)
    }
    try {
      await col.updateOne({ id }, { $set: { ...fields, updatedAt: new Date().toISOString() } })
    } catch (e) {
      if (isDuplicate(e)) return fail(409, `Category "${fields.name}" already exists.`)
      throw e
    }
    if (renamed) {
      await db.collection('products').updateMany(productsIn(existing.name), { $set: { category: fields.name } })
    }
    invalidateCatalog()
    return NextResponse.json({ ok: true })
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
    const id = new URL(req.url).searchParams.get('id')?.trim() || ''
    if (!id) return fail(400, 'Category id is required.')
    const db = await getDb()
    const col = await categories(db)
    const existing = await col.findOne({ id })
    if (!existing) return fail(404, 'Category not found.')

    const linked = await db.collection('products').countDocuments(productsIn(existing.name))
    if (linked > 0) {
      return fail(409, `Cannot delete "${existing.name}" because ${linked} product(s) still use this category.`)
    }
    await col.deleteOne({ id })
    invalidateCatalog()
    return NextResponse.json({ ok: true })
  } catch (e) {
    return serverErrorResponse(e, 'api/admin/categories')
  }
}
