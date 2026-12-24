import { NextResponse } from 'next/server'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import { adminProductsSeed } from '@/lib/catalog-data'
import { AuthError, authErrorResponse, requireUser, type VerifiedUser, serverErrorResponse } from '@/lib/server-auth'
import { getSettings } from '@/lib/settings'
import { MIN_ORDER_VALUE, SHIPPING_EXPRESS, SHIPPING_STANDARD } from '@/lib/constants'
import { createShiprocketOrder, ShiprocketError, type ShippingOrderInput } from '@/lib/shiprocket'
import {
  sendOrderConfirmation, sendOwnerNewOrderAlert, type MailOrderView,
} from '@/lib/mailer'
import { getOrderCatalog, withLiveCatalog } from '@/lib/order-catalog'
import { recordActivity } from '@/lib/activity-log'
import { evaluateCoupon, normalizeCouponCode, type CouponRecord } from '@/lib/coupons'

export const dynamic = 'force-dynamic'

interface OrderItemDoc {
  id?: number
  name?: string
  price?: number
  quantity?: number
}

interface OrderDoc {
  _id: string
  id?: string
  uid?: string
  userEmail?: string
  createdAt?: number
  total?: number
  subtotal?: number
  discountAmount?: number
  couponCode?: string
  payment?: string
  items?: OrderItemDoc[]
  customer?: { name?: string; email?: string; phone?: string }
  shipment?: {
    address?: string
    city?: string
    state?: string
    pincode?: string
    notes?: string
    method?: string
  }
  [key: string]: unknown
}

function notConfigured() {
  return NextResponse.json(
    { ok: false, error: 'MONGODB_URI not set on the server.' },
    { status: 503 },
  )
}

const EMAIL_RE = /^\S+@\S+\.\S+$/
const ORDER_ID_RE = /^ORD-[A-Z0-9]{4,30}$/
// Online payments only — COD is not offered.
const PAYMENT_METHODS = new Set(['upi', 'card'])

async function minOrderValue(): Promise<number> {
  if (!isMongoConfigured) return MIN_ORDER_VALUE
  try {
    const settings = await getSettings()
    return settings.minOrderValue || MIN_ORDER_VALUE
  } catch {
    return MIN_ORDER_VALUE
  }
}

