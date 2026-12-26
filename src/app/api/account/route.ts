import { randomUUID } from 'node:crypto'
import { ObjectId, type Db } from 'mongodb'
import { NextResponse } from 'next/server'
import { getDb } from '@/lib/mongodb'
import {
  accountRole,
  isAdminEmail,
  type CustomerAddressDoc,
  type CustomerNotificationsDoc,
  type UserDoc,
} from '@/lib/auth-core'
import {
  AuthError,
  authErrorResponse,
  clearSessionCookie,
  clientAddress,
  confirmPassword,
  createLimiter,
  ensureUserIndexes,
  isValidEmail,
  normalizePhone,
  readJsonObject,
  requireUserStrict,
} from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

const MAX_ADDRESSES = 20

// The answer reveals whether an address has an account, so tries are few.
const emailChanges = createLimiter('account:email-change', 5, 60 * 60 * 1000)
const emailChangesByAddress = createLimiter('account:email-change:address', 15, 60 * 60 * 1000)

// Marketing choices start off: consent is something a customer gives.
const DEFAULT_NOTIFICATIONS: CustomerNotificationsDoc = {
  orderUpdates: true,
  promoOffers: false,
  priceDrop: false,
  newArrivals: false,
}

const invalid = (message: string) => new AuthError(400, message)
const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '')
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function sanitizeAddresses(raw: unknown): CustomerAddressDoc[] {
  if (!Array.isArray(raw)) throw invalid('Addresses must be a list.')
  if (raw.length > MAX_ADDRESSES) throw invalid(`You can save up to ${MAX_ADDRESSES} addresses.`)
  const ids = new Set<number>()
  const defaultIndex = Math.max(0, raw.findIndex((item) => isObject(item) && item.isDefault === true))

  return raw.map((item, i) => {
    if (!isObject(item)) throw invalid('An address is not valid.')
    const label = text(item.label, 40)
    const name = text(item.name, 100)
    const line1 = text(item.line1, 200)
    const city = text(item.city, 60)
    const state = text(item.state, 60)
    const pincode = text(item.pincode, 10)
    const phone = normalizePhone(item.phone)
    if (!label || !name || !line1) throw invalid('Address label, recipient name and street address are required.')
    if (!/^[1-9]\d{5}$/.test(pincode)) throw invalid('Enter a valid 6-digit PIN code.')
    if (!phone) throw invalid('Enter a valid 10-digit phone number for the address.')

    // The dashboard edits and deletes by id, so ids must be unique.
    let id = Number(item.id)
    if (!Number.isSafeInteger(id) || id <= 0) id = Date.now()
    while (ids.has(id)) id += 1
    ids.add(id)
    return {
      id,
      label,
      name,
      line1,
      line2: city && state ? `${city}, ${state}` : text(item.line2, 200),
      ...(city && state ? { city, state } : {}),
      pincode,
      phone,
      isDefault: i === defaultIndex,
    }
  })
}

function toAccountResponse(doc: UserDoc) {
  return {
    name: doc.name || '',
    email: doc.email || '',
    phone: doc.phone || '',
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : undefined,
    addresses: Array.isArray(doc.addresses) ? doc.addresses : [],
    notifications: { ...DEFAULT_NOTIFICATIONS, ...(doc.notifications ?? {}) },
  }
}

async function loadAccount(req: Request): Promise<{ db: Db; doc: UserDoc; uid: string }> {
  const { uid } = await requireUserStrict(req)
  const db = await getDb()
  const doc = await db.collection<UserDoc>('users').findOne({ _id: new ObjectId(uid) })
  if (!doc) throw new AuthError(401, 'Account not found. Please sign in again.')
  return { db, doc, uid }
}

// GET /api/account → the signed-in customer's profile, addresses, preferences
export async function GET(req: Request) {
  try {
    const { doc } = await loadAccount(req)
    return NextResponse.json(
      { ok: true, profile: toAccountResponse(doc) },
      { headers: { 'Cache-Control': 'private, no-store' } },
    )
  } catch (e) {
    return authErrorResponse(e)
  }
}

