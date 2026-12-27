// Server-side authentication for API route handlers.
//
// The app authenticates against its own /api/auth/* routes (local MongoDB +
// scrypt + HS256 session tokens — see src/lib/auth-core.ts). Clients send the
// token in the httpOnly session cookie or as `Authorization: Bearer <token>`;
// it is verified here with a local HMAC check and against the account it was
// issued for, so routes never trust a client-supplied uid/email, a deleted
// account has no access, and no external auth service is contacted.
//
// Server-only — never import from a client component.

import { createHash, randomBytes } from 'node:crypto'
import { ObjectId, type Collection } from 'mongodb'
import { NextResponse } from 'next/server'
import {
  ADMIN_EMAILS,
  accountRole,
  isAdminEmail,
  newTokenVersion,
  signDevice,
  signToken,
  verifyDevice,
  verifyPassword,
  verifyToken,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  type TokenClaims,
  type UserDoc,
} from './auth-core'
import { getDb, isMongoConfigured } from './mongodb'

export interface VerifiedUser {
  uid: string
  email: string
  name: string
  isAdmin: boolean
}

function bearerToken(req: Request): string | null {
  const header = req.headers.get('authorization') || ''
  const match = header.match(/^Bearer\s+(.+)$/i)
  return match ? match[1].trim() : null
}

function cookieValue(req: Request, name: string): string | null {
  const header = req.headers.get('cookie')
  if (!header) return null
  for (const pair of header.split(';')) {
    const idx = pair.indexOf('=')
    if (idx === -1) continue
    if (pair.slice(0, idx).trim() === name) {
      try {
        return decodeURIComponent(pair.slice(idx + 1).trim()) || null
      } catch {
        return null
      }
    }
  }
  return null
}

/** Host the browser used, as passed on by the tunnel or reverse proxy. */
function publicHost(req: Request): string {
  return (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '')
    .split(',')[0]
    .trim()
    .toLowerCase()
}

/**
 * CSRF guard for state-changing requests: refuses one that a browser reports
 * as coming from another site. Page scripts cannot forge either header.
 * Clients that send neither (curl, server-to-server) carry no ambient cookies.
 */
export function assertSameOrigin(req: Request): void {
  if (/^(GET|HEAD|OPTIONS)$/i.test(req.method)) return
  const site = req.headers.get('sec-fetch-site')
  if (site) {
    if (site === 'same-origin' || site === 'none') return
  } else {
    const origin = req.headers.get('origin')
    if (!origin) return
    try {
      if (new URL(origin).host.toLowerCase() === publicHost(req)) return
    } catch {
      /* "null" or malformed: refused below */
    }
  }
  throw new AuthError(403, 'This request was blocked because it came from another site.')
}

/**
 * Read a request body of limited size. Counts while reading, because the
 * Content-Length header may be missing: parsing a huge body would block the
 * one process that serves everybody.
 */
export async function readTextBody(req: Request, maxBytes: number): Promise<string> {
  const tooLarge = () => new AuthError(413, 'Request is too large.')
  if (Number(req.headers.get('content-length')) > maxBytes) throw tooLarge()
  const reader = req.body?.getReader()
  if (!reader) return ''
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxBytes) {
      await reader.cancel().catch(() => {})
      throw tooLarge()
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks).toString('utf8')
}

/** Read a small JSON object body; anything else is a 400/413, never a crash. */
export async function readJsonObject(
  req: Request,
  maxBytes = 64 * 1024,
): Promise<Record<string, unknown>> {
  const text = await readTextBody(req, maxBytes)
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    body = null
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AuthError(400, 'Invalid request.')
  }
  return body as Record<string, unknown>
}

// Only the signed part counts: the last character of the signature can be
// changed without making the token invalid.
const revokedKey = (token: string) => createHash('sha256').update(token.slice(0, token.lastIndexOf('.'))).digest('hex')
type RevokedSession = { _id: string; expiresAt: Date }
let revokedIndex: Promise<unknown> | null = null

/** End this one session on the server, so that a copied token is useless too. */
export async function revokeSession(req: Request): Promise<void> {
  const token = bearerToken(req) ?? cookieValue(req, SESSION_COOKIE)
  const claims = token && verifyToken(token)
  if (!token || !claims || !isMongoConfigured) return
  const revoked = (await getDb()).collection<RevokedSession>('revoked_sessions')
  revokedIndex ??= revoked.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }).catch(() => (revokedIndex = null))
  await revoked.updateOne({ _id: revokedKey(token) }, { $set: { expiresAt: new Date(claims.exp * 1000) } }, { upsert: true })
}

