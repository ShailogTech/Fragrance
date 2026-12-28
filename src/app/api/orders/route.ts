import { isDeepStrictEqual } from 'node:util'
import type { Db } from 'mongodb'
import { NextResponse } from 'next/server'
import { normalizeCouponCode } from '@/lib/coupons'
import { isIndianState } from '@/lib/delivery'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import { authErrorResponse, createLimiter, readJsonObject, requireUserStrict, serverErrorResponse, type VerifiedUser } from '@/lib/server-auth'
import { getOrderCatalog, orderProjection, withLiveCatalog } from '@/lib/order-catalog'
import { getPaymentProvider, type PaymentProvider } from '@/lib/payments'
import {
  cancelOrder, claimCoupon, ensureOrderIndexes, expireUnpaidOrders, MAX_OPEN_UNPAID_ORDERS, newOrderId, OrderError,
  PAYMENT_WINDOW_MS, priceOrder, releaseCoupon, releaseStock, reserveStock, startPayment, type OrderDoc,
} from '@/lib/order-service'

export const dynamic = 'force-dynamic'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const ADMIN_LIST_LIMIT = 2000
const perCustomer = createLimiter('orders:create', 30, 10 * 60 * 1000)

// One order at a time per customer, so parallel requests cannot all pass the
// unpaid-order limit before the first of them is stored.
const placing = new Map<string, Promise<unknown>>()
function oneAtATime<T>(uid: string, run: () => Promise<T>): Promise<T> {
  const result = (placing.get(uid) ?? Promise.resolve()).then(run, run)
  placing.set(uid, result)
  const done = () => {
    if (placing.get(uid) === result) placing.delete(uid)
  }
  result.then(done, done)
  return result
}

function notConfigured() {
  return NextResponse.json({ ok: false, error: 'The store database is not configured.' }, { status: 503 })
}

function orderErrorResponse(e: OrderError) {
  return NextResponse.json({ ok: false, code: e.code, error: e.message, ...e.details }, { status: e.status })
}

// GET /api/orders        → the signed-in customer's orders
// GET /api/orders?all=1  → every order (admin only)
export async function GET(req: Request) {
  let user: VerifiedUser
  try {
    user = await requireUserStrict(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()

  const all = new URL(req.url).searchParams.get('all') === '1'
  if (all && !user.isAdmin) {
    return NextResponse.json({ ok: false, error: 'Admin access only.' }, { status: 403 })
  }
  try {
    const db = await getDb()
    await ensureOrderIndexes(db)
    await expireUnpaidOrders(db)
    const [docs, catalog] = await Promise.all([
      db
        .collection<OrderDoc>('orders')
        .find(all ? {} : { uid: user.uid }, { projection: { _id: 0, ...orderProjection(all) } })
        .sort({ createdAt: -1 })
        .limit(ADMIN_LIST_LIMIT)
        .toArray(),
      getOrderCatalog(db),
    ])
    return NextResponse.json({
      ok: true,
      orders: docs.map((doc) => ({ ...doc, items: withLiveCatalog(doc.items, catalog) })),
    })
  } catch (e) {
    return serverErrorResponse(e, 'api/orders')
  }
}

const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '')

/** Validate the request body into exactly the fields an order may contain. */
function parseCheckout(body: Record<string, unknown>) {
  const bad = (message: string) => new OrderError(400, 'INVALID', message)

  const rawItems = body.items
  if (!Array.isArray(rawItems) || rawItems.length === 0 || rawItems.length > 50) throw bad('Your order must contain 1–50 items.')
  const items = rawItems.map((it: { id?: unknown; quantity?: unknown } | null) => {
    if (!Number.isInteger(it?.id) || !Number.isInteger(it?.quantity) || (it!.quantity as number) < 1 || (it!.quantity as number) > 99) {
      throw bad('Your cart contains an invalid item.')
    }
    return { id: it!.id as number, quantity: it!.quantity as number }
  })

  const c = (body.customer ?? {}) as Record<string, unknown>
  const customer = { name: text(c.name, 100), email: text(c.email, 200).toLowerCase(), phone: text(c.phone, 20) }
  const digits = customer.phone.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '')
  if (customer.name.length < 2) throw bad('Please enter your full name.')
  if (!EMAIL_RE.test(customer.email)) throw bad('Please enter a valid email address.')
  if (!/^[6-9]\d{9}$/.test(digits)) throw bad('Please enter a valid 10-digit Indian mobile number.')
  customer.phone = digits

  const s = (body.shipment ?? {}) as Record<string, unknown>
  const notes = text(s.notes, 300)
  const shipment = {
    address: text(s.address, 300),
    city: text(s.city, 60),
    state: text(s.state, 60),
    pincode: text(s.pincode, 6),
    ...(notes ? { notes } : {}),
    method: 'standard' as const,
  }
  if (!isIndianState(shipment.state)) throw bad('Choose a valid Indian delivery state.')
  if (s.method !== undefined && s.method !== 'standard') throw bad('Standard delivery is the available delivery method.')
  if (!shipment.address || !shipment.city || !shipment.state) throw bad('Please complete the delivery address.')
  if (!/^[1-9]\d{5}$/.test(shipment.pincode)) throw bad('Please enter a valid 6-digit PIN code.')

  const idempotencyKey = text(body.idempotencyKey, 64)
  if (!/^[\w-]{16,64}$/.test(idempotencyKey)) throw bad('Please refresh the page and try again.')

  return { items, customer, shipment, idempotencyKey, couponCode: body.couponCode, expectedTotal: body.total }
}

