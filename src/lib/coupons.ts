export interface CouponRecord {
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
}

export interface CouponEvaluationOk {
  ok: true
  coupon: CouponRecord
  discountAmount: number
}

export interface CouponEvaluationErr {
  ok: false
  error: string
}

export type CouponEvaluation = CouponEvaluationOk | CouponEvaluationErr

export function normalizeCouponCode(raw: unknown): string {
  return String(raw ?? '').trim().toUpperCase().replace(/\s+/g, '')
}

/**
 * Shared coupon validation + discount calculation used by both
 * `POST /api/coupons/validate` and `POST /api/orders`.
 */
export function evaluateCoupon(
  coupon: CouponRecord | null | undefined,
  subtotal: number,
  nowMs: number = Date.now(),
): CouponEvaluation {
  if (!coupon) {
    return { ok: false, error: 'Invalid coupon code.' }
  }
  if (!coupon.active) {
    return { ok: false, error: 'This coupon is no longer active.' }
  }
  if (coupon.expiresAt) {
    const rawExpiry = String(coupon.expiresAt).trim()
    // Date-only values like "2026-12-31" stay valid through the end of that day in India.
    const expiryMs = /^\d{4}-\d{2}-\d{2}$/.test(rawExpiry)
      ? Date.parse(`${rawExpiry}T23:59:59.999+05:30`)
      : Date.parse(rawExpiry)
    if (Number.isFinite(expiryMs) && nowMs > expiryMs) {
      return { ok: false, error: 'This coupon has expired.' }
    }
  }
  if (
    typeof coupon.usageLimit === 'number' &&
    coupon.usageLimit > 0 &&
    (coupon.usedCount || 0) >= coupon.usageLimit
  ) {
    return { ok: false, error: 'This coupon has reached its usage limit.' }
  }
  const minVal = Number(coupon.minOrderValue) || 0
  if (subtotal < minVal) {
    return {
      ok: false,
      error: `Minimum cart subtotal of ₹${minVal} is required for coupon ${coupon.code}.`,
    }
  }

  const safeSubtotal = Math.max(0, Number(subtotal) || 0)
  const rawValue = Math.max(0, Number(coupon.discountValue) || 0)
  let discountAmount = 0
  if (coupon.discountType === 'percentage') {
    const pct = Math.min(100, rawValue)
    discountAmount = Math.round((safeSubtotal * pct) / 100)
  } else {
    discountAmount = Math.round(rawValue)
  }
  discountAmount = Math.min(discountAmount, safeSubtotal)

  return { ok: true, coupon, discountAmount }
}
