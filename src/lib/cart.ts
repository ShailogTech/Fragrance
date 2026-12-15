// Shared cart. Source of truth for a signed-in user is MongoDB Atlas (via the
// `/api/cart` route); localStorage is an instant, offline-friendly cache.
// saveCart() writes the cache synchronously and pushes to the server in the
// background, so every cart change syncs across devices. Framework-agnostic
// (no React), but only used client-side.

import { authHeaders, isSignedIn } from './client-auth'

export const CART_KEY = 'shri:cart'

export interface CartLine {
  id: number
  name: string
  price: number
  image: string
  quantity: number
}

export function normalizeCart(items: unknown[]): CartLine[] {
  const byId = new Map<number, CartLine>()
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue
    const candidate = raw as Partial<CartLine>
    const id = Number(candidate.id)
    const price = Number(candidate.price)
    const rawQty = Math.round(Number(candidate.quantity))
    if (!Number.isFinite(id) || id <= 0) continue
    if (!Number.isFinite(price) || price <= 0) continue
    if (!Number.isFinite(rawQty) || rawQty < 1) continue
    const quantity = Math.min(99, rawQty)
    const existing = byId.get(id)
    if (existing) {
      existing.quantity = Math.min(99, existing.quantity + quantity)
    } else {
      byId.set(id, {
        id,
        name: String(candidate.name || 'Product'),
        price,
        image: String(candidate.image || ''),
        quantity,
      })
    }
  }
  return Array.from(byId.values())
}

export function loadCart(): CartLine[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(CART_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return normalizeCart(parsed)
  } catch {
    return []
  }
}

// Push the cart to the server for the signed-in user (background, best-effort).
async function pushCartToCloud(items: CartLine[]): Promise<void> {
  try {
    if (!isSignedIn()) return
    await fetch('/api/cart', {
      method: 'PUT',
      headers: await authHeaders(),
      body: JSON.stringify({ items }),
    })
  } catch {
    /* offline — cache still holds it */
  }
}

export function saveCart(items: CartLine[]): void {
  const normalized = normalizeCart(items)
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(normalized))
      window.dispatchEvent(new Event('shri:cart-change'))
    } catch {
      /* storage unavailable */
    }
  }
  void pushCartToCloud(normalized)
}

function mergeGuestAndServerCart(localItems: CartLine[], serverItems: CartLine[]): CartLine[] {
  const merged = new Map<number, CartLine>()
  for (const item of normalizeCart(serverItems)) {
    merged.set(item.id, { ...item })
  }
  for (const item of normalizeCart(localItems)) {
    const existing = merged.get(item.id)
    if (existing) {
      existing.quantity = Math.min(99, Math.max(existing.quantity, item.quantity))
    } else {
      merged.set(item.id, { ...item })
    }
  }
  return Array.from(merged.values())
}

/**
 * Load the signed-in user's cart from the server and refresh the cache without
 * discarding any items added while browsing as a guest.
 */
export async function fetchCart(): Promise<CartLine[]> {
  const local = loadCart()
  if (!isSignedIn()) return local
  try {
    const res = await fetch('/api/cart', { headers: await authHeaders() })
    const data = await res.json()
    if (!data.ok) return local
    const serverItems = normalizeCart(Array.isArray(data.items) ? data.items : [])
    const merged = local.length > 0 ? mergeGuestAndServerCart(local, serverItems) : serverItems
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(merged))
    } catch {
      /* ignore */
    }
    if (local.length > 0 && JSON.stringify(merged) !== JSON.stringify(serverItems)) {
      await pushCartToCloud(merged)
    }
    return merged
  } catch {
    return local
  }
}

// Pure helper: returns a new array with the line added/merged by id.
export function addLine(items: CartLine[], line: CartLine): CartLine[] {
  const normalized = normalizeCart(items)
  const addQty = Math.max(1, Math.round(Number(line.quantity) || 1))
  const existing = normalized.find((i) => i.id === line.id)
  if (existing) {
    return normalized.map((i) =>
      i.id === line.id ? { ...i, quantity: Math.min(99, i.quantity + addQty) } : i,
    )
  }
  return [
    ...normalized,
    {
      id: line.id,
      name: line.name,
      price: line.price,
      image: line.image,
      quantity: Math.min(99, addQty),
    },
  ]
}

// Add to the persisted cart directly (used from pages without cart state,
// e.g. dashboard reorder / move-to-cart). Returns the updated cart.
export function addToStoredCart(lines: CartLine[]): CartLine[] {
  let cart = loadCart()
  for (const line of lines) cart = addLine(cart, line)
  saveCart(cart)
  return cart
}
