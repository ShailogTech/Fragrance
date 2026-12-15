import { NextResponse } from 'next/server'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import {
  newTokenVersion,
  roleForEmail,
  signToken,
  verifyPassword,
  type UserDoc,
} from '@/lib/auth-core'
import { clientAddress, serverErrorResponse, withSessionCookie } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

const MAX_ATTEMPTS_PER_EMAIL = 8
const MAX_ATTEMPTS_PER_ADDRESS = 20
const WINDOW_MS = 10 * 60 * 1000
const MAX_PASSWORD_LENGTH = 200

type Bucket = { count: number; resetAt: number }
const byEmail = new Map<string, Bucket>()
const byAddress = new Map<string, Bucket>()

function blocked(map: Map<string, Bucket>, key: string, max: number): boolean {
  const rec = map.get(key)
  if (!rec) return false
  if (Date.now() > rec.resetAt) {
    map.delete(key)
    return false
  }
  return rec.count >= max
}

function recordFailure(map: Map<string, Bucket>, key: string): void {
  const now = Date.now()
  const rec = map.get(key)
  if (!rec || now > rec.resetAt) {
    if (map.size > 5000) {
      for (const [k, v] of map) if (now > v.resetAt) map.delete(k)
    }
    map.set(key, { count: 1, resetAt: now + WINDOW_MS })
  } else {
    rec.count += 1
  }
}

// POST /api/auth/admin-login  body = { email, password }
export async function POST(req: Request) {
  if (!isMongoConfigured) {
    return NextResponse.json(
      { ok: false, error: 'Admin authentication requires database configuration (.env).' },
      { status: 503 },
    )
  }

  const address = clientAddress(req)
  try {
    let body: { email?: string; password?: string }
    try {
      body = (await req.json()) as { email?: string; password?: string }
    } catch {
      return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 400 })
    }

    const email = String(body.email || '').trim().toLowerCase().slice(0, 200)
    const password = String(body.password || '')
    if (!email || !password) {
      return NextResponse.json({ ok: false, error: 'Enter admin email and password.' }, { status: 400 })
    }

    if (blocked(byEmail, email, MAX_ATTEMPTS_PER_EMAIL) || blocked(byAddress, address, MAX_ATTEMPTS_PER_ADDRESS)) {
      return NextResponse.json(
        { ok: false, error: 'Too many failed attempts. Please wait a few minutes.' },
        { status: 429 },
      )
    }

    const db = await getDb()
    const users = db.collection<UserDoc>('users')
    const user = await users.findOne({ email })
    const passwordOk =
      !!user && password.length <= MAX_PASSWORD_LENGTH && (await verifyPassword(password, user.passwordHash))

    if (!passwordOk) {
      recordFailure(byEmail, email)
      recordFailure(byAddress, address)
      return NextResponse.json({ ok: false, error: 'Invalid admin credentials.' }, { status: 401 })
    }

    const role = roleForEmail(email)
    if (role !== 'admin') {
      recordFailure(byAddress, address)
      return NextResponse.json(
        { ok: false, error: 'Access denied. Administrator role is required.' },
        { status: 403 },
      )
    }

    byEmail.delete(email)

    const name = user.name || 'Admin'
    let tokenVersion = user.tokenVersion
    if (!tokenVersion) {
      tokenVersion = newTokenVersion()
      await users.updateOne({ _id: user._id }, { $set: { tokenVersion } })
    }

    const token = signToken({ sub: String(user._id), email, name, role: 'admin', tv: tokenVersion })
    return withSessionCookie(
      NextResponse.json({ ok: true, session: { email, name, role: 'admin' } }),
      req,
      token,
    )
  } catch (e) {
    return serverErrorResponse(e, 'auth admin-login')
  }
}
