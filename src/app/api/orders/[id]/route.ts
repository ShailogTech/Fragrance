import { NextResponse } from 'next/server'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import { authErrorResponse, readJsonObject, requireUserStrict, serverErrorResponse, type VerifiedUser } from '@/lib/server-auth'
import { getOrderCatalog, orderProjection, withLiveCatalog } from '@/lib/order-catalog'
import { cancelOrder, markReturned, markShipped, recordRefund, settleCourierBooking, settlePaymentNote, type OrderDoc } from '@/lib/order-service'
import { canCustomerCancel, isOrderStatus, nextAdminStatuses } from '@/lib/order-status'

export const dynamic = 'force-dynamic'

const ORDER_ID_RE = /^ORD-[A-Z0-9]{4,30}$/
const fail = (status: number, error: string) => NextResponse.json({ ok: false, error }, { status })
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

type Context = { params: Promise<{ id: string }> }

// GET /api/orders/:id → one order, visible only to its owner or an admin.
export async function GET(req: Request, { params }: Context) {
  let user: VerifiedUser
  try {
    user = await requireUserStrict(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return fail(503, 'The store database is not configured.')
  try {
    const { id } = await params
    if (!ORDER_ID_RE.test(id)) return fail(400, 'Invalid order id.')
    const db = await getDb()
    const order = await db
      .collection<OrderDoc>('orders')
      .findOne({ _id: id }, { projection: orderProjection(user.isAdmin) })
    // Same answer for missing and foreign orders: don't confirm existence.
    if (!order || (!user.isAdmin && order.uid !== user.uid)) return fail(404, 'Order not found.')
    const { _id, uid, ...rest } = order
    return NextResponse.json({
      ok: true,
      order: { ...rest, id: _id, items: withLiveCatalog(order.items, await getOrderCatalog(db)) },
    })
  } catch (e) {
    return serverErrorResponse(e, 'api/orders/[id]')
  }
}

// PATCH /api/orders/:id  body = { status, tracking?: { courierName, awbCode } }
//   admin only, once settled outside the shop:
//     { settle: 'refund', amount, reference, final? } | { settle: 'payment', note } | { settle: 'courier' }
//   admin: the transitions in lib/order-status; owner: cancel before dispatch.
export async function PATCH(req: Request, { params }: Context) {
  let user: VerifiedUser
  try {
    user = await requireUserStrict(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return fail(503, 'The store database is not configured.')
  try {
    const { id } = await params
    if (!ORDER_ID_RE.test(id)) return fail(400, 'Invalid order id.')
    const body = (await readJsonObject(req)) as {
      status?: unknown
      tracking?: { courierName?: unknown; awbCode?: unknown }
      settle?: unknown
      amount?: unknown
      reference?: unknown
      final?: unknown
      note?: unknown
    }
    if (body.settle !== undefined) {
      if (!user.isAdmin) return fail(403, 'Admin access only.')
      const db = await getDb()
      let settled = false
      if (body.settle === 'refund') {
        const reference = text(body.reference, 80)
        const amount = body.amount
        if (!reference) return fail(400, 'Enter the refund reference from your bank or payment gateway.')
        if (typeof amount !== 'number' || !(amount > 0) || !Number.isInteger(Math.round(amount * 1e6) / 1e4)) {
          return fail(400, 'Enter the refunded amount in rupees.')
        }
        settled = await recordRefund(db, id, amount, reference, body.final === true)
      } else if (body.settle === 'payment') settled = await settlePaymentNote(db, id, text(body.note, 500))
      else if (body.settle === 'courier') settled = await settleCourierBooking(db, id)
      else return fail(400, 'Unknown action.')
      if (!settled) return fail(409, 'Nothing to settle here, the reference is already recorded, or the refunds would exceed the order total. Please refresh.')
      return NextResponse.json({ ok: true })
    }
    if (!isOrderStatus(body.status)) return fail(400, 'Unknown order status.')
    const status = body.status

    const db = await getDb()
    const col = db.collection<OrderDoc>('orders')
    const order = await col.findOne({ _id: id }, { projection: { uid: 1, status: 1 } })
    if (!order || (!user.isAdmin && order.uid !== user.uid)) return fail(404, 'Order not found.')

    if (!user.isAdmin) {
      if (status !== 'Cancelled') return fail(403, 'Only cancelling is allowed.')
      if (!canCustomerCancel(order.status)) return fail(409, 'This order can no longer be cancelled. Please contact support.')
    } else if (!nextAdminStatuses(order.status).includes(status)) {
      return fail(409, `An order that is ${order.status} can't be changed to ${status}.`)
    }

    // Conditional on the status just read, so a concurrent change wins cleanly.
    let done: boolean
    if (status === 'Cancelled') {
      done = Boolean(await cancelOrder(db, id, [order.status], user.isAdmin ? 'cancelled_by_store' : 'cancelled_by_customer'))
    } else if (status === 'Shipped') {
      done = await markShipped(db, id, [order.status], {
        courierName: text(body.tracking?.courierName, 60),
        awbCode: text(body.tracking?.awbCode, 40).replace(/[^\w-]/g, ''),
      })
    } else if (status === 'Returned') {
      done = await markReturned(db, id, [order.status])
    } else {
      const res = await col.updateOne({ _id: id, status: order.status }, { $set: { status, updatedAt: Date.now() } })
      done = res.modifiedCount === 1
    }
    if (!done) return fail(409, 'This order was just updated. Please refresh and try again.')
    return NextResponse.json({ ok: true, status })
  } catch (e) {
    return serverErrorResponse(e, 'api/orders/[id]')
  }
}
