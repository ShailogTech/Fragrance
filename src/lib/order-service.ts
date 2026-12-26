// Order lifecycle on the server: pricing, stock, payment and cancellation.
//
// Works on a standalone MongoDB (no transactions). Two rules make that safe:
//   • Stock is held in a ledger on the product itself, so taking and giving
//     back units are single atomic updates and giving back twice is a no-op.
//   • Every status change is conditional on the previous status, so exactly
//     one caller wins and only the winner runs the follow-up work.

import { randomBytes } from 'node:crypto'
import type { Db } from 'mongodb'
import { recordActivity } from './activity-log'
import { isProductVisible, parseProductPrice } from './catalog-data'
import { disabledCategories, invalidateCatalog, seedCatalogIfEmpty, type ProductDoc as CatalogDoc } from './catalog-server'
import { SHIPPING_EXPRESS, SHIPPING_STANDARD } from './constants'
import { evaluateCoupon, normalizeCouponCode, type CouponRecord } from './coupons'
import { sendOrderConfirmation, sendOwnerNewOrderAlert, sendShippingNotification, type MailOrderView } from './mailer'
import { getDb } from './mongodb'
import type { OrderStatus } from './order-status'
import type { PaymentEvent } from './payments/types'
import { getSettings } from './settings'
import { getShippingProvider, type ShipmentRecord } from './shipping'

/** How long unpaid orders keep their stock. */
export const PAYMENT_WINDOW_MS = 20 * 60 * 1000
export const MAX_OPEN_UNPAID_ORDERS = 3

export interface OrderItem {
  id: number
  name: string
  price: number
  quantity: number
}

export interface OrderDoc {
  _id: string
  id: string
  uid?: string
  userEmail?: string
  createdAt: number
  updatedAt?: number
  status: string
  items: OrderItem[]
  subtotal?: number
  discountAmount?: number
  couponCode?: string
  shippingFee?: number
  total: number
  payment?: string
  paymentInfo?: {
    provider: string
    status: 'created' | 'paid' | 'failed'
    sessionId?: string
    paymentId?: string
    paidAt?: number
    expiresAt?: number
    refundDue?: boolean
    /** What the provider told the browser to do next, for resuming a payment. */
    action?: unknown
    /** Money that does not match the order; the shop has to look at it. */
    reviewNote?: string
  }
  customer?: { name: string; email: string; phone: string }
  shipment?: { address: string; city: string; state: string; pincode: string; notes?: string; method: 'standard' | 'express' }
  shipping?: Partial<ShipmentRecord> & { shiprocketOrderId?: string }
  /** Courier booking for goods that will not be sent this way; cancel it by hand. */
  courierCancelDue?: string
  cancelReason?: string
  idempotencyKey?: string
}

type ProductDoc = CatalogDoc & {
  reservations?: Array<{ orderId: string; quantity: number; at: number }>
}

export class OrderError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: Record<string, unknown>,
  ) {
    super(message)
  }
}

const orders = (db: Db) => db.collection<OrderDoc>('orders')
const products = (db: Db) => db.collection<ProductDoc>('products')
const coupons = (db: Db) => db.collection<CouponRecord>('coupons')

export function newOrderId(): string {
  const random = BigInt(`0x${randomBytes(6).toString('hex')}`).toString(36).toUpperCase()
  return `ORD-${Date.now().toString(36).toUpperCase()}${random}`.slice(0, 34)
}

// ── Indexes ───────────────────────────────────────────────────────────────

let indexesReady: Promise<void> | null = null

/** Create the indexes order queries and idempotency depend on (once). */
export function ensureOrderIndexes(db: Db): Promise<void> {
  indexesReady ??= (async () => {
    await orders(db).createIndexes([
      { key: { uid: 1, createdAt: -1 } },
      { key: { createdAt: -1 } },
      { key: { status: 1, 'paymentInfo.expiresAt': 1 } },
      {
        key: { uid: 1, idempotencyKey: 1 },
        unique: true,
        partialFilterExpression: { idempotencyKey: { $type: 'string' } },
      },
    ])
    await coupons(db)
      .createIndex({ code: 1 })
      .catch((e) => console.warn('[orders] coupon index:', (e as Error).message))
  })().catch((e) => {
    indexesReady = null
    throw e
  })
  return indexesReady
}

// ── Pricing ───────────────────────────────────────────────────────────────

export interface PricedOrder {
  items: OrderItem[]
  subtotal: number
  discountAmount: number
  couponCode?: string
  shippingFee: number
  total: number
}