// GET /api/orders            (Bearer token) → that user's orders
// GET /api/orders?all=1      (admin Bearer) → all orders
export async function GET(req: Request) {
  let user
  try {
    user = await requireUser(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!user) {
    return NextResponse.json({ ok: false, error: 'Sign-in required.' }, { status: 401 })
  }
  if (!isMongoConfigured) return notConfigured()

  try {
    const url = new URL(req.url)
    const all = url.searchParams.get('all')
    const db = await getDb()
    const col = db.collection<OrderDoc>('orders')

    let docs
    if (all === '1' && user.isAdmin) {
      docs = await col.find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray()
    } else {
      docs = await col.find({ uid: user.uid }, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray()
    }
    // Overlay current catalog names/images on historical line snapshots.
    const catalog = await getOrderCatalog(db)
    const orders = docs.map((doc) => ({
      ...doc,
      items: withLiveCatalog(doc.items, catalog),
    }))
    return NextResponse.json({ ok: true, orders })
  } catch (e) {
    return serverErrorResponse(e, 'api/orders')
  }
}

// POST /api/orders — record a placed order (and push it to Shiprocket when
// configured). Requires an authenticated customer session. Item prices and
// the total are recomputed server-side from the product catalog — client
// values are never trusted.
export async function POST(req: Request) {
  let user: VerifiedUser | null = null
  try {
    user = await requireUser(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!user) {
    return NextResponse.json(
      { ok: false, error: 'Authentication required to place an order.' },
      { status: 401 },
    )
  }

  let order: OrderDoc
  try {
    order = (await req.json()) as OrderDoc
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 })
  }

  if (!order?.id || typeof order.id !== 'string' || !ORDER_ID_RE.test(order.id)) {
    return NextResponse.json({ ok: false, error: 'Invalid order id.' }, { status: 400 })
  }

  const minimum = await minOrderValue()
  if (typeof order.total !== 'number' || !Number.isFinite(order.total) || order.total < 0) {
    return NextResponse.json(
      { ok: false, error: 'Invalid order total.' },
      { status: 400 },
    )
  }
  if (order.payment === 'cod' || order.payment === 'COD') {
    return NextResponse.json(
      { ok: false, error: 'Cash on Delivery is not available. Please pay online via UPI or card.' },
      { status: 400 },
    )
  }
  if (typeof order.payment === 'string' && order.payment && !PAYMENT_METHODS.has(order.payment)) {
    return NextResponse.json({ ok: false, error: 'Unsupported payment method.' }, { status: 400 })
  }

  // Shape and contact/address validation applies to every order.
  if (!Array.isArray(order.items) || order.items.length === 0 || order.items.length > 50) {
    return NextResponse.json({ ok: false, error: 'Order must contain 1-50 items.' }, { status: 400 })
  }
  for (const it of order.items) {
    const qty = Number(it?.quantity)
    if (!Number.isFinite(Number(it?.id)) || typeof it?.name !== 'string' || !Number.isFinite(qty) || qty < 1 || qty > 99) {
      return NextResponse.json({ ok: false, error: 'Invalid order items.' }, { status: 400 })
    }
  }
  const custEmail = String(order.customer?.email || user.email || '').trim().toLowerCase()
  const custName = String(order.customer?.name || '').trim()
  const custPhone = String(order.customer?.phone || '').replace(/[^\d]/g, '')
  if (!custName || !EMAIL_RE.test(custEmail) || custPhone.length < 10) {
    return NextResponse.json({ ok: false, error: 'Valid customer name, email, and phone are required.' }, { status: 400 })
  }
  const shipAddress = String(order.shipment?.address || '').trim()
  const shipCity = String(order.shipment?.city || '').trim()
  const shipState = String(order.shipment?.state || '').trim()
  const shipPincode = String(order.shipment?.pincode || '').trim()
  if (!shipAddress || !shipCity || !shipState || !/^\d{6}$/.test(shipPincode)) {
    return NextResponse.json({ ok: false, error: 'Valid shipping address and 6-digit pincode are required.' }, { status: 400 })
  }

  if (!isMongoConfigured) return notConfigured()

  try {
    const db = await getDb()

    // Authoritative pricing: recompute every line from the catalog, apply an
    // optional coupon if provided, and rebuild the total. Unknown product ids
    // or tampered prices are rejected.
    const priced = await priceOrder(db, order)
    if (!priced.ok) {
      return NextResponse.json({ ok: false, error: priced.error }, { status: 400 })
    }

    // Field allowlist: only these keys ever reach the database document.
    const safeOrder: OrderDoc & { id: string } = {
      _id: order.id,
      id: order.id,
      items: priced.items,
      subtotal: priced.subtotal,
      ...(priced.couponCode ? { couponCode: priced.couponCode, discountAmount: priced.discountAmount } : {}),
      total: priced.total,
      status: 'Processing',
      payment: typeof order.payment === 'string' && PAYMENT_METHODS.has(order.payment)
        ? order.payment
        : undefined,
      // Identity comes from the verified token, never from the payload.
      uid: user?.uid,
      userEmail: user
        ? user.email
        : (order.userEmail || order.customer?.email || '').toString().toLowerCase().slice(0, 200),
      createdAt: Number(order.createdAt) || Date.now(),
      customer: pickCustomer(order.customer),
      shipment: pickShipment(order.shipment),
    }

    await db.collection<OrderDoc>('orders').updateOne(
      { _id: order.id },
      { $set: { ...safeOrder, _id: order.id } },
      { upsert: true },
    )

    // Best-effort: increment coupon usage count if a valid coupon was applied.
    if (priced.couponCode) {
      await db.collection<CouponRecord>('coupons').updateOne(
        { code: priced.couponCode },
        { $inc: { usedCount: 1 }, $set: { updatedAt: new Date().toISOString() } } as never,
      )
    }

    // Best-effort audit entry for the admin Recent Activity feed.
    await recordActivity({
      type: 'order',
      label: `New order #${safeOrder.id}`,
      detail: [safeOrder.customer?.name, `₹${Math.round(safeOrder.total ?? 0).toLocaleString('en-IN')}`]
        .filter(Boolean)
        .join(' · '),
      target: 'orders',
      ref: `order:${safeOrder.id}`,
    })

    // Best-effort: create the Shiprocket shipment; failures never block
    // the order. The result is stored on the order document.
    void attachShipping(safeOrder)

    // Best-effort notifications: customer confirmation + owner alert.
    void notifyNewOrder(safeOrder)

    return NextResponse.json({
      ok: true,
      subtotal: priced.subtotal,
      discountAmount: priced.discountAmount,
      couponCode: priced.couponCode,
      total: priced.total,
    })
  } catch (e) {
    return serverErrorResponse(e, 'api/orders')
  }
}

const str = (v: unknown, max: number): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined

function pickCustomer(c: OrderDoc['customer']): OrderDoc['customer'] {
  if (!c) return undefined
  return {
    name: str(c.name, 100),
    email: str(c.email, 200)?.toLowerCase(),
    phone: str(c.phone, 20),
  }
}

function pickShipment(s: OrderDoc['shipment']): OrderDoc['shipment'] {
  if (!s) return undefined
  return {
    address: str(s.address, 300),
    city: str(s.city, 60),
    state: str(s.state, 60),
    pincode: str(s.pincode, 6),
    notes: str(s.notes, 300),
    method: s.method === 'express' ? 'express' : 'standard',
  }
}

interface PricedOrder {
  ok: true
  items: OrderItemDoc[]
  subtotal: number
  discountAmount: number
  couponCode?: string
  total: number
}

async function priceOrder(
  db: Awaited<ReturnType<typeof getDb>>,
  order: OrderDoc,
): Promise<PricedOrder | { ok: false; error: string }> {
  const col = db.collection<{ _id: number; name?: string; price?: unknown }>('products')
  let catalog = await col.find({}, { projection: { name: 1, price: 1 } }).toArray()
  if (catalog.length === 0) {
    await col.insertMany(adminProductsSeed.map((p) => ({ ...p, _id: p.id })))
    catalog = await col.find({}, { projection: { name: 1, price: 1 } }).toArray()
  }
  const byId = new Map(catalog.map((p) => [p._id, p]))

  const items: OrderItemDoc[] = []
  let subtotal = 0
  for (const it of order.items ?? []) {
    const product = byId.get(Number(it?.id))
    if (!product) {
      return { ok: false, error: 'Some items in your cart are no longer available. Please refresh and try again.' }
    }
    const quantity = Math.min(99, Math.max(1, Math.round(Number(it?.quantity) || 1)))
    const unitPrice = parseCatalogPrice(product.price)
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      return { ok: false, error: 'A product price is unavailable. Please contact support.' }
    }
    subtotal += unitPrice * quantity
    items.push({ id: product._id, name: product.name || 'Item', price: unitPrice, quantity })
  }

  const minimum = await minOrderValue()
  if (subtotal < minimum) {
    return { ok: false, error: `Minimum order value is ₹${minimum}.` }
  }

  // Optional coupon validation — if no coupon code is entered, checkout proceeds normally.
  let discountAmount = 0
  let couponCode: string | undefined
  const normalizedCode = normalizeCouponCode(order.couponCode)
  if (normalizedCode) {
    const coupon = await db.collection<CouponRecord>('coupons').findOne({ code: normalizedCode })
    const evalResult = evaluateCoupon(coupon, subtotal)
    if (!evalResult.ok) {
      return { ok: false, error: evalResult.error }
    }
    discountAmount = evalResult.discountAmount
    couponCode = evalResult.coupon.code
  }

  // Flat shipping fee for every order — there is no free-shipping tier.
  const shippingFee = pickShipment(order.shipment)?.method === 'express'
    ? SHIPPING_EXPRESS
    : SHIPPING_STANDARD
  const total = Math.max(0, subtotal - discountAmount) + shippingFee
  return { ok: true, items, subtotal, discountAmount, couponCode, total }
}