// A token is only as valid as the account it was issued for: the user must
// still exist and carry the same token version, so deleting the account or
// changing its password ends every one of its sessions at once. E-mail and role
// come from the account too, so a token never outlives a change to either.
// A database failure throws (→ 500): reporting it as an invalid session would
// sign everybody out during an outage.
async function currentAccount(claims: TokenClaims, token: string): Promise<UserDoc | null> {
  if (!isMongoConfigured) throw new AuthError(503, 'Sign-in is temporarily unavailable.')
  if (!ObjectId.isValid(claims.sub)) return null
  const db = await getDb()
  const [user, revoked] = await Promise.all([
    db.collection<UserDoc>('users').findOne(
      { _id: new ObjectId(claims.sub) },
      { projection: { tokenVersion: 1, email: 1, name: 1, role: 1 } },
    ),
    db.collection<RevokedSession>('revoked_sessions').findOne({ _id: revokedKey(token) }),
  ])
  // The proxy trusts the role in the token, so one that no longer matches the
  // account must end: the two would send the visitor back and forth.
  return user && !revoked && user.tokenVersion === claims.tv && accountRole(user) === claims.role ? user : null
}

/**
 * Verify the request's session token (Authorization: Bearer header or the
 * httpOnly session cookie). Returns null when the request carries no token;
 * throws a Response-producing Error for invalid tokens, and for a
 * cookie-authenticated write that came from another site (CSRF).
 */
export async function requireUser(req: Request): Promise<VerifiedUser | null> {
  const bearer = bearerToken(req)
  const token = bearer ?? cookieValue(req, SESSION_COOKIE)
  if (!token) return null
  if (!bearer) assertSameOrigin(req)

  const claims = verifyToken(token)
  const account = claims && (await currentAccount(claims, token))
  if (!claims || !account) {
    throw new AuthError(401, 'Invalid or expired session. Please sign in again.')
  }
  return {
    uid: claims.sub,
    email: account.email.toLowerCase(),
    name: account.name || '',
    isAdmin: accountRole(account) === 'admin',
  }
}

/** Like requireUser, but responds 401 when no token is present. */
export async function requireUserStrict(req: Request): Promise<VerifiedUser> {
  const user = await requireUser(req)
  if (!user) throw new AuthError(401, 'Sign-in required.')
  return user
}

/** Like requireUserStrict, but also enforces the admin allowlist. */
export async function requireAdmin(req: Request): Promise<VerifiedUser> {
  const user = await requireUserStrict(req)
  if (!user.isAdmin) throw new AuthError(403, 'Admin access only.')
  return user
}

export class AuthError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Convert an AuthError into a JSON response; anything else is a fault. */
export function authErrorResponse(e: unknown): NextResponse {
  if (e instanceof AuthError) {
    return NextResponse.json({ ok: false, error: e.message }, { status: e.status })
  }
  return serverErrorResponse(e, 'auth')
}

/**
 * 500 for an unexpected failure: the real error goes to the server log and
 * the client gets a message that reveals nothing about the inside.
 */
export function serverErrorResponse(e: unknown, context: string): NextResponse {
  if (e instanceof AuthError) return authErrorResponse(e)
  console.error(`[api] ${context}:`, e)
  return NextResponse.json(
    { ok: false, error: 'Something went wrong on our side. Please try again.' },
    { status: 500 },
  )
}

/**
 * The visitor's address (used for throttling only). Behind Cloudflare this is
 * CF-Connecting-IP; behind another proxy, the X-Forwarded-For entry that proxy
 * appended, which is the last one: earlier entries are whatever the client
 * sent. A client that reaches the server directly can still forge both, so
 * nothing may rely on this alone.
 */
export function clientAddress(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for')?.split(',').pop()?.trim()
  return (
    req.headers.get('cf-connecting-ip') ||
    forwarded ||
    req.headers.get('x-real-ip') ||
    'local'
  ).slice(0, 64)
}

/**
 * Attach the httpOnly session cookie to a login/signup response. Secure is
 * enabled when the request arrived over HTTPS (Cloudflare tunnel or TLS
 * proxy) so localhost HTTP testing keeps working.
 */
export function withSessionCookie(res: NextResponse, req: Request, token: string): NextResponse {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps(req),
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  })
  return res
}

function isHttps(req: Request): boolean {
  return (req.headers.get('x-forwarded-proto') || '').split(',')[0].trim() === 'https'
}

