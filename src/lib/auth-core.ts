// Server-side auth primitives: password hashing (scrypt) and session tokens
// (HS256-signed JWTs). Self-contained on purpose — no third-party auth
// service, everything lives in the local MongoDB `users` collection.
//
// Server-only — never import from a client component.

import {
  createHmac,
  randomBytes,
  scrypt as scryptCb,
  timingSafeEqual,
} from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCb) as (
  password: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>

// Admin allowlist. It comes from ADMIN_EMAILS (comma separated) in the
// environment, so the admin identity is not published with the code.
export const ADMIN_EMAILS: ReadonlySet<string> = new Set(
  (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean),
)

export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60 // 7 days

/** Name of the httpOnly session cookie set by /api/auth/login and /signup. */
export const SESSION_COOKIE = 'shri_session'

/** Upper bound for any password we hash: scrypt cost grows with its input. */
export const MAX_PASSWORD_LENGTH = 200

/** Production password policy for new passwords (signup + change). */
export function passwordPolicyError(password: string): string | null {
  if (password.length > MAX_PASSWORD_LENGTH) {
    return `Password must be at most ${MAX_PASSWORD_LENGTH} characters.`
  }
  if (password.length < 8) return 'Password must be at least 8 characters.'
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must contain both letters and numbers.'
  }
  return null
}

export interface CustomerAddressDoc {
  id: number
  label: string
  name: string
  line1: string
  line2: string
  pincode: string
  phone: string
  isDefault: boolean
  // Present on addresses saved since they became separate fields; `line2`
  // always holds the display form "City, State".
  city?: string
  state?: string
}

export interface CustomerNotificationsDoc {
  orderUpdates: boolean
  promoOffers: boolean
  priceDrop: boolean
  newArrivals: boolean
}

export interface UserDoc {
  _id?: unknown
  email: string
  name: string
  username?: string
  phone?: string
  passwordHash: string
  role: 'admin' | 'customer'
  createdAt: Date
  // Changes whenever the password does; embedded in every session token.
  tokenVersion?: string
  // Open password reset link (see password-reset.ts); never sent to a client.
  passwordReset?: { hash: string; expiresAt: Date }
  addresses?: CustomerAddressDoc[]
  notifications?: CustomerNotificationsDoc
}

/** Fresh per-account value for session tokens (see UserDoc.tokenVersion). */
export function newTokenVersion(): string {
  return randomBytes(16).toString('hex')
}

export function isAdminEmail(email: string): boolean {
  return ADMIN_EMAILS.has(email.trim().toLowerCase())
}

/**
 * Admin access needs both the allowlisted address and the role written by
 * scripts/seed-admin.mjs. The address alone proves nothing: addresses are not
 * verified at sign-up, so anyone could register one.
 */
export function accountRole(user: Pick<UserDoc, 'email' | 'role'>): 'admin' | 'customer' {
  return user.role === 'admin' && isAdminEmail(user.email) ? 'admin' : 'customer'
}

// ---------- password hashing ----------

const SCRYPT_N = 16384
const SCRYPT_R = 8
const SCRYPT_P = 1
const SCRYPT_KEYLEN = 64

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await scrypt(password, salt, SCRYPT_KEYLEN)
  return `scrypt:${SCRYPT_N}:${SCRYPT_R}:${SCRYPT_P}:${salt.toString('hex')}:${key.toString('hex')}`
}

/**
 * Check a password. Pass undefined when the account does not exist: the same
 * work is done, so the response time does not reveal which addresses have one.
 */
export async function verifyPassword(password: string, stored: string | undefined): Promise<boolean> {
  if (password.length > MAX_PASSWORD_LENGTH) return false
  if (!stored) {
    await scrypt(password, randomBytes(16), SCRYPT_KEYLEN)
    return false
  }
  const parts = stored.split(':')
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false
  const [, n, r, p, saltHex, hashHex] = parts
  if (n !== String(SCRYPT_N) || r !== String(SCRYPT_R) || p !== String(SCRYPT_P) ||
      !/^[0-9a-f]{32}$/i.test(saltHex) || !/^[0-9a-f]{128}$/i.test(hashHex)) return false
  const salt = Buffer.from(saltHex, 'hex')
  const expected = Buffer.from(hashHex, 'hex')
  const key = await scrypt(password, salt, expected.length)
  return key.length === expected.length && timingSafeEqual(key, expected)
}

// ---------- trusted-device marker ----------

/** Signature for the cookie that marks a browser this account signed in on. */
export function signDevice(email: string, nonce: string): string {
  return b64url(createHmac('sha256', getSecret()).update(`device|${nonce}|${email}`).digest())
}

export function verifyDevice(email: string, nonce: string, signature: string): boolean {
  const expected = Buffer.from(signDevice(email, nonce))
  const got = Buffer.from(signature)
  return got.length === expected.length && timingSafeEqual(got, expected)
}

// ---------- session tokens (HS256 JWT) ----------

function b64url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function b64urlJson(obj: unknown): string {
  return b64url(JSON.stringify(obj))
}

function fromB64url(s: string): Buffer {
  const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4))
  return Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64')
}

function getSecret(): string {
  const secret = process.env.AUTH_SECRET
  if (!secret || secret.length < 32) {
    throw new Error('AUTH_SECRET is not set (or too short). Generate one with `node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"` and add it to .env.')
  }
  return secret
}

export interface TokenClaims {
  sub: string
  email: string
  name: string
  role: 'admin' | 'customer'
  tv: string
  jti?: string
  iat: number
  exp: number
}

export function signToken(claims: Omit<TokenClaims, 'jti' | 'iat' | 'exp'>): string {
  const now = Math.floor(Date.now() / 1000)
  // The random id keeps two sign-ins in the same second apart, so that
  // signing out of one does not end the other.
  const payload: TokenClaims = { ...claims, jti: randomBytes(12).toString('hex'), iat: now, exp: now + SESSION_TTL_SECONDS }
  const head = b64urlJson({ alg: 'HS256', typ: 'JWT' })
  const body = b64urlJson(payload)
  const sig = createHmac('sha256', getSecret()).update(`${head}.${body}`).digest()
  return `${head}.${body}.${b64url(sig)}`
}

export function verifyToken(token: string): TokenClaims | null {
  const m = token.match(/^([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/)
  if (!m) return null
  const [, head, body, sig] = m
  try {
    const expected = createHmac('sha256', getSecret()).update(`${head}.${body}`).digest()
    const got = fromB64url(sig)
    if (got.length !== expected.length || !timingSafeEqual(got, expected)) return null
    const claims = JSON.parse(fromB64url(body).toString('utf8')) as TokenClaims
    if (typeof claims.exp !== 'number' || claims.exp * 1000 < Date.now()) return null
    if (!claims.sub || !claims.email || typeof claims.tv !== 'string') return null
    return claims
  } catch {
    return null
  }
}