/** Price a cart from the catalog. Client prices are never consulted. */
export async function priceOrder(
  db: Db,
  input: { items: Array<{ id: number; quantity: number }>; couponCode?: unknown; method: 'standard' | 'express' },
): Promise<PricedOrder> {
  const quantities = new Map<number, number>()
  for (const { id, quantity } of input.items) quantities.set(id, (quantities.get(id) ?? 0) + quantity)

  const find = () =>
    products(db)
      .find(
        { _id: { $in: [...quantities.keys()] } },
        { projection: { id: 1, name: 1, price: 1, stock: 1, status: 1, visible: 1, category: 1 } },
      )
      .toArray()
  let docs = await find()
  if (docs.length === 0 && (await products(db).estimatedDocumentCount()) === 0) {
    await seedCatalogIfEmpty(products(db) as never)
    docs = await find()
  }
  const byId = new Map(docs.map((p) => [p._id, p]))
  const disabled = await disabledCategories()

  const items: OrderItem[] = []
  let subtotal = 0
  for (const [id, quantity] of quantities) {
    const product = byId.get(id)
    if (!product || !isProductVisible({ ...product, id }) || disabled.has(product.category?.trim().toLowerCase())) {
      throw new OrderError(409, 'ITEM_UNAVAILABLE', 'An item in your cart is no longer sold. Please remove it to continue.', { productId: id })
    }
    if (quantity > 99) {
      throw new OrderError(400, 'QUANTITY_LIMIT', `You can order up to 99 of ${product.name}.`, { productId: id })
    }
    const available = product.status === 'Out of Stock' ? 0 : Math.max(0, Number(product.stock) || 0)
    if (available < quantity) throw outOfStock(product.name, id, available)
    const price = parseProductPrice(product.price)
    if (price <= 0) {
      throw new OrderError(409, 'ITEM_UNAVAILABLE', `${product.name} has no price right now. Please remove it to continue.`, { productId: id })
    }
    subtotal += price * quantity
    items.push({ id, name: product.name, price, quantity })
  }

  const { minOrderValue } = await getSettings()
  if (subtotal < minOrderValue) {
    throw new OrderError(400, 'BELOW_MINIMUM', `Minimum order value is ₹${minOrderValue}.`)
  }

  let discountAmount = 0
  let couponCode: string | undefined
  const code = normalizeCouponCode(input.couponCode)
  if (code) {
    const result = evaluateCoupon(await coupons(db).findOne({ code }), subtotal)
    if (!result.ok) throw new OrderError(400, 'COUPON_INVALID', result.error)
    discountAmount = result.discountAmount
    couponCode = result.coupon.code
  }

  const shippingFee = input.method === 'express' ? SHIPPING_EXPRESS : SHIPPING_STANDARD
  return {
    items,
    subtotal,
    discountAmount,
    couponCode,
    shippingFee,
    total: Math.max(0, subtotal - discountAmount) + shippingFee,
  }
}

function outOfStock(name: string, productId: number, available: number): OrderError {
  return new OrderError(
    409,
    'OUT_OF_STOCK',
    available > 0 ? `Only ${available} of ${name} left. Please reduce the quantity.` : `${name} just sold out. Please remove it to continue.`,
    { productId, available },
  )
}

// ── Stock ledger ──────────────────────────────────────────────────────────

export async function reserveStock(db: Db, orderId: string, items: OrderItem[]): Promise<void> {
  try {
    for (const { id, quantity, name } of items) {
      const res = await products(db).updateOne(
        { _id: id, stock: { $gte: quantity }, status: { $ne: 'Out of Stock' }, 'reservations.orderId': { $ne: orderId } },
        { $inc: { stock: -quantity }, $push: { reservations: { orderId, quantity, at: Date.now() } } },
      )
      if (res.modifiedCount !== 1) {
        const now = await products(db).findOne({ _id: id }, { projection: { stock: 1, status: 1 } })
        throw outOfStock(name, id, now?.status === 'Out of Stock' ? 0 : Math.max(0, now?.stock ?? 0))
      }
    }
  } catch (e) {
    await releaseStock(db, orderId, items)
    throw e
  }
  invalidateCatalog()
}

/** Return an order's units to sale. Safe to call repeatedly. */
export async function releaseStock(db: Db, orderId: string, items: OrderItem[]): Promise<void> {
  for (const { id, quantity } of items) {
    await products(db).updateOne(
      { _id: id, 'reservations.orderId': orderId },
      { $inc: { stock: quantity }, $pull: { reservations: { orderId } } },
    )
  }
  invalidateCatalog()
}

/** The units have left the building: close the ledger entry. */
async function consumeStock(db: Db, orderId: string): Promise<void> {
  await products(db).updateMany({ 'reservations.orderId': orderId }, { $pull: { reservations: { orderId } } })
}

