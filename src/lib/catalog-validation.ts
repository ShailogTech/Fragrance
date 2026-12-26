// Validation for admin catalog writes, shared by the admin form (instant
// feedback) and the server (the authority). Dependency-free on purpose.

import type { AdminProduct } from './catalog-data'

export const MAX_PRICE = 1_000_000
export const MAX_STOCK = 1_000_000
export const MAX_PRODUCT_IMAGES = 8
// Admin photos are downscaled in the browser to small JPEG data URLs.
const MAX_IMAGE_CHARS = 600_000

/** Stock below this shows as "Low Stock" unless the admin set another limit. */
export const LOW_STOCK_THRESHOLD = 20

/**
 * Parse an amount in whole rupees. Accepts 150, "150", "₹1,250" and "150.00";
 * returns null for anything else. "150.50" is refused rather than rounded:
 * stripping its non-digits would turn it into ₹15050.
 */
export function parseWholeRupees(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= 0 && value <= MAX_PRICE ? value : null
  }
  if (typeof value !== 'string') return null
  const match = /^(?:₹|rs\.?|inr)?\s*(\d+|\d{1,3}(?:,\d{2,3})+)(?:\.0{1,2})?$/i.exec(value.trim())
  if (!match) return null
  const n = Number(match[1].replace(/,/g, ''))
  return Number.isSafeInteger(n) && n <= MAX_PRICE ? n : null
}

/**
 * Status shown for a product. Only "Out of Stock" is a stored decision (the
 * admin paused sales); everything else follows the live stock, so an order or
 * a restock can never leave a stale label behind.
 */
export function effectiveStatus(
  stock: number,
  storedStatus?: string,
  lowStockThreshold = LOW_STOCK_THRESHOLD,
): 'Active' | 'Low Stock' | 'Out of Stock' {
  if (stock <= 0 || storedStatus === 'Out of Stock') return 'Out of Stock'
  return stock < lowStockThreshold ? 'Low Stock' : 'Active'
}

export type ProductFields = Partial<Omit<AdminProduct, 'id' | 'sales' | 'rating'>>

export type ProductValidation =
  | { ok: true; set: ProductFields; unset: Array<keyof ProductFields> }
  | { ok: false; error: string }

const TEXT_LIMITS = {
  name: 160,
  category: 80,
  subcategory: 80,
  description: 5000,
  fragranceNotes: 500,
  burnTime: 120,
  weight: 120,
} as const
const FLAGS = ['visible', 'showOnHomepage', 'isBestSeller'] as const
const LISTS = { benefits: [20, 300], keywords: [40, 60] } as const

