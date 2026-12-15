import { ObjectId } from 'mongodb'
import { NextResponse } from 'next/server'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import {
  newTokenVersion,
  roleForEmail,
  signToken,
  type CustomerAddressDoc,
  type CustomerNotificationsDoc,
  type UserDoc,
} from '@/lib/auth-core'
import {
  authErrorResponse,
  clearSessionCookie,
  requireUserStrict,
  serverErrorResponse,
  withSessionCookie,
} from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

const EMAIL_RE = /^\S+@\S+\.\S+$/
const PINCODE_RE = /^\d{6}$/

const DEFAULT_NOTIFICATIONS: CustomerNotificationsDoc = {
  orderUpdates: true,
  promoOffers: true,
  priceDrop: true,
  newArrivals: false,
}

function notConfigured() {
  return NextResponse.json(
    { ok: false, error: 'MONGODB_URI not set on the server.' },
    { status: 503 },
  )
}

function sanitizeAddresses(raw: unknown): CustomerAddressDoc[] | { error: string } {
  if (!Array.isArray(raw)) return { error: 'Addresses must be a list.' }
  const cleaned: CustomerAddressDoc[] = []
  for (let i = 0; i < Math.min(20, raw.length); i++) {
    const item = raw[i] as Partial<CustomerAddressDoc> | null
    if (!item || typeof item !== 'object') continue
    const label = String(item.label || '').trim().slice(0, 40)
    const name = String(item.name || '').trim().slice(0, 100)
    const line1 = String(item.line1 || '').trim().slice(0, 200)
    const line2 = String(item.line2 || '').trim().slice(0, 200)
    const pincode = String(item.pincode || '').trim()
    const phone = String(item.phone || '').trim().slice(0, 20)

    if (!label || !name || !line1 || !phone) {
      return { error: 'Address label, recipient name, street address, and phone are required.' }
    }
    if (!PINCODE_RE.test(pincode)) {
      return { error: 'Pincode must be a valid 6-digit number.' }
    }
    if (phone.replace(/[^\d]/g, '').length < 10) {
      return { error: 'Address phone number must contain at least 10 digits.' }
    }
    cleaned.push({
      id: Number.isFinite(Number(item.id)) && Number(item.id) > 0 ? Number(item.id) : Date.now() + i,
      label,
      name,
      line1,
      line2,
      pincode,
      phone,
      isDefault: Boolean(item.isDefault),
    })
  }

  // Ensure exactly one default if any addresses exist
  if (cleaned.length > 0) {
    let seenDefault = false
    for (const addr of cleaned) {
      if (addr.isDefault && !seenDefault) {
        seenDefault = true
      } else {
        addr.isDefault = false
      }
    }
    if (!seenDefault) cleaned[0].isDefault = true
  }
  return cleaned
}

function toAccountResponse(doc: UserDoc) {
  return {
    name: doc.name || '',
    email: doc.email || '',
    phone: doc.phone || '',
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : undefined,
    addresses: Array.isArray(doc.addresses) ? doc.addresses : [],
    notifications: {
      ...DEFAULT_NOTIFICATIONS,
      ...(doc.notifications ?? {}),
    },
  }
}

