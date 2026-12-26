import { NextResponse } from 'next/server'
import { MAX_PRICE } from '@/lib/catalog-validation'
import { isMongoConfigured } from '@/lib/mongodb'
import { authErrorResponse, readJsonObject, requireAdmin, serverErrorResponse } from '@/lib/server-auth'
import { getSettings, publicSettings, saveSettings } from '@/lib/settings'
import { ADMIN_EMAILS } from '@/lib/auth-core'
import { SITE_URL } from '@/lib/seo'
import { MIN_ORDER_VALUE } from '@/lib/constants'

export const dynamic = 'force-dynamic'

function notConfigured() {
  return NextResponse.json(
    { ok: false, error: 'MONGODB_URI not set on the server.' },
    { status: 503 },
  )
}

// GET /api/admin/settings → store settings (secrets never included).
export async function GET(req: Request) {
  try {
    await requireAdmin(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()
  try {
    return NextResponse.json({ ok: true, settings: publicSettings(await getSettings()) })
  } catch (e) {
    return serverErrorResponse(e, 'api/admin/settings')
  }
}

// PUT /api/admin/settings
//   body: {
//     shiprocket?: { email, password?, pickupPincode, pickupLocation? },
//     clearShiprocket?: true,
//     email?: {
//       smtpHost, smtpPort, smtpSecure, username, password?,
//       fromAddress, ownerEmail, siteUrl,
//     },
//     clearEmail?: true,
//     minOrderValue?: number,
//   }
// Blank/missing passwords keep the stored ones (write-only secrets).
export async function PUT(req: Request) {
  try {
    await requireAdmin(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  let body: {
    shiprocket?: { email?: string; password?: string; pickupPincode?: string; pickupLocation?: string }
    clearShiprocket?: boolean
    email?: {
      smtpHost?: string
      smtpPort?: number
      smtpSecure?: boolean
      username?: string
      password?: string
      fromAddress?: string
      ownerEmail?: string
      siteUrl?: string
    }
    clearEmail?: boolean
    minOrderValue?: number
  }
  try {
    body = await readJsonObject(req)
  } catch (e) {
    return authErrorResponse(e)
  }

  if (!isMongoConfigured) return notConfigured()

  try {
    const current = await getSettings()

    if (body.clearShiprocket) {
      await saveSettings({ shiprocket: null })
      return NextResponse.json({ ok: true, settings: publicSettings(await getSettings()) })
    }

    if (body.clearEmail) {
      await saveSettings({ email: null })
      return NextResponse.json({ ok: true, settings: publicSettings(await getSettings()) })
    }

    const patch: Parameters<typeof saveSettings>[0] = {}

    if (body.minOrderValue !== undefined) {
      if (!Number.isInteger(body.minOrderValue) || body.minOrderValue < 0 || body.minOrderValue > MAX_PRICE) {
        return NextResponse.json(
          { ok: false, error: 'Minimum order value must be a whole rupee amount of 0 or more.' },
          { status: 400 },
        )
      }
      patch.minOrderValue = body.minOrderValue
    } else if (current.minOrderValue == null) {
      patch.minOrderValue = MIN_ORDER_VALUE
    }

    if (body.shiprocket) {
      const incoming = body.shiprocket
      const email = (incoming.email ?? current.shiprocket?.email ?? '').trim()
      const pincode = (incoming.pickupPincode ?? current.shiprocket?.pickupPincode ?? '').trim()
      if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
        return NextResponse.json({ ok: false, error: 'A valid Shiprocket email is required.' }, { status: 400 })
      }
      if (!/^\d{6}$/.test(pincode)) {
        return NextResponse.json({ ok: false, error: 'Pickup pincode must be 6 digits.' }, { status: 400 })
      }
      const password = incoming.password?.trim()
      if (password === undefined || password === '') {
        if (!current.shiprocket?.password) {
          return NextResponse.json({ ok: false, error: 'Shiprocket password is required on first setup.' }, { status: 400 })
        }
      }
      const existing = current.shiprocket
      const credentialsChanged =
        password !== undefined && password !== '' && password !== existing?.password
      const emailChanged = email !== existing?.email

      patch.shiprocket = {
        email,
        password: password && password !== '' ? password : existing!.password,
        pickupPincode: pincode,
        pickupLocation: (incoming.pickupLocation || existing?.pickupLocation || 'Primary').trim() || 'Primary',
        // Any credential change invalidates the cached token.
        ...(credentialsChanged || emailChanged
          ? { token: undefined, tokenFetchedAt: undefined }
          : { token: existing?.token, tokenFetchedAt: existing?.tokenFetchedAt }),
      }
    }

    if (body.email) {
      const inc = body.email
      const smtpHost = (inc.smtpHost ?? current.email?.smtpHost ?? '').trim()
      const username = (inc.username ?? current.email?.username ?? '').trim()
      const fromAddress = (inc.fromAddress ?? current.email?.fromAddress ?? '').trim()
      const ownerEmail = (inc.ownerEmail ?? current.email?.ownerEmail ?? [...ADMIN_EMAILS][0] ?? '').trim()
      const siteUrl = (inc.siteUrl ?? current.email?.siteUrl ?? SITE_URL).trim().replace(/\/+$/, '')
      const smtpPort = Number(inc.smtpPort ?? current.email?.smtpPort ?? 587)
      if (!smtpHost || !username || !fromAddress) {
        return NextResponse.json(
          { ok: false, error: 'SMTP host, username and from-address are required.' },
          { status: 400 },
        )
      }
      if (!/^\S+@\S+\.\S+$/.test(ownerEmail)) {
        return NextResponse.json({ ok: false, error: 'Owner notification email is invalid.' }, { status: 400 })
      }
      if (!/^https?:\/\//.test(siteUrl)) {
        return NextResponse.json({ ok: false, error: 'Site URL must start with http:// or https://' }, { status: 400 })
      }
      const password = inc.password?.trim()
      if ((password === undefined || password === '') && !current.email?.password) {
        return NextResponse.json({ ok: false, error: 'SMTP password is required on first setup.' }, { status: 400 })
      }
      const existing = current.email
      // The stored password only goes to the server it was entered for.
      if (!password && existing && (smtpHost !== existing.smtpHost || smtpPort !== existing.smtpPort || username !== existing.username)) {
        return NextResponse.json(
          { ok: false, error: 'Enter the SMTP password again when you change the host, port or username.' },
          { status: 400 },
        )
      }
      patch.email = {
        smtpHost,
        smtpPort: Number.isFinite(smtpPort) && smtpPort > 0 ? Math.round(smtpPort) : 587,
        smtpSecure: typeof inc.smtpSecure === 'boolean' ? inc.smtpSecure : (existing?.smtpSecure ?? smtpPort === 465),
        username,
        password: password && password !== '' ? password : existing!.password,
        fromAddress,
        ownerEmail,
        siteUrl,
      }
    }

    await saveSettings(patch)
    return NextResponse.json({ ok: true, settings: publicSettings(await getSettings()) })
  } catch (e) {
    return serverErrorResponse(e, 'api/admin/settings')
  }
}
