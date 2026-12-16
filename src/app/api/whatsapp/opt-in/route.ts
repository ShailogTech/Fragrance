import { NextResponse } from 'next/server'
import {
  getProductionSiteUrl,
  normalizeIndianWhatsAppNumber,
} from '@/lib/whatsapp'

export const dynamic = 'force-dynamic'

// In-memory duplicate greeting guard per server instance (no schema/table changes).
const recentlyGreetedNumbers = new Set<string>()

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as {
      phone?: unknown
      consent?: unknown
    } | null

    if (!body || typeof body.phone !== 'string') {
      return NextResponse.json(
        { ok: false, error: 'Please provide a valid WhatsApp mobile number.' },
        { status: 400 },
      )
    }

    if (body.consent !== true) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Explicit consent is required before sending WhatsApp updates.',
        },
        { status: 400 },
      )
    }

    const normalized = normalizeIndianWhatsAppNumber(body.phone)
    if (!normalized.valid || !normalized.e164) {
      return NextResponse.json(
        { ok: false, error: normalized.error || 'Invalid Indian mobile number.' },
        { status: 400 },
      )
    }

    if (recentlyGreetedNumbers.has(normalized.e164)) {
      return NextResponse.json(
        {
          ok: false,
          duplicate: true,
          error: 'A WhatsApp greeting has already been requested for this number.',
        },
        { status: 409 },
      )
    }

    const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim()
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
    const templateName = process.env.WHATSAPP_GREETING_TEMPLATE_NAME?.trim()
    const templateLang = process.env.WHATSAPP_GREETING_TEMPLATE_LANG?.trim() || 'en'
    const apiVersion = process.env.WHATSAPP_API_VERSION?.trim() || 'v21.0'

    if (!accessToken || !phoneNumberId || !templateName) {
      return NextResponse.json(
        {
          ok: false,
          configured: false,
          error:
            'Automated WhatsApp greeting delivery is not active yet because WhatsApp Business Cloud API credentials and an approved greeting template are not configured on the server.',
        },
        { status: 503 },
      )
    }

    const siteUrl = getProductionSiteUrl()
    const endpoint = `https://graph.facebook.com/${encodeURIComponent(apiVersion)}/${encodeURIComponent(phoneNumberId)}/messages`

    const metaRes = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: normalized.e164,
        type: 'template',
        template: {
          name: templateName,
          language: { code: templateLang },
          components: [
            {
              type: 'body',
              parameters: [{ type: 'text', text: siteUrl }],
            },
          ],
        },
      }),
    })

    if (!metaRes.ok) {
      return NextResponse.json(
        {
          ok: false,
          configured: true,
          error: 'Unable to deliver the WhatsApp greeting right now. Please try chatting with us directly on WhatsApp.',
        },
        { status: 502 },
      )
    }

    recentlyGreetedNumbers.add(normalized.e164)
    return NextResponse.json({
      ok: true,
      configured: true,
      message: 'WhatsApp greeting sent successfully. Reply STOP at any time to unsubscribe.',
    })
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Unable to process WhatsApp opt-in request.' },
      { status: 500 },
    )
  }
}
