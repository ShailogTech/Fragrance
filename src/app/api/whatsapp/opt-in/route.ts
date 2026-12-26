import { NextResponse } from 'next/server'
import {
  assertSameOrigin,
  authErrorResponse,
  clientAddress,
  createLimiter,
  readJsonObject,
} from '@/lib/server-auth'
import { getProductionSiteUrl, normalizeIndianWhatsAppNumber } from '@/lib/whatsapp'

export const dynamic = 'force-dynamic'

// Every greeting is a paid message to a number nobody has verified, so besides
// one greeting per number a day, senders and the total are capped as well.
const DAY_MS = 24 * 60 * 60 * 1000
const perAddress = createLimiter('whatsapp:address', 5, 60 * 60 * 1000)
const perNumber = createLimiter('whatsapp:number', 1, DAY_MS)
const total = createLimiter('whatsapp:total', 200, DAY_MS)

const fail = (status: number, error: string, extra: Record<string, unknown> = {}) =>
  NextResponse.json({ ok: false, error, ...extra }, { status })

// POST /api/whatsapp/opt-in  body = { phone, consent: true }
export async function POST(req: Request) {
  try {
    assertSameOrigin(req)
    const body = await readJsonObject(req, 4 * 1024)
    if (body.consent !== true) return fail(400, 'Please tick the consent box before we message you on WhatsApp.')
    const { valid, e164, error } = normalizeIndianWhatsAppNumber(typeof body.phone === 'string' ? body.phone : '')
    if (!valid || !e164) return fail(400, error || 'Please enter a valid 10-digit Indian mobile number.')

    const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim()
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
    const templateName = process.env.WHATSAPP_GREETING_TEMPLATE_NAME?.trim()
    if (!accessToken || !phoneNumberId || !templateName) {
      return fail(503, 'WhatsApp greetings are not available yet, so nothing was sent and your number was not saved. You can still message us on WhatsApp.', {
        configured: false,
      })
    }

    if (!perAddress.take(clientAddress(req))) return fail(429, 'Too many requests. Please try again later.')
    if (!perNumber.take(e164)) {
      return fail(409, 'A greeting was already requested for this number today.', { duplicate: true })
    }
    if (!total.take('all')) {
      perNumber.reset(e164)
      return fail(429, 'WhatsApp greetings are busy right now. Please message us directly instead.')
    }

    const apiVersion = process.env.WHATSAPP_API_VERSION?.trim() || 'v21.0'
    let delivered = false
    try {
      const res = await fetch(
        `https://graph.facebook.com/${encodeURIComponent(apiVersion)}/${encodeURIComponent(phoneNumberId)}/messages`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: e164,
            type: 'template',
            template: {
              name: templateName,
              language: { code: process.env.WHATSAPP_GREETING_TEMPLATE_LANG?.trim() || 'en' },
              components: [{ type: 'body', parameters: [{ type: 'text', text: getProductionSiteUrl() }] }],
            },
          }),
          signal: AbortSignal.timeout(10_000),
        },
      )
      delivered = res.ok
      if (!res.ok) console.error('[whatsapp] greeting rejected with status', res.status)
    } catch (e) {
      console.error('[whatsapp] greeting failed:', e)
    }
    if (!delivered) {
      perNumber.reset(e164)
      return fail(502, 'We could not send the greeting right now. Please message us directly on WhatsApp.', {
        configured: true,
      })
    }
    return NextResponse.json({
      ok: true,
      configured: true,
      message: 'Greeting sent. Reply STOP on WhatsApp at any time to unsubscribe.',
    })
  } catch (e) {
    return authErrorResponse(e)
  }
}
