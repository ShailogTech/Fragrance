// Account-based Wishlist service.
//
// Source of truth for authenticated users is MongoDB (`/api/wishlist`, scoped by
// `user_id` with unique `(user_id, product_id)`). Guests who tap a wishlist
// heart have their selected item held in `PENDING_WISHLIST_KEY` until they
// sign in or create an account, after which it is synchronized to the server.

import { getSession } from './auth'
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

export function clearWishlistSessionCache(): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.removeItem(WISHLIST_KEY)
  } catch {
    /* ignore */
  }
  emitWishlistChange()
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
  const pending = loadPendingWishlistItems()

  try {
    if (pending.length > 0) {
      const mergeRes = await fetch('/api/wishlist', {
        method: 'PUT',
        headers: await authHeaders(),
        body: JSON.stringify({ items: pending, merge: true }),
      })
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

export async function addToWishlistServer(entry: WishEntry): Promise<WishEntry[]> {
  if (!isSignedIn()) return []
  const current = loadWishlist()
  const optimistic = normalizeWishlist([entry, ...current])
  saveWishlist(optimistic)
  try {
    const res = await fetch('/api/wishlist', {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({ productId: entry.id }),
    })
    if (!res.ok) return optimistic
    const data = (await res.json()) as { ok?: boolean; items?: WishEntry[] }
    if (data.ok && Array.isArray(data.items)) {
      const synced = normalizeWishlist(data.items)
      saveWishlist(synced)
      return synced
    }
  } catch {
    /* keep optimistic */
  }
  return optimistic
}

export async function removeFromWishlistServer(id: number): Promise<WishEntry[]> {
  if (!isSignedIn()) return []
  const current = loadWishlist()
  const optimistic = current.filter((i) => i.id !== id)
  saveWishlist(optimistic)
  try {
    const res = await fetch(`/api/wishlist?productId=${encodeURIComponent(String(id))}`, {
      method: 'DELETE',
      headers: await authHeaders(),
    })
    if (!res.ok) return optimistic
    const data = (await res.json()) as { ok?: boolean; items?: WishEntry[] }
    if (data.ok && Array.isArray(data.items)) {
      const synced = normalizeWishlist(data.items)
      saveWishlist(synced)
      return synced
    }
  } catch {
    /* keep optimistic */
  }
  return optimistic
}

/** Toggle an item by id. Returns the new full list. */
export function toggleWishlist(entry: WishEntry): WishEntry[] {
  const current = loadWishlist()
  const exists = current.some((i) => i.id === entry.id)
  if (exists) {
    void removeFromWishlistServer(entry.id)
    return current.filter((i) => i.id !== entry.id)
  }
  void addToWishlistServer(entry)
  return normalizeWishlist([entry, ...current])
}

/** Remove an item by id. Returns the new full list. */
export function removeFromWishlist(id: number): WishEntry[] {
  const current = loadWishlist()
  void removeFromWishlistServer(id)
  return current.filter((i) => i.id !== id)
}

export function isWished(id: number): boolean {
  return loadWishlist().some((i) => i.id === id)
}