export async function claimCoupon(db: Db, code: string): Promise<void> {
  const res = await coupons(db).updateOne(
    {
      code,
      active: true,
      $or: [
        { usageLimit: { $not: { $gt: 0 } } },
        { $expr: { $lt: [{ $ifNull: ['$usedCount', 0] }, '$usageLimit'] } },
      ],
    } as never,
    { $inc: { usedCount: 1 } },
  )
  if (res.modifiedCount !== 1) {
    throw new OrderError(409, 'COUPON_INVALID', 'This coupon has just reached its usage limit.')
  }
}

export async function releaseCoupon(db: Db, code: string | undefined): Promise<void> {
  if (code) await coupons(db).updateOne({ code, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } })
}

// ── Transitions ───────────────────────────────────────────────────────────

/**
 * Cancel an order if it is still in one of `from`. Returns the order when this
 * call cancelled it, or null when something else moved it first.
 */
export async function cancelOrder(db: Db, id: string, from: readonly string[], reason: string): Promise<OrderDoc | null> {
  const before = await orders(db).findOneAndUpdate(
    { _id: id, status: { $in: [...from] } },
    { $set: { status: 'Cancelled' satisfies OrderStatus, cancelReason: reason, updatedAt: Date.now() } },
    { returnDocument: 'before' },
  )
  if (!before) return null
  if (before.paymentInfo?.status === 'paid') {
    await orders(db).updateOne({ _id: id }, { $set: { 'paymentInfo.refundDue': true } })
  }
  const booking = before.shipping?.reference ?? before.shipping?.shiprocketOrderId
  if (booking) await orders(db).updateOne({ _id: id }, { $set: { courierCancelDue: booking } })
  await releaseStock(db, id, before.items ?? [])
  await releaseCoupon(db, before.couponCode)
  return before
}

let lastSweep = 0

/** Cancel unpaid orders whose payment window has closed (throttled). */
export async function expireUnpaidOrders(db: Db, force = false): Promise<void> {
  const now = Date.now()
  if (!force && now - lastSweep < 30_000) return
  lastSweep = now
  const stale = await orders(db)
    .find({ status: 'Pending Payment', 'paymentInfo.expiresAt': { $lt: now } }, { projection: { _id: 1 } })
    .limit(200)
    .toArray()
  for (const { _id } of stale) await cancelOrder(db, _id, ['Pending Payment'], 'payment_expired')

  // A reservation without an open order means the server stopped half-way
  // through placing or cancelling it: give the units back.
  const held = await products(db)
    .find({ 'reservations.at': { $lt: now - 2 * PAYMENT_WINDOW_MS } }, { projection: { reservations: 1 } })
    .toArray()
  const old = held.flatMap((p) => (p.reservations ?? []).filter((r) => r.at < now - 2 * PAYMENT_WINDOW_MS).map((r) => ({ ...r, id: p._id })))
  if (old.length === 0) return
  const open = new Set(
    await orders(db).distinct('_id', { _id: { $in: old.map((r) => r.orderId) }, status: { $ne: 'Cancelled' } }),
  )
  for (const { orderId, quantity, id } of old) {
    if (!open.has(orderId)) await releaseStock(db, orderId, [{ id, quantity, name: '', price: 0 }])
  }
}

/** What the browser needs to pay for an order that is still reserved. */
export function openPayment(order: OrderDoc) {
  if (order.status !== 'Pending Payment') {
    throw order.status === 'Cancelled'
      ? new OrderError(409, 'ORDER_CLOSED', 'That order has expired and nothing was charged. Please order again.')
      : new OrderError(409, 'ORDER_CLOSED', 'This order is already paid. You can find it in My Orders.')
  }
  return {
    order: { id: order._id, status: order.status, total: order.total, expiresAt: order.paymentInfo?.expiresAt },
    payment: { provider: order.paymentInfo?.provider ?? '', action: order.paymentInfo?.action ?? null },
  }
}

export type PaymentResult = 'paid' | 'failed' | 'duplicate' | 'refund_due' | 'review' | 'unknown_order'

