import { NextResponse } from 'next/server'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import {
  hashPassword,
  isAdminEmail,
  newTokenVersion,
  passwordPolicyError,
  type UserDoc,
} from '@/lib/auth-core'
import {
  assertSameOrigin,
  authErrorResponse,
  clientAddress,
  createLimiter,
  ensureUserIndexes,
  isValidEmail,
  normalizePhone,
  readJsonObject,
  withSignInCookies,
} from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

// Per source address, so one place can neither mass-create accounts nor use
// the "already exists" answer to test a list of e-mail addresses.
const created = createLimiter('sign-up:created', 10, 60 * 60 * 1000)
const attempts = createLimiter('sign-up:attempts', 30, 60 * 60 * 1000)

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '')
const fail = (status: number, error: string, field?: string) =>
  NextResponse.json({ ok: false, error, ...(field ? { field } : {}) }, { status })

// POST /api/auth/signup  body = { email, name, password, phone?, address? }
export async function POST(req: Request) {
  if (!isMongoConfigured) return fail(503, 'Sign-up is temporarily unavailable.')
  try {
    assertSameOrigin(req)
    const body = await readJsonObject(req)
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const name = text(body.name, 100)
    const password = typeof body.password === 'string' ? body.password : ''

    if (name.length < 2) return fail(400, 'Enter your full name.', 'name')
    if (!isValidEmail(email)) return fail(400, 'Enter a valid email address.', 'email')
    const phone = body.phone ? normalizePhone(body.phone) : undefined
    if (phone === null) return fail(400, 'Enter a valid 10-digit mobile number.', 'phone')
    const policyError = passwordPolicyError(password)
    if (policyError) return fail(400, policyError, 'password')

    let addresses: UserDoc['addresses']
    if (body.address && typeof body.address === 'object') {
      const a = body.address as Record<string, unknown>
      const houseFlat = text(a.houseFlat, 80)
      const streetArea = text(a.streetArea, 120)
      const city = text(a.city, 60)
      const state = text(a.state, 60)
      const pincode = text(a.pincode, 10)
      if (!houseFlat || !streetArea || !city || !state || !phone) {
        return fail(400, 'Please complete the address and mobile number, or leave the address out.')
      }
      if (!/^[1-9]\d{5}$/.test(pincode)) return fail(400, 'Enter a valid 6-digit PIN code.', 'pincode')
      addresses = [
        {
          id: Date.now(),
          label: 'Home',
          name,
          line1: [houseFlat, streetArea, text(a.landmark, 80)].filter(Boolean).join(', ').slice(0, 200),
          line2: `${city}, ${state}`,
          city,
          state,
          pincode,
          phone,
          isDefault: true,
        },
      ]
    }

    const address = clientAddress(req)
    if (!attempts.take(address) || !created.take(address)) {
      return fail(429, 'Too many sign-ups from this connection. Please try again later.')
    }

    const users = (await getDb()).collection<UserDoc>('users')
    await ensureUserIndexes(users)
    const exists = () => {
      created.refund(address)
      return fail(409, 'An account with this email already exists. Sign in instead.', 'email')
    }
    // An admin address can only be set up with scripts/seed-admin.mjs. Answer
    // as if it were taken, which does not reveal that it is special.
    if (isAdminEmail(email) || (await users.findOne({ email }, { projection: { _id: 1 } }))) return exists()

    const tokenVersion = newTokenVersion()
    let uid: string
    try {
      const { insertedId } = await users.insertOne({
        email,
        name,
        ...(phone ? { phone } : {}),
        passwordHash: await hashPassword(password),
        role: 'customer',
        tokenVersion,
        ...(addresses ? { addresses } : {}),
        createdAt: new Date(),
      })
      uid = String(insertedId)
    } catch (e) {
      // Two sign-ups racing on the same address: the unique index decides.
      if ((e as { code?: number }).code === 11000) return exists()
      throw e
    }

    return withSignInCookies(
      NextResponse.json({ ok: true, session: { email, name, role: 'customer' } }),
      req,
      { uid, email, name, role: 'customer', tokenVersion },
    )
  } catch (e) {
    return authErrorResponse(e)
  }
}