/** Build a response that clears the session cookie (logout). */
export function clearSessionCookie(res: NextResponse): NextResponse {
  res.cookies.set(SESSION_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 })
  return res
}

// ---------- throttling ----------

type Bucket = { count: number; resetAt: number }

// On globalThis because route handlers may be bundled separately, and a limit
// must not be multiplied by the number of routes that use it.
const limiterStore = globalThis as { _shriLimiters?: Map<string, Map<string, Bucket>> }

/** Fixed-window counter in this process's memory, bounded in size. */
export function createLimiter(name: string, max: number, windowMs: number, maxKeys = 10_000) {
  const all = (limiterStore._shriLimiters ??= new Map())
  const buckets = all.get(name) ?? new Map<string, Bucket>()
  all.set(name, buckets)

  return {
    /** Count one attempt. False when the limit is already used up. */
    take(key: string): boolean {
      const now = Date.now()
      const bucket = buckets.get(key)
      if (bucket && now <= bucket.resetAt) {
        if (bucket.count >= max) return false
        bucket.count += 1
        return true
      }
      buckets.delete(key)
      if (buckets.size >= maxKeys) {
        for (const [k, b] of buckets) if (now > b.resetAt) buckets.delete(k)
        // Still full: forget the oldest entry instead of growing without bound.
        const oldest = buckets.keys().next().value
        if (buckets.size >= maxKeys && oldest !== undefined) buckets.delete(oldest)
      }
      buckets.set(key, { count: 1, resetAt: now + windowMs })
      return true
    },
    /** Give one attempt back (it succeeded, or never happened). */
    refund(key: string): void {
      const bucket = buckets.get(key)
      if (bucket && bucket.count > 0) bucket.count -= 1
    },
    reset(key: string): void {
      buckets.delete(key)
    },
  }
}

// ---------- password sign-in ----------

const SIGN_IN_WINDOW_MS = 10 * 60 * 1000
const perAddress = createLimiter('sign-in:address', 30, SIGN_IN_WINDOW_MS)
const perAccount = createLimiter('sign-in:account', 10, SIGN_IN_WINDOW_MS)
const perDevice = createLimiter('sign-in:device', 10, SIGN_IN_WINDOW_MS)
const reauth = createLimiter('sign-in:reauth', 10, SIGN_IN_WINDOW_MS)

/** Accounts created later never become admin by their address alone. */
const ROLE_REQUIRED_SINCE = new Date('2026-12-27T00:00:00Z')

const DEVICE_COOKIE = 'shri_device'
const DEVICE_TTL_SECONDS = 365 * 24 * 60 * 60

/** Nonce of the caller's device cookie, when it was issued for this account. */
function trustedDevice(req: Request, email: string): string | null {
  const [nonce, signature] = (cookieValue(req, DEVICE_COOKIE) ?? '').split('.')
  return nonce && signature && verifyDevice(email, nonce, signature) ? nonce : null
}