/** Apply a payment outcome that a provider adapter has already verified. */
export async function applyPaymentEvent(event: PaymentEvent): Promise<PaymentResult> {
  const db = await getDb()
  const order = await orders(db).findOne({ _id: event.orderId })
  if (!order || order.paymentInfo?.provider !== event.provider) return 'unknown_order'
  if (order.paymentInfo.status === 'paid') {
    if (event.outcome !== 'paid' || event.paymentId === order.paymentInfo.paymentId) return 'duplicate'
    return flagForReview(db, order, `Paid twice: a second payment ${event.paymentId} of ₹${event.amountPaise / 100}.`)
  }

  if (event.outcome === 'failed') {
    await orders(db).updateOne(
      { _id: order._id, status: 'Pending Payment', 'paymentInfo.status': { $ne: 'paid' } },
      { $set: { 'paymentInfo.status': 'failed', updatedAt: Date.now() } },
    )
    return 'failed'
  }

  if (event.amountPaise !== Math.round(order.total * 100)) {
    return flagForReview(db, order, `Payment ${event.paymentId} was ₹${event.amountPaise / 100} instead of ₹${order.total}.`)
  }

  const paid = { 'paymentInfo.status': 'paid' as const, 'paymentInfo.paymentId': event.paymentId, 'paymentInfo.paidAt': Date.now(), updatedAt: Date.now() }
  const updated = await orders(db).findOneAndUpdate(
    { _id: order._id, status: 'Pending Payment', 'paymentInfo.status': { $ne: 'paid' } },
    { $set: { status: 'Processing' satisfies OrderStatus, ...paid } },
    { returnDocument: 'after' },
  )
  if (!updated) {
    // The order was cancelled (or expired) while the customer was paying.
    const late = await orders(db).updateOne(
      { _id: order._id, status: 'Cancelled', 'paymentInfo.status': { $ne: 'paid' } },
      { $set: { ...paid, 'paymentInfo.refundDue': true } },
    )
    return late.modifiedCount === 1 ? 'refund_due' : 'duplicate'
  }

  // The ordered lines leave the saved cart even if the customer never returns
  // from the payment page. Anything added since stays.
  await db
    .collection<{ _id: string; items: OrderItem[] }>('carts')
    .updateOne({ _id: updated.uid }, { $pull: { items: { id: { $in: updated.items.map((i) => i.id) } } } })
    .catch((e: Error) => console.error('[orders] cart cleanup failed:', e.message))

  await recordActivity({
    type: 'order',
    label: `New order #${updated._id}`,
    detail: `${updated.customer?.name ?? ''} · ₹${updated.total.toLocaleString('en-IN')}`,
    target: 'orders',
    ref: `order:${updated._id}`,
  })
  void bookShipment(updated)
  void Promise.allSettled([sendOrderConfirmation(toMailView(updated)), sendOwnerNewOrderAlert(toMailView(updated))])
  return 'paid'
}

/** Money arrived that cannot be matched to the order: keep it visible to the shop. */
async function flagForReview(db: Db, order: OrderDoc, reviewNote: string): Promise<PaymentResult> {
  console.error(`[payments] ${order._id}: ${reviewNote}`)
  const res = await orders(db).updateOne(
    { _id: order._id, 'paymentInfo.reviewNote': { $ne: reviewNote } },
    { $set: { 'paymentInfo.reviewNote': reviewNote, updatedAt: Date.now() } },
  )
  if (res.modifiedCount === 1) {
    await recordActivity({ type: 'order', label: `Check payment for #${order._id}`, detail: reviewNote, target: 'orders', ref: `payment-review:${order._id}` })
  }
  return 'review'
}

/** Mark shipped, recording a manually entered courier when one is given. */
export async function markShipped(
  db: Db,
  id: string,
  from: readonly string[],
  tracking?: { courierName?: string; awbCode?: string },
): Promise<boolean> {
  const set: Record<string, unknown> = { status: 'Shipped' satisfies OrderStatus, updatedAt: Date.now() }
  if (tracking?.courierName) set['shipping.courierName'] = tracking.courierName
  if (tracking?.awbCode) set['shipping.awbCode'] = tracking.awbCode
  const updated = await orders(db).findOneAndUpdate(
    { _id: id, status: { $in: [...from] } },
    { $set: set },
    { returnDocument: 'after' },
  )
  if (!updated) return false
  await consumeStock(db, id)
  void sendShippingNotification(toMailView(updated))
  return true
}

// Best-effort: a courier outage never blocks a paid order.
async function bookShipment(order: OrderDoc): Promise<void> {
  const provider = getShippingProvider()
  if (!provider || !order.customer || !order.shipment) return
  try {
    const shipping = await provider.createShipment({
      orderId: order._id,
      createdAt: order.createdAt,
      total: order.total,
      customer: order.customer,
      address: {
        line: order.shipment.address,
        city: order.shipment.city,
        state: order.shipment.state,
        pincode: order.shipment.pincode,
        notes: order.shipment.notes,
      },
      items: order.items.map(({ name, quantity, price }) => ({ name, quantity, price })),
    })
    if (!shipping.reference) return
    const col = orders(await getDb())
    // The order may have been cancelled, or shipped by hand, in the meantime.
    const saved = await col.updateOne(
      { _id: order._id, status: { $in: ['Processing', 'Confirmed'] } },
      { $set: { shipping } },
    )
    if (saved.matchedCount === 0) await col.updateOne({ _id: order._id }, { $set: { courierCancelDue: shipping.reference } })
  } catch (e) {
    console.warn(`[shipping] ${provider.id} could not book ${order._id}:`, (e as Error).message)
  }
}

function toMailView(order: OrderDoc): MailOrderView {
  return { id: order._id, total: order.total, items: order.items, customer: order.customer, shipment: order.shipment, shipping: order.shipping }
}
