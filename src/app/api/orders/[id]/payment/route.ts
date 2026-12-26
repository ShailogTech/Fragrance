import { NextResponse } from 'next/server'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import { expireUnpaidOrders, OrderError, startPayment, type OrderDoc } from '@/lib/order-service'
import { getPaymentProvider } from '@/lib/payments'
import { authErrorResponse, requireUserStrict, serverErrorResponse, type VerifiedUser } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

const fail = (status: number, error: string) => NextResponse.json({ ok: false, error }, { status })

// GET /api/orders/:id/payment → what is needed to go on paying for one's own
// order, for example after the payment page was closed.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  let user: VerifiedUser
  try {
    user = await requireUserStrict(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return fail(503, 'The store database is not configured.')
  try {
    const db = await getDb()
    await expireUnpaidOrders(db)
    const order = await db.collection<OrderDoc>('orders').findOne({ _id: (await params).id, uid: user.uid })
    if (!order) return fail(404, 'Order not found.')
    return NextResponse.json({ ok: true, ...(await startPayment(db, getPaymentProvider(req), order)) })
  } catch (e) {
    if (e instanceof OrderError) return NextResponse.json({ ok: false, code: e.code, error: e.message }, { status: e.status })
    return serverErrorResponse(e, 'api/orders/[id]/payment')
  }
}
