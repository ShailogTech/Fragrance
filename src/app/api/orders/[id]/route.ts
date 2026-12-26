import { NextResponse } from 'next/server'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import { authErrorResponse, requireUserStrict, serverErrorResponse, type VerifiedUser } from '@/lib/server-auth'
import { getOrderCatalog, withLiveCatalog } from '@/lib/order-catalog'
import { cancelOrder, markShipped, type OrderDoc } from '@/lib/order-service'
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
      .findOne({ _id: id }, { projection: { idempotencyKey: 0, 'paymentInfo.sessionId': 0, 'paymentInfo.action': 0 } })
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
    const body = ((await req.json().catch(() => null)) ?? {}) as {
      status?: unknown
      tracking?: { courierName?: unknown; awbCode?: unknown }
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
