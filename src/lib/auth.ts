'use client'

// Own-auth client module. Sessions come from the app's /api/auth/* routes
// (local MongoDB + scrypt + HS256 tokens — see src/lib/auth-core.ts). The
// session object is cached in a module variable (hydrated from localStorage)
// so getSession() stays synchronous for existing call sites; the bearer token
// lives in localStorage and is attached by authHeaders() (src/lib/client-auth.ts).

export type Role = 'admin' | 'customer'

export interface StoredUser {
  email: string
  name: string
  pwd: string // legacy, unused — kept for localStorage compatibility
  role: Role
  phone?: string
  createdAt: string
}

export interface Session {
  email: string
  name: string
  role: Role
}

export interface AuthResult { ok: boolean; error?: string; session?: Session }

export const USERS_KEY = 'shri:users'
export const SESSION_KEY = 'shri:session'
// Legacy (pre-cookie) token key — read-only fallback; new sessions never
// write here. The httpOnly `shri_session` cookie is the real credential.
export const TOKEN_KEY = 'shri:auth-token'

let cachedSession: Session | null = null

function persistSession(s: Session | null) {
  if (typeof window === 'undefined') return
  try {
    if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s))
    else localStorage.removeItem(SESSION_KEY)
  } catch { /* storage unavailable */ }
}

function readToken(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

function clearToken() {
  if (typeof window === 'undefined') return
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch { /* storage unavailable */ }
}

function notify() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('shri:auth-change'))
  }
}

function readUsers(): StoredUser[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(USERS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch { return [] }
}

function writeUsers(users: StoredUser[]): void {
  try { localStorage.setItem(USERS_KEY, JSON.stringify(users)) } catch { /* ignore */ }
}

function mirrorUser(session: Session, phone?: string) {
  // Mirror the customer into localStorage so the admin "Customers" tab
  // (which reads USERS_KEY) keeps working.
  if (session.role !== 'customer' || typeof window === 'undefined') return
  const users = readUsers()
  if (!users.some(u => u.email.toLowerCase() === session.email)) {
    users.push({
      email: session.email,
      name: session.name,
      pwd: '',
      role: 'customer',
      phone: phone?.trim() || undefined,
      createdAt: new Date().toISOString(),
    })
    writeUsers(users)
  }
}

function hydrate() {
  if (typeof window === 'undefined' || cachedSession !== null) return
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (raw) cachedSession = JSON.parse(raw) as Session
  } catch { /* ignore */ }
}

// Kept for backward compatibility with pages that call it on mount. With
// own-auth there is nothing to seed client-side; sessions live in localStorage.
export function ensureAdminSeed(): void {
  hydrate()
}

export function getSession(): Session | null {
  if (typeof window === 'undefined') return null
  hydrate()
  return cachedSession
}

export async function login(email: string, password: string): Promise<AuthResult> {
  const e = email.trim().toLowerCase()
  if (!e || !password) return { ok: false, error: 'Enter email and password.' }
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: e, password }),
    })
    const data = (await res.json()) as { ok: boolean; error?: string; token?: string; session?: Session }
    if (!res.ok || !data.ok || !data.session) {
      return { ok: false, error: data.error || 'Invalid credentials. If you have no account yet, sign up at /signup.' }
    }
    // The httpOnly session cookie was set by the server; only the session
    // (never the token) is kept client-side.
    clearToken()
    cachedSession = data.session
    persistSession(data.session)
    mirrorUser(data.session)
    notify()
    return { ok: true, session: data.session }
  } catch {
    return { ok: false, error: 'Network error. Check your connection.' }
  }
}

export async function adminLogin(email: string, password: string): Promise<AuthResult> {
  const e = email.trim().toLowerCase()
  if (!e || !password) return { ok: false, error: 'Enter admin email and password.' }
  try {
    const res = await fetch('/api/auth/admin-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: e, password }),
    })
    const data = (await res.json()) as { ok: boolean; error?: string; session?: Session }
    if (!res.ok || !data.ok || !data.session || data.session.role !== 'admin') {
      return { ok: false, error: data.error || 'Invalid admin credentials.' }
    }
    clearToken()
    cachedSession = data.session
    persistSession(data.session)
    notify()
    return { ok: true, session: data.session }
  } catch {
    return { ok: false, error: 'Network error. Check your connection.' }
  }
}

export function updateSession(patch: Partial<Session>): Session | null {
  const current = getSession()
  if (!current) return null
  const next: Session = { ...current, ...patch }
  cachedSession = next
  persistSession(next)
  notify()
  return next
}

export async function signup(input: {
  email: string
  name: string
  username?: string
  password: string
  phone?: string
  address?: {
    houseFlat: string
    streetArea: string
    landmark?: string
    city: string
    state: string
    pincode: string
    country: string
  }
  role?: Role
}): Promise<AuthResult> {
  const email = input.email.trim().toLowerCase()
  const name = input.name.trim()
  if (!email || !name || !input.password) return { ok: false, error: 'All fields are required.' }
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, error: 'Enter a valid email.' }
  if (input.password.length < 8) return { ok: false, error: 'Password must be at least 8 characters.' }
  if (!/[a-zA-Z]/.test(input.password) || !/[0-9]/.test(input.password)) {
    return { ok: false, error: 'Password must contain both letters and numbers.' }
  }
  try {
    const res = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        name,
        username: input.username?.trim() || undefined,
        password: input.password,
        phone: input.phone,
        address: input.address,
      }),
    })
    const data = (await res.json()) as { ok: boolean; error?: string; token?: string; session?: Session }
    if (!res.ok || !data.ok || !data.session) {
      return { ok: false, error: data.error || 'Could not create the account.' }
    }
    clearToken()
    cachedSession = data.session
    persistSession(data.session)
    mirrorUser(data.session, input.phone)
    notify()
    return { ok: true, session: data.session }
  } catch {
    return { ok: false, error: 'Network error. Check your connection.' }
  }
}

export async function logout(): Promise<void> {
  cachedSession = null
  persistSession(null)
  clearToken()
  notify()
  try {
    await fetch('/api/auth/logout', { method: 'POST' })
  } catch { /* best-effort — cookie also expires on its own */ }
}

export function subscribeAuth(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  hydrate()
  const handler = () => listener()
  window.addEventListener('shri:auth-change', handler)
  window.addEventListener('storage', handler)
  return () => {
    window.removeEventListener('shri:auth-change', handler)
    window.removeEventListener('storage', handler)
  }
}

export function hasToken(): boolean {
  return Boolean(readToken())
}