// POST /api/orders — create an order awaiting payment and open a payment
// session. Nothing is confirmed, emailed or shipped here: that happens only
// when the payment provider's verified event arrives (see order-service).
export async function POST(req: Request) {
  let user: VerifiedUser
  try {
    user = await requireUserStrict(req)
  } catch (e) {
    return authErrorResponse(e)
  }

  const provider = getPaymentProvider(req)
  if (!provider) {
    return NextResponse.json(
      { ok: false, code: 'PAYMENTS_UNAVAILABLE', error: 'Online payment is not available yet, so we can’t take orders right now. Your cart is saved.' },
      { status: 503 },
    )
  }
  if (!isMongoConfigured) return notConfigured()
  if (!perCustomer.take(user.uid)) {
    return orderErrorResponse(new OrderError(429, 'TOO_MANY_ATTEMPTS', 'Too many attempts. Please wait a few minutes and try again.'))
  }
  return oneAtATime(user.uid, () => placeOrder(req, user, provider))
}

/** Answer a repeated submission with its order, unless it asks for something else. */
async function repeated(db: Db, provider: PaymentProvider, order: OrderDoc, input: ReturnType<typeof parseCheckout>) {
  const quantities = (items: Array<{ id: number; quantity: number }>) => {
    const byId = new Map<number, number>()
    for (const { id, quantity } of items) byId.set(id, (byId.get(id) ?? 0) + quantity)
    return JSON.stringify([...byId].sort(([a], [b]) => a - b))
  }
  const same =
    quantities(order.items) === quantities(input.items) &&
    order.total === input.expectedTotal &&
    (order.couponCode ?? '') === normalizeCouponCode(input.couponCode) &&
    isDeepStrictEqual(order.customer, input.customer) &&
    isDeepStrictEqual(order.shipment, input.shipment)
  if (!same) throw new OrderError(409, 'ORDER_CHANGED', 'Your order has changed since you first sent it. Please try again.')
  return NextResponse.json({ ok: true, ...(await startPayment(db, provider, order)) })
}

async function placeOrder(req: Request, user: VerifiedUser, provider: PaymentProvider): Promise<NextResponse> {
  try {
    const input = parseCheckout(await readJsonObject(req))
    const db = await getDb()
    await ensureOrderIndexes(db)
    await expireUnpaidOrders(db)
    const col = db.collection<OrderDoc>('orders')

    // A retried or double-clicked submission returns the order it created.
    const existing = await col.findOne({ uid: user.uid, idempotencyKey: input.idempotencyKey })
    if (existing) return await repeated(db, provider, existing, input)

    const open = await col.countDocuments({ uid: user.uid, status: 'Pending Payment' }, { limit: MAX_OPEN_UNPAID_ORDERS })
    if (open >= MAX_OPEN_UNPAID_ORDERS) {
      throw new OrderError(429, 'TOO_MANY_UNPAID', 'You have several unpaid orders. Please cancel one from My Orders first.')
    }

    const priced = await priceOrder(db, { items: input.items, couponCode: input.couponCode, state: input.shipment.state })
    if (input.expectedTotal !== priced.total) {
      // Never charge an amount the customer has not seen.
      throw new OrderError(409, 'TOTAL_CHANGED', `Prices were updated. Your new total is ₹${priced.total}. Please review and confirm.`, {
        items: priced.items, subtotal: priced.subtotal, discountAmount: priced.discountAmount, shippingFee: priced.shippingFee, total: priced.total,
      })
    }

    const id = newOrderId()
    const now = Date.now()
    await reserveStock(db, id, priced.items)
    try {
      if (priced.couponCode) await claimCoupon(db, priced.couponCode)
    } catch (e) {
      await releaseStock(db, id, priced.items)
      throw e
    }

    const order: OrderDoc = {
      _id: id,
      id,
      uid: user.uid,
      userEmail: user.email,
      createdAt: now,
      status: 'Pending Payment',
      items: priced.items,
      subtotal: priced.subtotal,
      ...(priced.couponCode ? { couponCode: priced.couponCode, discountAmount: priced.discountAmount } : {}),
      shippingFee: priced.shippingFee,
      total: priced.total,
      payment: 'online',
      paymentInfo: { provider: provider.id, status: 'created', expiresAt: now + PAYMENT_WINDOW_MS },
      customer: input.customer,
      shipment: input.shipment,
      idempotencyKey: input.idempotencyKey,
    }
    try {
      await col.insertOne(order)
    } catch (e) {
      await releaseStock(db, id, priced.items)
      await releaseCoupon(db, priced.couponCode)
      if ((e as { code?: number }).code === 11000) {
        const winner = await col.findOne({ uid: user.uid, idempotencyKey: input.idempotencyKey })
        if (winner) return await repeated(db, provider, winner, input)
      }
      throw e
    }

    try {
      return NextResponse.json({ ok: true, ...(await startPayment(db, provider, order)) })
    } catch (e) {
      await cancelOrder(db, id, ['Pending Payment'], 'payment_session_failed')
      throw e
    }
  } catch (e) {
    if (e instanceof OrderError) return orderErrorResponse(e)
    return serverErrorResponse(e, 'api/orders')
  }
}
