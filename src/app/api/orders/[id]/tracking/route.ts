import { NextResponse } from 'next/server'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import { authErrorResponse, requireUserStrict, serverErrorResponse, type VerifiedUser } from '@/lib/server-auth'
import type { OrderDoc } from '@/lib/order-service'
import { providerForShipment, ShippingError } from '@/lib/shipping'

export const dynamic = 'force-dynamic'

// GET /api/orders/:id/tracking → live courier tracking when a delivery partner
// is enabled, otherwise what the store recorded when it shipped the order.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  let user: VerifiedUser
  try {
    user = await requireUserStrict(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return NextResponse.json({ ok: false, error: 'The store database is not configured.' }, { status: 503 })
  try {
    const { id } = await params
    const db = await getDb()
    const order = await db.collection<OrderDoc>('orders').findOne({ _id: id }, { projection: { uid: 1, status: 1, shipping: 1 } })
    if (!order || (!user.isAdmin && order.uid !== user.uid)) {
      return NextResponse.json({ ok: false, error: 'Order not found.' }, { status: 404 })
    }
    const s = order.shipping
    const reference = s?.reference ?? s?.shiprocketOrderId
    const provider = providerForShipment(s?.provider)
    if (provider && s?.provider && reference) {
      const tracking = await provider.track({ ...s, provider: s.provider, reference })
      return NextResponse.json({ ok: true, tracking })
    }
    return NextResponse.json({
      ok: true,
      tracking: { currentStatus: order.status, courier: s?.courierName, awb: s?.awbCode, deliveredDate: null, activities: [] },
    })
  } catch (e) {
    if (e instanceof ShippingError) {
      console.warn('[shipping] tracking failed:', e.message)
      return NextResponse.json({ ok: false, error: 'Live tracking is unavailable right now. Please try again later.' }, { status: 502 })
    }
    return serverErrorResponse(e, 'api/orders/[id]/tracking')
  }
}
