import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { MAX_PRICE } from '@/lib/catalog-validation'
import { normalizeCouponCode } from '@/lib/coupons'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import { authErrorResponse, requireAdmin, serverErrorResponse } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

export interface CouponDoc {
  id: string
  code: string
  discountType: 'percentage' | 'fixed'
  discountValue: number
  minOrderValue: number
  usageLimit: number | null
  usedCount: number
  expiresAt: string | null
  active: boolean
  description?: string
  createdAt: string
  updatedAt: string
}

const fail = (status: number, error: string) => NextResponse.json({ ok: false, error }, { status })
const notConfigured = () => fail(503, 'The store database is not configured.')

type CouponFields = Omit<CouponDoc, 'id' | 'usedCount' | 'createdAt' | 'updatedAt'>

/** Validate a complete coupon; returns the error message when it is invalid. */
function readCoupon(input: unknown): CouponFields | string {
  if (!input || typeof input !== 'object') return 'Coupon details are missing.'
  const src = input as Record<string, unknown>

  const code = normalizeCouponCode(src.code)
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) {
    return 'Coupon code must be 3 to 30 letters, numbers, dashes or underscores.'
  }
  const discountType = src.discountType
  if (discountType !== 'percentage' && discountType !== 'fixed') {
    return 'Choose a percentage or a fixed amount discount.'
  }
  const discountValue = src.discountValue
  if (typeof discountValue !== 'number' || !Number.isFinite(discountValue) || discountValue <= 0) {
    return 'Discount value must be greater than 0.'
  }
  if (discountType === 'percentage' && discountValue > 100) return 'Percentage discount cannot exceed 100%.'
  if (discountType === 'fixed' && (!Number.isInteger(discountValue) || discountValue > MAX_PRICE)) {
    return 'A fixed discount must be a whole rupee amount.'
  }
  const minOrderValue = src.minOrderValue ?? 0
  if (typeof minOrderValue !== 'number' || !Number.isInteger(minOrderValue) || minOrderValue < 0) {
    return 'Minimum order must be a whole rupee amount of 0 or more.'
  }
  const usageLimit = src.usageLimit ?? null
  if (usageLimit !== null && (typeof usageLimit !== 'number' || !Number.isInteger(usageLimit) || usageLimit < 1)) {
    return 'Usage limit must be 1 or more, or empty for unlimited.'
  }
  const expiresAt = src.expiresAt || null
  if (expiresAt !== null && !isCalendarDate(expiresAt)) return 'Expiry must be a valid date.'
  const description = typeof src.description === 'string' ? src.description.trim() : ''
  if (description.length > 200) return 'Description can be up to 200 characters.'

  return {
    code,
    discountType,
    discountValue,
    minOrderValue,
    usageLimit,
    expiresAt: expiresAt as string | null,
    active: src.active !== false,
    description,
  }
}

/** A real day such as 2026-12-31 (or a full ISO timestamp from older rows). */
function isCalendarDate(value: unknown): boolean {
  if (typeof value !== 'string') return false
  const time = Date.parse(value)
  return (
    /^\d{4}-\d{2}-\d{2}(T.*)?$/.test(value) &&
    Number.isFinite(time) &&
    new Date(`${value.slice(0, 10)}T00:00:00Z`).toISOString().startsWith(value.slice(0, 10))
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
    const docs = await db
      .collection<CouponDoc>('coupons')
      .find({})
      .sort({ createdAt: -1 })
      .limit(500)
      .toArray()
    const coupons = docs.map(({ _id, ...rest }) => rest)
    return NextResponse.json({ ok: true, coupons })
  } catch (e) {
    return serverErrorResponse(e, 'api/admin/coupons')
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
    const fields = readCoupon(await req.json().catch(() => null))
    if (typeof fields === 'string') return fail(400, fields)

    const now = new Date().toISOString()
    const doc: CouponDoc = {
      id: `cpn-${randomUUID().slice(0, 12)}`,
      ...fields,
      usedCount: 0,
      createdAt: now,
      updatedAt: now,
    }
    // Insert-if-absent on the code, so a double click cannot create it twice.
    const res = await (await getDb())
      .collection<CouponDoc>('coupons')
      .updateOne({ code: doc.code }, { $setOnInsert: doc }, { upsert: true })
    if (res.upsertedCount === 0) return fail(409, `Coupon "${doc.code}" already exists.`)
    return NextResponse.json({ ok: true, coupon: doc }, { status: 201 })
  } catch (e) {
    return serverErrorResponse(e, 'api/admin/coupons')
  }
}

// PUT body = { id, ...changed fields }. `usedCount` belongs to the order
// service and is never written here.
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
    if (!id) return fail(400, 'Coupon id is required.')

    const col = (await getDb()).collection<CouponDoc>('coupons')
    const existing = await col.findOne({ id })
    if (!existing) return fail(404, 'Coupon not found.')

    // Switching a coupon on or off must work even if an old row is incomplete.
    const onlyToggle = Object.keys(body).every((k) => k === 'id' || k === 'active') && typeof body.active === 'boolean'
    const fields = onlyToggle ? { active: body.active as boolean } : readCoupon({ ...existing, ...body })
    if (typeof fields === 'string') return fail(400, fields)
    if ('code' in fields && (await col.findOne({ code: fields.code, id: { $ne: id } }, { projection: { _id: 1 } }))) {
      return fail(409, `Coupon "${fields.code}" already exists.`)
    }
    await col.updateOne({ id }, { $set: { ...fields, updatedAt: new Date().toISOString() } })
    return NextResponse.json({ ok: true })
  } catch (e) {
    return serverErrorResponse(e, 'api/admin/coupons')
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
      return NextResponse.json({ ok: false, error: 'Coupon id is required.' }, { status: 400 })
    }
    const db = await getDb()
    const res = await db.collection<CouponDoc>('coupons').deleteOne({ id })
    if (res.deletedCount === 0) {
      return NextResponse.json({ ok: false, error: 'Coupon not found.' }, { status: 404 })
    }
    return NextResponse.json({ ok: true })
  } catch (e) {
    return serverErrorResponse(e, 'api/admin/coupons')
  }
}