function isSafeImage(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > MAX_IMAGE_CHARS) return false
  return (
    /^\/(?![/\\])[^\s"'<>\\]*$/.test(value) ||
    /^https:\/\/[^\s"'<>\\]+$/i.test(value) ||
    /^data:image\/(?:jpeg|png|webp|avif);base64,[a-z0-9+/]+=*$/i.test(value)
  )
}

/**
 * Validate the known product fields of `input`; unknown keys are dropped, so a
 * request can never write arbitrary keys (or `reservations`, `sales`, `rating`).
 * With `current`, absent fields keep their value and prices are compared
 * against the stored ones; without it, name/price/category/stock are required.
 */
export function validateProduct(
  input: unknown,
  current?: { price?: unknown; mrp?: unknown },
): ProductValidation {
  const fail = (error: string): ProductValidation => ({ ok: false, error })
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return fail('Product details are missing.')
  }
  const src = input as Record<string, unknown>
  const set: ProductFields = {}
  const unset: Array<keyof ProductFields> = []

  for (const key of Object.keys(TEXT_LIMITS) as Array<keyof typeof TEXT_LIMITS>) {
    const required = key === 'name' || key === 'category'
    const value = src[key]
    if (value === undefined) {
      if (required && !current) return fail(`Product ${key} is required.`)
      continue
    }
    if (value !== null && typeof value !== 'string') return fail(`Product ${key} must be text.`)
    const text = (value ?? '').trim()
    if (text.length > TEXT_LIMITS[key]) {
      return fail(`Product ${key} is too long (max ${TEXT_LIMITS[key]} characters).`)
    }
    if (text) set[key] = text
    else if (required) return fail(`Product ${key} is required.`)
    else unset.push(key)
  }

  if (src.price !== undefined || !current) {
    const price = parseWholeRupees(src.price)
    if (price === null || price < 1) {
      return fail('Selling price must be a whole rupee amount, for example 150 (no paise).')
    }
    set.price = `₹${price}`
  }
  if (src.mrp !== undefined) {
    if (src.mrp === null || src.mrp === '') {
      unset.push('mrp')
    } else {
      const mrp = parseWholeRupees(src.mrp)
      if (mrp === null || mrp < 1) {
        return fail('MRP must be a whole rupee amount, for example 210 (no paise).')
      }
      set.mrp = `₹${mrp}`
    }
  }
  if (set.price !== undefined || set.mrp !== undefined) {
    const price = parseWholeRupees(set.price ?? current?.price)
    const mrp = unset.includes('mrp') ? null : parseWholeRupees(set.mrp ?? current?.mrp)
    if (price !== null && mrp !== null && price > mrp) {
      return fail('Selling price cannot be higher than the MRP.')
    }
  }

  if (src.stock !== undefined || !current) {
    const stock = src.stock
    if (typeof stock !== 'number' || !Number.isInteger(stock) || stock < 0 || stock > MAX_STOCK) {
      return fail('Stock must be a whole number of 0 or more.')
    }
    set.stock = stock
  }
  if (src.status !== undefined || !current) {
    // Low Stock / Active are derived from stock when read; see effectiveStatus.
    set.status = src.status === 'Out of Stock' ? 'Out of Stock' : 'Active'
  }

  if (src.numberOfSticks !== undefined) {
    if (src.numberOfSticks === null) unset.push('numberOfSticks')
    else {
      const sticks = src.numberOfSticks
      if (typeof sticks !== 'number' || !Number.isInteger(sticks) || sticks < 1 || sticks > 10_000) {
        return fail('Number of sticks must be a whole number of 1 or more.')
      }
      set.numberOfSticks = sticks
    }
  }
  if (src.sortOrder !== undefined) {
    if (typeof src.sortOrder !== 'number' || !Number.isFinite(src.sortOrder)) {
      return fail('Sort order must be a number.')
    }
    set.sortOrder = src.sortOrder
  }
  for (const key of FLAGS) {
    if (src[key] === undefined) continue
    if (typeof src[key] !== 'boolean') return fail(`${key} must be true or false.`)
    set[key] = src[key]
  }
  for (const key of Object.keys(LISTS) as Array<keyof typeof LISTS>) {
    const list = src[key]
    if (list === undefined) continue
    const [maxItems, maxLength] = LISTS[key]
    if (
      !Array.isArray(list) ||
      list.length > maxItems ||
      !list.every((v) => typeof v === 'string' && v.length <= maxLength)
    ) {
      return fail(`Product ${key} is invalid.`)
    }
    set[key] = (list as string[]).map((v) => v.trim()).filter(Boolean)
  }
  if (src.images !== undefined) {
    if (!Array.isArray(src.images) || src.images.length > MAX_PRODUCT_IMAGES || !src.images.every(isSafeImage)) {
      return fail(`Product images are invalid (up to ${MAX_PRODUCT_IMAGES} JPG, PNG, WebP or AVIF images).`)
    }
    set.images = src.images as string[]
    // `image` mirrors the first gallery photo everywhere in the app.
    if (set.images.length > 0) set.image = set.images[0]
    else unset.push('image')
  }

  return { ok: true, set, unset }
}
