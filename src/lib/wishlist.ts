// Account-based Wishlist service.
//
// Source of truth for authenticated users is MongoDB (`/api/wishlist`, scoped by
// `user_id` with unique `(user_id, product_id)`). Guests who tap a wishlist
// heart have their selected item held in `PENDING_WISHLIST_KEY` until they
// sign in or create an account, after which it is synchronized to the server.

import { expireSession, getSession } from './auth'
import { authHeaders, isSignedIn } from './client-auth'

export const WISHLIST_KEY = 'shri:wishlist'
export const PENDING_WISHLIST_KEY = 'shri:wishlist:pending'

export interface WishEntry {
  wishlist_id?: string
  id: number
  name: string
  category?: string
  price: number
  originalPrice: number
  image: string
  inStock?: boolean
  created_at?: string
}

function userCacheKey(): string {
  const email = getSession()?.email?.trim().toLowerCase()
  return email ? `${WISHLIST_KEY}:${email}` : WISHLIST_KEY
}

function normalizeWishlist(items: unknown[]): WishEntry[] {
  const seen = new Map<number, WishEntry>()
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue
    const item = raw as Partial<WishEntry>
    const id = Number(item.id)
    if (!Number.isFinite(id) || id <= 0) continue
    if (!seen.has(id)) {
      seen.set(id, {
        wishlist_id: item.wishlist_id,
        id,
        name: String(item.name || 'Product'),
        category: item.category,
        price: Number(item.price) || 0,
        originalPrice: Number(item.originalPrice) || Number(item.price) || 0,
        image: String(item.image || ''),
        inStock: item.inStock !== false,
        created_at: item.created_at,
      })
    }
  }
  return Array.from(seen.values())
}

function emitWishlistChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('shri:wishlist-change'))
  }
}

export function loadWishlist(): WishEntry[] {
  if (typeof window === 'undefined' || !isSignedIn()) return []
  try {
    const raw = localStorage.getItem(userCacheKey())
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? normalizeWishlist(parsed) : []
  } catch {
    return []
  }
}

export function saveWishlist(items: WishEntry[]): void {
  if (typeof window === 'undefined' || !isSignedIn()) return
  const normalized = normalizeWishlist(items)
  try {
    localStorage.setItem(userCacheKey(), JSON.stringify(normalized))
    emitWishlistChange()
  } catch {
    /* storage unavailable */
  }
}

export function savePendingWishlistItem(entry: WishEntry): void {
  if (typeof window === 'undefined') return
  try {
    const existing = loadPendingWishlistItems()
    const next = normalizeWishlist([...existing, entry])
    localStorage.setItem(PENDING_WISHLIST_KEY, JSON.stringify(next))
  } catch {
    /* storage unavailable */
  }
}

export function loadPendingWishlistItems(): WishEntry[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(PENDING_WISHLIST_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? normalizeWishlist(parsed) : []
  } catch {
    return []
  }
}

export function clearPendingWishlistItems(): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.removeItem(PENDING_WISHLIST_KEY)
  } catch {
    /* ignore */
  }
}

/**
 * Load the authenticated user's wishlist from MongoDB. If the user previously
 * tapped a wishlist heart as a guest (`PENDING_WISHLIST_KEY`), merge those items
 * into their account wishlist and clear the pending queue.
 */
export async function fetchWishlist(): Promise<WishEntry[]> {
  if (!isSignedIn()) return []
  const owner = userCacheKey()
  const pending = loadPendingWishlistItems()

  try {
    if (pending.length > 0) {
      const mergeRes = await fetch('/api/wishlist', {
        method: 'PUT',
        headers: await authHeaders(),
        body: JSON.stringify({ items: pending, merge: true }),
      })
      if (userCacheKey() !== owner) return loadWishlist() // account changed meanwhile
      if (mergeRes.ok) {
        const mergeData = (await mergeRes.json()) as { ok?: boolean; items?: WishEntry[] }
        clearPendingWishlistItems()
        if (mergeData.ok && Array.isArray(mergeData.items)) {
          saveWishlist(mergeData.items)
          return normalizeWishlist(mergeData.items)
        }
      }
    }

    const res = await fetch('/api/wishlist', { headers: await authHeaders() })
    if (userCacheKey() !== owner) return loadWishlist()
    if (res.status === 401) {
      // The cookie expired or was revoked: stop showing a signed-in account.
      expireSession()
      return []
    }
    if (res.status === 503) {
      // Backend DB unconfigured fallback: keep per-account local cache isolated by email
      const local = loadWishlist()
      if (pending.length > 0) {
        const merged = normalizeWishlist([...local, ...pending])
        clearPendingWishlistItems()
        saveWishlist(merged)
        return merged
      }
      return local
    }

    const data = (await res.json()) as { ok?: boolean; items?: WishEntry[] }
    if (!res.ok || !data.ok) return loadWishlist()
    const items = normalizeWishlist(data.items ?? [])
    saveWishlist(items)
    return items
  } catch {
    return loadWishlist()
  }
}

// Show the change at once, then settle on what the server says. If it refuses
// or cannot be reached, the change is undone rather than shown as saved.
async function changeOnServer(optimistic: WishEntry[], path: string, method: string, body?: unknown): Promise<boolean> {
  const owner = userCacheKey()
  const previous = loadWishlist()
  saveWishlist(optimistic)
  let settled = previous
  let saved = false
  try {
    const res = await fetch(path, {
      method,
      headers: await authHeaders(),
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
    if (res.status === 401 && userCacheKey() === owner) {
      expireSession()
      return false
    }
    const data = (await res.json()) as { ok?: boolean; items?: WishEntry[] }
    if (res.ok && data.ok && Array.isArray(data.items)) {
      settled = normalizeWishlist(data.items)
      saved = true
    }
  } catch {
    /* undone below */
  }
  if (userCacheKey() === owner) saveWishlist(settled)
  return saved
}

/** Add an item and wait until the server has it. False when it was not saved. */
export async function addToWishlist(entry: WishEntry): Promise<boolean> {
  const current = loadWishlist()
  if (current.some((i) => i.id === entry.id)) return true
  return changeOnServer(normalizeWishlist([entry, ...current]), '/api/wishlist', 'POST', { productId: entry.id })
}

/** Toggle an item by id. Returns the new full list. */
export function toggleWishlist(entry: WishEntry): WishEntry[] {
  const current = loadWishlist()
  const exists = current.some((i) => i.id === entry.id)
  if (exists) {
    return removeFromWishlist(entry.id)
  }
  const next = normalizeWishlist([entry, ...current])
  void changeOnServer(next, '/api/wishlist', 'POST', { productId: entry.id })
  return next
}

/** Remove an item by id. Returns the new full list. */
export function removeFromWishlist(id: number): WishEntry[] {
  const next = loadWishlist().filter((i) => i.id !== id)
  void changeOnServer(next, `/api/wishlist?productId=${encodeURIComponent(String(id))}`, 'DELETE')
  return next
}

export function isWished(id: number): boolean {
  return loadWishlist().some((i) => i.id === id)
}