/** Session cookie plus the device marker, for a successful sign-in or sign-up. */
export function withSignInCookies(
  res: NextResponse,
  req: Request,
  user: { uid: string; email: string; name: string; role: 'admin' | 'customer'; tokenVersion: string },
): NextResponse {
  const nonce = trustedDevice(req, user.email) ?? randomBytes(16).toString('hex')
  res.cookies.set(DEVICE_COOKIE, `${nonce}.${signDevice(user.email, nonce)}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps(req),
    path: '/api/auth',
    maxAge: DEVICE_TTL_SECONDS,
  })
  const { uid, email, name, role, tokenVersion } = user
  return withSessionCookie(res, req, signToken({ sub: uid, email, name, role, tv: tokenVersion }))
}

/**
 * Shared handler behind /api/auth/login and /api/auth/admin-login.
 *
 * Three limits apply. Per source address, which an attacker may be able to
 * rotate; per account over all sources, which stops that; and, because the
 * per-account limit alone would let anybody lock the owner out by failing on
 * purpose, a browser that has signed in to this account before carries a signed
 * cookie and is counted on its own instead.
 *
 * Attempts are counted before the password is checked, so a burst of parallel
 * requests cannot slip under the limit.
 */
export async function passwordSignIn(req: Request, options: { adminOnly?: boolean } = {}): Promise<NextResponse> {
  if (!isMongoConfigured) {
    return NextResponse.json({ ok: false, error: 'Sign-in is temporarily unavailable.' }, { status: 503 })
  }
  try {
    assertSameOrigin(req)
    const body = await readJsonObject(req)
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const password = typeof body.password === 'string' ? body.password : ''
    if (!email || !password || email.length > MAX_EMAIL_LENGTH) {
      return NextResponse.json({ ok: false, error: 'Enter your email and password.' }, { status: 400 })
    }

    const address = clientAddress(req)
    const device = trustedDevice(req, email)
    const limiter = device ? perDevice : perAccount
    const key = device ?? email
    if (!perAddress.take(address) || !limiter.take(key)) {
      return NextResponse.json(
        { ok: false, error: 'Too many attempts. Please wait 10 minutes and try again.' },
        { status: 429, headers: { 'Retry-After': '600' } },
      )
    }

    const users = (await getDb()).collection<UserDoc>('users')
    const user = await users.findOne({ email })
    const passwordOk = await verifyPassword(password, user?.passwordHash)
    if (!user || !passwordOk) {
      return NextResponse.json({ ok: false, error: 'Incorrect email or password.' }, { status: 401 })
    }
    // Until this version the listed address alone made an account the admin's.
    // Such an account keeps that right only while the shop has no other admin,
    // so that the update cannot lock the owner out. Everybody else needs
    // scripts/seed-admin.mjs (see accountRole).
    if (
      user.role !== 'admin' &&
      isAdminEmail(email) &&
      !(user.createdAt >= ROLE_REQUIRED_SINCE) &&
      !(await users.findOne({ role: 'admin', email: { $in: [...ADMIN_EMAILS] } }, { projection: { _id: 1 } }))
    ) {
      console.warn('[auth] admin role stored for an account from before roles were required')
      await users.updateOne({ _id: user._id }, { $set: { role: 'admin' } })
      user.role = 'admin'
    }
    if (options.adminOnly && accountRole(user) !== 'admin') {
      return NextResponse.json({ ok: false, error: 'Incorrect email or password.' }, { status: 401 })
    }
    perAddress.refund(address)
    limiter.reset(key)

    // Accounts created before token versions existed get one on first sign-in.
    let tokenVersion = user.tokenVersion
    if (!tokenVersion) {
      tokenVersion = newTokenVersion()
      await users.updateOne({ _id: user._id }, { $set: { tokenVersion } })
    }
    const name = user.name || email.split('@')[0]
    const role = accountRole(user)
    return withSignInCookies(
      NextResponse.json({ ok: true, session: { email, name, role } }),
      req,
      { uid: String(user._id), email, name, role, tokenVersion },
    )
  } catch (e) {
    return authErrorResponse(e)
  }
}

/** After a password reset the earlier wrong tries no longer count. */
export const resetSignInLimit = (email: string) => perAccount.reset(email)

/** Re-check the password of a signed-in user before a sensitive change. */
export async function confirmPassword(user: UserDoc, password: unknown): Promise<void> {
  const key = String(user._id)
  if (typeof password !== 'string' || !password) {
    throw new AuthError(400, 'Enter your current password to confirm this change.')
  }
  if (!reauth.take(key)) {
    throw new AuthError(429, 'Too many attempts. Please wait 10 minutes and try again.')
  }
  // 403, not 401: the session is fine, so clients must not sign the user out.
  if (!(await verifyPassword(password, user.passwordHash))) {
    throw new AuthError(403, 'Current password is incorrect.')
  }
  reauth.reset(key)
}

// ---------- accounts ----------

export const MAX_EMAIL_LENGTH = 200

export function isValidEmail(email: string): boolean {
  return email.length <= MAX_EMAIL_LENGTH && /^[^\s@<>"'(),:;\\[\]]+@[^\s@<>"'(),:;\\[\]]+\.[^\s@<>"'(),:;\\[\].]{2,}$/.test(email)
}

/** Digits of an Indian mobile number (or a longer international one), or null. */
export function normalizePhone(value: unknown): string | null {
  const phone = String(value ?? '').trim()
  const digits = phone.replace(/\D/g, '').length
  return /^\+?[\d\s()-]{10,20}$/.test(phone) && digits >= 10 && digits <= 15 ? phone : null
}

let userIndex: Promise<void> | null = null

/** Unique e-mail index: the only thing that decides two racing sign-ups. */
export function ensureUserIndexes(users: Collection<UserDoc>): Promise<void> {
  userIndex ??= users.createIndex({ email: 1 }, { unique: true }).then(
    () => undefined,
    (e: unknown) => {
      userIndex = null
      console.error('[auth] unique e-mail index could not be created (duplicate accounts?):', e)
      // Never permit writes without the uniqueness invariant.
      throw new AuthError(503, 'Account changes are temporarily unavailable.')
    },
  )
  return userIndex
}
