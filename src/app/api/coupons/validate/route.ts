import { NextResponse } from 'next/server'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import { evaluateCoupon, normalizeCouponCode, type CouponRecord } from '@/lib/coupons'
import { clientAddress, createLimiter, serverErrorResponse } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

// Codes are secrets of a kind: do not let them be guessed in bulk.
const perAddress = createLimiter('coupons:validate', 20, 10 * 60 * 1000)

// POST /api/coupons/validate  body = { code, subtotal }
// Public checkout helper to validate an optional coupon code against MongoDB
// and preview the authoritative discount before placing the order.
export async function POST(req: Request) {
  let body: { code?: unknown; subtotal?: unknown }
  try {
    body = (await req.json()) as { code?: unknown; subtotal?: unknown }
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 })
  }

  const code = normalizeCouponCode(body.code)
  if (!code) {
    return NextResponse.json({ ok: false, error: 'Please enter a coupon code.' }, { status: 400 })
  }

  if (!perAddress.take(clientAddress(req))) {
    return NextResponse.json({ ok: false, error: 'Too many tries. Please wait a few minutes.' }, { status: 429 })
  }

  const subtotal = Number(body.subtotal)
  if (!Number.isFinite(subtotal) || subtotal < 0) {
    return NextResponse.json({ ok: false, error: 'Invalid cart subtotal.' }, { status: 400 })
  }

  if (!isMongoConfigured) {
    return NextResponse.json(
      { ok: false, error: 'Coupon validation is temporarily unavailable.' },
      { status: 503 },
    )
  }

  try {
    const db = await getDb()
    const coupon = await db.collection<CouponRecord>('coupons').findOne({ code })
    const result = evaluateCoupon(coupon, subtotal)
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: coupon ? 400 : 404 })
    }

    return NextResponse.json({
      ok: true,
      coupon: {
        code: result.coupon.code,
        discountType: result.coupon.discountType,
        discountValue: result.coupon.discountValue,
        minOrderValue: result.coupon.minOrderValue,
        discountAmount: result.discountAmount,
        description: result.coupon.description || '',
      },
    })
  } catch (e) {
    return serverErrorResponse(e, 'api/coupons/validate')
  }
}
