import { NextResponse } from 'next/server'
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
    const docs = await db
      .collection<CouponDoc>('coupons')
      .find({})
      .sort({ createdAt: -1 })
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
    const body = (await req.json()) as Partial<CouponDoc>
    const code = String(body.code || '').trim().toUpperCase().replace(/\s+/g, '')
    if (!code || code.length < 3) {
      return NextResponse.json({ ok: false, error: 'Coupon code must be at least 3 characters.' }, { status: 400 })
    }
    const discountType = body.discountType === 'fixed' ? 'fixed' : 'percentage'
    const discountValue = Number(body.discountValue)
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      return NextResponse.json({ ok: false, error: 'Discount value must be greater than 0.' }, { status: 400 })
    }
    if (discountType === 'percentage' && discountValue > 100) {
      return NextResponse.json({ ok: false, error: 'Percentage discount cannot exceed 100%.' }, { status: 400 })
    }
    const minOrderValue = Math.max(0, Number(body.minOrderValue) || 0)
    const usageLimit =
      body.usageLimit !== null && body.usageLimit !== undefined && Number(body.usageLimit) > 0
        ? Math.floor(Number(body.usageLimit))
        : null
    const expiresAt = body.expiresAt ? String(body.expiresAt).trim() : null

    const db = await getDb()
    const col = db.collection<CouponDoc>('coupons')
    const dup = await col.findOne({ code })
    if (dup) {
      return NextResponse.json({ ok: false, error: `Coupon "${code}" already exists.` }, { status: 409 })
    }

    const now = new Date().toISOString()
    const doc: CouponDoc = {
      id: `cpn-${Date.now().toString(36)}`,
      code,
      discountType,
      discountValue,
      minOrderValue,
      usageLimit,
      usedCount: 0,
      expiresAt,
      active: body.active !== false,
      description: String(body.description || '').trim(),
      createdAt: now,
      updatedAt: now,
    }
    await col.insertOne(doc)
    return NextResponse.json({ ok: true, coupon: doc }, { status: 201 })
  } catch (e) {
    return serverErrorResponse(e, 'api/admin/coupons')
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
    const body = (await req.json()) as Partial<CouponDoc>
    const id = String(body.id || '').trim()
    if (!id) {
      return NextResponse.json({ ok: false, error: 'Coupon id is required.' }, { status: 400 })
    }

    const db = await getDb()
    const col = db.collection<CouponDoc>('coupons')
    const existing = await col.findOne({ id })
    if (!existing) {
      return NextResponse.json({ ok: false, error: 'Coupon not found.' }, { status: 404 })
    }

    const code = body.code ? String(body.code).trim().toUpperCase().replace(/\s+/g, '') : existing.code
    const discountType =
      body.discountType === 'fixed' || body.discountType === 'percentage'
        ? body.discountType
        : existing.discountType
    const discountValue =
      body.discountValue !== undefined ? Number(body.discountValue) : existing.discountValue
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      return NextResponse.json({ ok: false, error: 'Discount value must be greater than 0.' }, { status: 400 })
    }
    if (discountType === 'percentage' && discountValue > 100) {
      return NextResponse.json({ ok: false, error: 'Percentage discount cannot exceed 100%.' }, { status: 400 })
    }

    const updated = {
      code,
      discountType,
      discountValue,
      minOrderValue:
        body.minOrderValue !== undefined ? Math.max(0, Number(body.minOrderValue) || 0) : existing.minOrderValue,
      usageLimit:
        body.usageLimit !== undefined
          ? body.usageLimit && Number(body.usageLimit) > 0
            ? Math.floor(Number(body.usageLimit))
            : null
          : existing.usageLimit,
      expiresAt: body.expiresAt !== undefined ? (body.expiresAt ? String(body.expiresAt).trim() : null) : existing.expiresAt,
      active: body.active !== undefined ? Boolean(body.active) : existing.active,
      description: body.description !== undefined ? String(body.description).trim() : existing.description || '',
      updatedAt: new Date().toISOString(),
    }

    await col.updateOne({ id }, { $set: updated })
    return NextResponse.json({ ok: true, coupon: { ...existing, ...updated } })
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
