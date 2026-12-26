import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { getDb } from '@/lib/mongodb'
import { applyPaymentEvent, type OrderDoc } from '@/lib/order-service'
import { getPaymentProvider } from '@/lib/payments'
import { authErrorResponse, readJsonObject, requireUserStrict, serverErrorResponse } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

// POST /api/payments/mock  body = { orderId, outcome } — stands in for the
// gateway's page during local previews. 404 unless the mock provider is active.
export async function POST(req: Request) {
  if (getPaymentProvider(req)?.id !== 'mock') return NextResponse.json({ ok: false }, { status: 404 })
  let user
  try {
    user = await requireUserStrict(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  try {
    const { orderId, outcome } = await readJsonObject(req)
    const order = await (await getDb()).collection<OrderDoc>('orders').findOne({ _id: String(orderId), uid: user.uid })
    if (!order) return NextResponse.json({ ok: false, error: 'Order not found.' }, { status: 404 })
    const result = await applyPaymentEvent({
      provider: 'mock',
      orderId: order._id,
      paymentId: `mockpay_${randomUUID()}`,
      amountPaise: Math.round(order.total * 100),
      currency: 'INR',
      outcome: outcome === 'paid' ? 'paid' : 'failed',
    })
    return NextResponse.json({ ok: true, result })
  } catch (e) {
    return serverErrorResponse(e, 'api/payments/mock')
  }
}
