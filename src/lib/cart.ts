// Shared cart, client-side only and free of React. For a signed-in user MongoDB
// (via `/api/cart`) is the source of truth and localStorage an instant cache:
//
// - `shri:cart-owner` names the account the cached cart belongs to. Without an
//   owner it is a guest cart, which is merged into the account once at sign-in.
// - `shri:cart-dirty` marks changes the server has not received yet.
//
// Outside those two cases the server copy wins, so an item removed on one
// device does not come back from another.

import { getSession } from './auth'
import { authHeaders } from './client-auth'

export const CART_KEY = 'shri:cart'
const OWNER_KEY = 'shri:cart-owner'
const DIRTY_KEY = 'shri:cart-dirty'
const PUSH_DELAY_MS = 400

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

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    /* storage unavailable */
  }
}

let pushTimer: ReturnType<typeof setTimeout> | null = null
let pushing: Promise<void> | null = null

// Send the latest cart. One request at a time, so an older cart can never
// arrive after a newer one.
async function flushCart(keepalive = false): Promise<void> {
  if (pushTimer) clearTimeout(pushTimer)
  pushTimer = null
  if (pushing && !keepalive) await pushing
  const version = read(DIRTY_KEY)
  const owner = getSession()?.email
  if (!version || !owner || read(OWNER_KEY) !== owner) return
  const request = (async () => {
    try {
      const res = await fetch('/api/cart', {
        method: 'PUT',
        headers: await authHeaders(),
        body: JSON.stringify({ items: loadCart() }),
        keepalive,
      })
      if (res.ok && read(DIRTY_KEY) === version) write(DIRTY_KEY, null)
    } catch {
      /* offline: still marked dirty, sent on the next load */
    }
  })()
  pushing = request
  await request
  if (pushing === request) pushing = null
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    if (pushTimer) void flushCart(true)
  })
}

export function saveCart(items: CartLine[]): void {
  if (typeof window === 'undefined') return
  write(CART_KEY, JSON.stringify(normalizeCart(items)))
  const owner = getSession()?.email
  if (!owner) {
    write(OWNER_KEY, null)
    write(DIRTY_KEY, null)
  } else if (read(OWNER_KEY) === owner) {
    write(DIRTY_KEY, `${Date.now()}-${Math.random()}`)
    if (pushTimer) clearTimeout(pushTimer)
    pushTimer = setTimeout(() => void flushCart(), PUSH_DELAY_MS)
  }
  // Otherwise the account cart has not been loaded yet; fetchCart() merges.
  window.dispatchEvent(new Event('shri:cart-change'))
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

/** The current cart, brought in line with the signed-in account's copy. */
export async function fetchCart(): Promise<CartLine[]> {
  const owner = getSession()?.email
  if (!owner) return loadCart()
  if (read(OWNER_KEY) === owner && read(DIRTY_KEY)) {
    await flushCart()
    return loadCart()
  }
  try {
    const res = await fetch('/api/cart', { headers: await authHeaders(), cache: 'no-store' })
    const data = await res.json()
    if (!data.ok || getSession()?.email !== owner) return loadCart()
    const server = normalizeCart(Array.isArray(data.items) ? data.items : [])
    // Read again: the cart may have changed while the request was running.
    const local = loadCart()
    const cachedOwner = read(OWNER_KEY)
    if (cachedOwner === owner && read(DIRTY_KEY)) return local
    write(OWNER_KEY, owner)
    write(DIRTY_KEY, null)
    if (!cachedOwner && local.length > 0) {
      const merged = mergeGuestAndServerCart(local, server)
      saveCart(merged)
      return merged
    }
    write(CART_KEY, JSON.stringify(server))
    return server
  } catch {
    return loadCart()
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