// GET /api/account → current customer's profile, addresses & preferences
export async function GET(req: Request) {
  let user
  try {
    user = await requireUserStrict(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()

  try {
    const db = await getDb()
    const doc = await db.collection<UserDoc>('users').findOne(
      { _id: new ObjectId(user.uid) },
      { projection: { passwordHash: 0, tokenVersion: 0 } },
    )
    if (!doc) {
      return NextResponse.json({ ok: false, error: 'Account not found.' }, { status: 404 })
    }
    return NextResponse.json({ ok: true, profile: toAccountResponse(doc) })
  } catch (e) {
    return serverErrorResponse(e, 'api/account GET')
  }
}

// PUT /api/account → update profile (name, email, phone), addresses, or notification settings
export async function PUT(req: Request) {
  let user
  try {
    user = await requireUserStrict(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()

  let body: {
    profile?: { name?: string; email?: string; phone?: string }
    addresses?: unknown
    notifications?: Partial<CustomerNotificationsDoc>
  }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 })
  }

  try {
    const db = await getDb()
    const users = db.collection<UserDoc>('users')
    const current = await users.findOne({ _id: new ObjectId(user.uid) })
    if (!current) {
      return NextResponse.json({ ok: false, error: 'Account not found.' }, { status: 404 })
    }

    const $set: Partial<UserDoc> = {}
    let refreshSessionCookie = false

    if (body.profile) {
      const nextName = String(body.profile.name ?? current.name ?? '').trim().slice(0, 100)
      const nextPhone = String(body.profile.phone ?? current.phone ?? '').trim().slice(0, 20)
      const nextEmail = String(body.profile.email ?? current.email ?? '')
        .trim()
        .toLowerCase()
        .slice(0, 200)

      if (nextName.length < 2) {
        return NextResponse.json({ ok: false, error: 'Full name must be at least 2 characters.' }, { status: 400 })
      }
      if (!EMAIL_RE.test(nextEmail)) {
        return NextResponse.json({ ok: false, error: 'Please enter a valid email address.' }, { status: 400 })
      }
      if (nextPhone && nextPhone.replace(/[^\d]/g, '').length < 10) {
        return NextResponse.json({ ok: false, error: 'Phone number must contain at least 10 digits.' }, { status: 400 })
      }

      if (nextEmail !== current.email.toLowerCase()) {
        const conflict = await users.findOne(
          { email: nextEmail, _id: { $ne: current._id } },
          { projection: { _id: 1 } },
        )
        if (conflict) {
          return NextResponse.json(
            { ok: false, error: 'Another account is already using this email address.' },
            { status: 409 },
          )
        }
        $set.email = nextEmail
        $set.role = roleForEmail(nextEmail)
        refreshSessionCookie = true
      }

      if (nextName !== current.name) {
        $set.name = nextName
        refreshSessionCookie = true
      }
      $set.phone = nextPhone || undefined
    }

    if (body.addresses !== undefined) {
      const sanitized = sanitizeAddresses(body.addresses)
      if (!Array.isArray(sanitized)) {
        return NextResponse.json({ ok: false, error: sanitized.error }, { status: 400 })
      }
      $set.addresses = sanitized
    }

    if (body.notifications !== undefined && body.notifications && typeof body.notifications === 'object') {
      $set.notifications = {
        orderUpdates: Boolean(body.notifications.orderUpdates),
        promoOffers: Boolean(body.notifications.promoOffers),
        priceDrop: Boolean(body.notifications.priceDrop),
        newArrivals: Boolean(body.notifications.newArrivals),
      }
    }

    if (Object.keys($set).length > 0) {
      await users.updateOne({ _id: current._id }, { $set })
    }

    const updated = await users.findOne(
      { _id: current._id },
      { projection: { passwordHash: 0 } },
    )
    if (!updated) {
      return NextResponse.json({ ok: false, error: 'Account not found.' }, { status: 404 })
    }

    const finalRole = roleForEmail(updated.email)
    const sessionPayload = { email: updated.email, name: updated.name, role: finalRole }
    const res = NextResponse.json({
      ok: true,
      profile: toAccountResponse(updated),
      session: sessionPayload,
    })

    if (refreshSessionCookie) {
      const tv = updated.tokenVersion || newTokenVersion()
      if (!updated.tokenVersion) {
        await users.updateOne({ _id: current._id }, { $set: { tokenVersion: tv } })
      }
      const token = signToken({
        sub: String(current._id),
        email: updated.email,
        name: updated.name,
        role: finalRole,
        tv,
      })
      return withSessionCookie(res, req, token)
    }

    return res
  } catch (e) {
    return serverErrorResponse(e, 'api/account PUT')
  }
}

// DELETE /api/account → delete the signed-in customer's account and personal data
export async function DELETE(req: Request) {
  let user
  try {
    user = await requireUserStrict(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()

  try {
    const db = await getDb()
    await Promise.all([
      db.collection<UserDoc>('users').deleteOne({ _id: new ObjectId(user.uid) }),
      db.collection('wishlist_items').deleteMany({ user_id: user.uid }),
      db.collection('carts').deleteOne({ _id: user.uid }),
    ])
    return clearSessionCookie(NextResponse.json({ ok: true }))
  } catch (e) {
    return serverErrorResponse(e, 'api/account DELETE')
  }
}