function parseCatalogPrice(price: unknown): number {
  if (typeof price === 'number') return price
  if (typeof price !== 'string') return NaN
  const n = Number.parseInt(price.replace(/[^\d]/g, ''), 10)
  return Number.isFinite(n) ? n : NaN
}

async function attachShipping(order: OrderDoc & { id: string }): Promise<void> {
  try {
    const result = await createShiprocketOrder({
      id: order.id,
      createdAt: order.createdAt ?? Date.now(),
      total: Number(order.total) || 0,
      payment: typeof order.payment === 'string' ? order.payment : undefined,
      customer: order.customer as ShippingOrderInput['customer'],
      shipment: order.shipment as ShippingOrderInput['shipment'],
      items: (order.items ?? []).map((it) => ({
        name: String(it?.name ?? 'Item'),
        quantity: Number(it?.quantity) || 1,
        price: Number(it?.price) || 0,
      })),
    })
    if (!result.shiprocketOrderId) return
    const db = await getDb()
    const shipping: Record<string, unknown> = {
      provider: 'shiprocket',
      shiprocketOrderId: result.shiprocketOrderId,
      shipmentId: result.shipmentId,
      awbCode: result.awbCode,
      courierName: result.courierName,
      status: result.status || 'NEW',
    }
    await db.collection<OrderDoc>('orders').updateOne(
      { _id: order.id },
      { $set: { shipping } },
    )
  } catch (e) {
    if (e instanceof ShiprocketError && (e.status === 503 || e.status === 0)) return // not configured
    console.warn(`[shiprocket] could not create shipment for ${order.id}:`, (e as Error).message)
  }
}

function toMailView(order: OrderDoc): MailOrderView {
  return {
    id: String(order.id),
    total: Number(order.total) || 0,
    items: (order.items ?? []).map((it) => ({
      name: String(it?.name ?? 'Item'),
      quantity: Number(it?.quantity) || 1,
      price: Number(it?.price) || 0,
    })),
    customer: order.customer as MailOrderView['customer'],
    shipment: order.shipment as MailOrderView['shipment'],
    shipping: order.shipping as MailOrderView['shipping'],
  }
}

async function notifyNewOrder(order: OrderDoc): Promise<void> {
  const view = toMailView(order)
  await Promise.allSettled([
    sendOrderConfirmation(view),
    sendOwnerNewOrderAlert(view),
  ])
}
