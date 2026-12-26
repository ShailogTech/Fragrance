'use client'

// Client side of sign-in. The credential is the httpOnly `shri_session` cookie
// set by /api/auth/*; scripts cannot read it. What is kept here is a copy of
// who is signed in (e-mail, name, role), in memory and localStorage, so
// getSession() is synchronous. It decides what to show, never what is allowed.

export type Role = 'admin' | 'customer'

export interface Session {
  email: string
  name: string
  role: Role
}

export interface AuthResult {
  ok: boolean
  error?: string
  /** Form field the error belongs to, when there is one. */
  field?: string
  session?: Session
}

export const SESSION_KEY = 'shri:session'
// Token storage from before the cookie. Never written; cleared when seen.
export const TOKEN_KEY = 'shri:auth-token'

let cachedSession: Session | null = null

function persistSession(s: Session | null) {
  cachedSession = s
  if (typeof window === 'undefined') return
  try {
    if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s))
    else localStorage.removeItem(SESSION_KEY)
    localStorage.removeItem(TOKEN_KEY)
  } catch { /* storage unavailable */ }
}

function notify() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('shri:auth-change'))
  }
}

function hydrate() {
  if (typeof window === 'undefined' || cachedSession !== null) return
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (raw) cachedSession = JSON.parse(raw) as Session
  } catch { /* ignore */ }
}

// Everything on this device that belongs to a person rather than the shop.
const PRIVATE_KEYS = ['shri:orders', 'shri:profile', 'shri:users', 'shri:recently-viewed']
const PRIVATE_PREFIXES = ['shri:wishlist', 'shri:address']

/** Remove personal data from this browser, e.g. a shared computer. */
function clearPrivateData(options: { cart: boolean; admin: boolean }) {
  if (typeof window === 'undefined') return
  try {
    for (const key of Object.keys(localStorage)) {
      if (
        PRIVATE_KEYS.includes(key) ||
        PRIVATE_PREFIXES.some((p) => key.startsWith(p)) ||
        (options.cart && key.startsWith('shri:cart')) ||
        // The admin catalog and settings hold unpublished products and stock.
        (options.admin && key.startsWith('shri:admin:'))
      ) {
        localStorage.removeItem(key)
      }
    }
  } catch { /* storage unavailable */ }
  window.dispatchEvent(new Event('shri:cart-change'))
  window.dispatchEvent(new Event('shri:wishlist-change'))
}

// Kept for pages that call it on mount: loads the stored session.
export function ensureAdminSeed(): void {
  hydrate()
}

export function getSession(): Session | null {
  if (typeof window === 'undefined') return null
  hydrate()
  return cachedSession
}

async function authenticate(path: string, body: unknown, fallback: string): Promise<AuthResult> {
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = (await res.json().catch(() => ({}))) as AuthResult
    if (!res.ok || !data.ok || !data.session) {
      return { ok: false, error: data.error || fallback, field: data.field }
    }
    persistSession(data.session)
    notify()
    return { ok: true, session: data.session }
  } catch {
    return { ok: false, error: 'We could not reach the store. Check your connection and try again.' }
  }
}

export async function login(email: string, password: string): Promise<AuthResult> {
  return authenticate('/api/auth/login', { email: email.trim(), password }, 'Could not sign you in. Please try again.')
}

export interface SignupInput {
  email: string
  name: string
  password: string
  phone?: string
  address?: {
    houseFlat: string
    streetArea: string
    landmark?: string
    city: string
    state: string
    pincode: string
  }
}

export async function signup(input: SignupInput): Promise<AuthResult> {
  return authenticate('/api/auth/signup', input, 'Could not create the account. Please try again.')
}

export function updateSession(patch: Partial<Session>): Session | null {
  const current = getSession()
  if (!current) return null
  const next: Session = { ...current, ...patch }
  persistSession(next)
  notify()
  return next
}

/**
 * Ask the server whether the session shown here is still valid, and correct
 * the local copy. When the server cannot answer, the local copy is kept.
 */
export async function verifySession(): Promise<Session | null> {
  try {
    const res = await fetch('/api/auth/me', { cache: 'no-store' })
    if (res.status === 401) {
      expireSession()
      return null
    }
    const data = (await res.json()) as AuthResult
    if (res.ok && data.session) {
      persistSession(data.session)
      return data.session
    }
  } catch { /* offline */ }
  return getSession()
}

/** The server no longer accepts the session (401). The cart stays usable. */
export function expireSession(): void {
  if (!getSession()) return
  const admin = getSession()?.role === 'admin'
  persistSession(null)
  clearPrivateData({ cart: false, admin })
  notify()
}

/** Sign out: end the session and remove personal data from this browser. */
export async function logout(): Promise<void> {
  const admin = getSession()?.role === 'admin'
  persistSession(null)
  clearPrivateData({ cart: true, admin })
  notify()
  try {
    // keepalive: must reach the server even if the page is left right away.
    await fetch('/api/auth/logout', { method: 'POST', keepalive: true })
  } catch { /* offline: the cookie expires on its own */ }
}

export function subscribeAuth(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  hydrate()
  const onStorage = (e: StorageEvent) => {
    if (e.key !== null && e.key !== SESSION_KEY) return
    // Another tab signed in or out: drop the copy so it is read again.
    cachedSession = null
    listener()
  }
  window.addEventListener('shri:auth-change', listener)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener('shri:auth-change', listener)
    window.removeEventListener('storage', onStorage)
  }
}

/**
 * Where to go after signing in, from an untrusted `?next=` value: a path on
 * this site, or null. The URL parser decides, as the browser would, so
 * "//host", "/\host" and encoded or control-character variants cannot leave.
 */
export function safeNextPath(raw: string | null | undefined): string | null {
  if (!raw || !raw.startsWith('/')) return null
  const base = 'http://same-origin.invalid'
  try {
    const url = new URL(raw, base)
    if (url.origin !== base || url.pathname.startsWith('//')) return null
    if (/^\/(login|signup|api|admin\/login)(\/|$)/.test(url.pathname)) return null
    return url.pathname + url.search + url.hash
  } catch {
    return null
  }
}