// PUT /api/account  body = { profile?: { name?, email?, phone? }, addresses?,
// notifications?, currentPassword? }. Only what is sent changes. Changing the
// e-mail, which is the sign-in name, needs the current password.
export async function PUT(req: Request) {
  try {
    const { db, doc, uid } = await loadAccount(req)
    const body = await readJsonObject(req)
    const users = db.collection<UserDoc>('users')
    const $set: Partial<UserDoc> = {}

    if (isObject(body.profile)) {
      const { name, phone, email } = body.profile
      if (name !== undefined) {
        $set.name = text(name, 100)
        if ($set.name.length < 2) throw invalid('Full name must be at least 2 characters.')
      }
      if (phone !== undefined) {
        const next = phone === '' ? '' : normalizePhone(phone)
        if (next === null) throw invalid('Enter a valid 10-digit phone number.')
        $set.phone = next
      }
      const nextEmail = text(email, 1000).toLowerCase()
      if (email !== undefined && nextEmail !== doc.email) {
        if (!isValidEmail(nextEmail)) throw invalid('Enter a valid email address.')
        if (accountRole(doc) === 'admin') {
          throw new AuthError(403, 'The administrator address is set on the server and cannot be changed here.')
        }
        await confirmPassword(doc, body.currentPassword)
        if (!emailChanges.take(uid) || !emailChangesByAddress.take(clientAddress(req))) {
          throw new AuthError(429, 'Too many e-mail changes. Please try again in an hour.')
        }
        if (isAdminEmail(nextEmail) || (await users.findOne({ email: nextEmail }, { projection: { _id: 1 } }))) {
          throw new AuthError(409, 'Another account is already using this email address.')
        }
        await ensureUserIndexes(users)
        $set.email = nextEmail
      }
    }
    if (body.addresses !== undefined) $set.addresses = sanitizeAddresses(body.addresses)
    if (isObject(body.notifications)) {
      const n = body.notifications
      $set.notifications = {
        orderUpdates: n.orderUpdates === true,
        promoOffers: n.promoOffers === true,
        priceDrop: n.priceDrop === true,
        newArrivals: n.newArrivals === true,
      }
    }

    if (Object.keys($set).length > 0) {
      try {
        await users.updateOne(
          { _id: new ObjectId(uid) },
          // A reset link sent to the old address must not outlive the change.
          { $set, ...($set.email ? { $unset: { passwordReset: '' as const } } : {}) },
        )
      } catch (e) {
        if ((e as { code?: number }).code === 11000) {
          throw new AuthError(409, 'Another account is already using this email address.')
        }
        throw e
      }
    }
    const updated = { ...doc, ...$set }
    return NextResponse.json({
      ok: true,
      profile: toAccountResponse(updated),
      session: { email: updated.email, name: updated.name, role: accountRole(updated) },
    })
  } catch (e) {
    return authErrorResponse(e)
  }
}

// DELETE /api/account  body = { password } → delete the account with its
// addresses, preferences, cart and wishlist. Orders stay as sales records.
// Ratings stay too, no longer linked to anybody.
export async function DELETE(req: Request) {
  try {
    const { db, doc, uid } = await loadAccount(req)
    if (accountRole(doc) === 'admin') {
      throw new AuthError(403, 'The administrator account cannot be deleted here.')
    }
    await confirmPassword(doc, (await readJsonObject(req)).password)
    // Afterwards nobody could follow, cancel or be refunded for these orders.
    const unfinished = await db.collection('orders').findOne(
      { uid, $or: [{ status: { $in: ['Pending Payment', 'Processing', 'Confirmed', 'Shipped'] } }, { 'paymentInfo.refundDue': true }] },
      { projection: { _id: 1 } },
    )
    if (unfinished) {
      throw new AuthError(409, `Order ${unfinished._id} is still open. You can delete the account once it is delivered, cancelled or refunded.`)
    }

    // The account goes last: if a step before it fails, the customer can still
    // sign in and try again instead of leaving data nobody can reach.
    const ratings = db.collection<{ raterKey: string }>('product_ratings')
    const own = await ratings.find({ raterKey: `user:${uid}` }, { projection: { _id: 1 } }).toArray()
    await Promise.all([
      ...own.map((r) => ratings.updateOne({ _id: r._id }, { $set: { raterKey: `deleted:${randomUUID()}` } })),
      db.collection('wishlist_items').deleteMany({ user_id: uid }),
      db.collection<{ _id: string }>('wishlists').deleteOne({ _id: uid }),
      db.collection<{ _id: string }>('carts').deleteOne({ _id: uid }),
    ])
    await db.collection<UserDoc>('users').deleteOne({ _id: new ObjectId(uid) })
    return clearSessionCookie(NextResponse.json({ ok: true }))
  } catch (e) {
    return authErrorResponse(e)
  }
}
