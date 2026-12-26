import { NextResponse } from 'next/server'
import { readTextBody, serverErrorResponse } from '@/lib/server-auth'
import { applyPaymentEvent } from '@/lib/order-service'
import { getPaymentProvider, PaymentSignatureError } from '@/lib/payments'

export const dynamic = 'force-dynamic'

// POST /api/payments/webhook/:provider — called by the payment gateway. The
// adapter verifies the signature over the raw body before anything is read.
export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider: id } = await params
  const provider = getPaymentProvider(req)
  if (!provider || provider.id !== id) return NextResponse.json({ ok: false }, { status: 404 })
  try {
    const event = await provider.parseWebhook(req.headers, await readTextBody(req, 256 * 1024))
    const result = event ? await applyPaymentEvent(event) : 'ignored'
    return NextResponse.json({ ok: true, result })
  } catch (e) {
    if (e instanceof PaymentSignatureError) return NextResponse.json({ ok: false }, { status: 401 })
    // A 5xx makes the gateway retry; applying an event twice is harmless.
    return serverErrorResponse(e, 'api/payments/webhook')
  }
}
