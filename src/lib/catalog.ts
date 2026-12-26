// Admin-managed catalog. Source of truth is MongoDB Atlas (via `/api/products`,
// a single shared/global collection — products are not per-user). localStorage
// is an instant, offline-friendly cache of the public list. The admin panel
// writes single products; the storefront (home + /collection) reads the list.

import { authHeaders } from './client-auth'
import {
  ADMIN_PRODUCTS_KEY,
  CATALOG_VERSION,
  CATALOG_VERSION_KEY,
  adminProductsSeed,
  type AdminProduct,
} from './catalog-data'
import type { ProductFields } from './catalog-validation'

export { ADMIN_PRODUCTS_KEY, adminProductsSeed, type AdminProduct }

function cacheCatalog(list: AdminProduct[]): void {
  try {
    localStorage.setItem(ADMIN_PRODUCTS_KEY, JSON.stringify(list))
    localStorage.setItem(CATALOG_VERSION_KEY, CATALOG_VERSION)
  } catch { /* ignore */ }
}

function hasLegacyProductImages(list: AdminProduct[]): boolean {
  return list.some((p) => typeof p.image === 'string' && /^\/images\/product\d+\.png$/i.test(p.image))
}

function needsCatalogMigration(list: AdminProduct[]): boolean {
  try {
    if (localStorage.getItem(CATALOG_VERSION_KEY) !== CATALOG_VERSION) return true
  } catch { /* ignore */ }
  return hasLegacyProductImages(list)
}

// The seed's `sales`/`rating` are placeholders, not facts: never show them.
const offlineCatalog: AdminProduct[] = adminProductsSeed.map((p) => ({ ...p, sales: 0, rating: 0 }))

// Synchronous cache reader (instant render). Falls back to the seed so the
// storefront always has something to show before the server responds.
export function loadAdminCatalog(): AdminProduct[] {
  if (typeof window === 'undefined') return offlineCatalog
  try {
    const raw = localStorage.getItem(ADMIN_PRODUCTS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0 && !needsCatalogMigration(parsed)) {
        return parsed
      }
    }
  } catch { /* ignore */ }
  cacheCatalog(offlineCatalog)
  return offlineCatalog
}

/**
 * Fetch the catalog from the server and refresh the cache. Falls back to the
 * cache (or seed) if the request fails.
 */
export async function fetchCatalog(): Promise<AdminProduct[]> {
  try {
    const res = await fetch('/api/products', { cache: 'no-store' })
    const data = await res.json()
    if (!data.ok) return loadAdminCatalog()
    const products = (data.products ?? []) as AdminProduct[]
    if (products.length > 0 && !hasLegacyProductImages(products)) {
      cacheCatalog(products)
      return products
    }
    return loadAdminCatalog()
  } catch {
    return loadAdminCatalog()
  }
}

// ── Admin ─────────────────────────────────────────────────────────────────
// The admin list (hidden products, internals) is never written to the shared
// browser cache above: the storefront reads that one.

export type CatalogWriteResult = { ok: true; id?: number } | { ok: false; error: string; stock?: number }

/** Every product, for the admin panel. Throws instead of showing stale data. */
export async function fetchAdminCatalog(): Promise<AdminProduct[]> {
  const res = await fetch('/api/products?scope=admin', {
    headers: await authHeaders(),
    cache: 'no-store',
  })
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; products?: AdminProduct[] }
  if (!res.ok || !data.ok || !data.products) throw new Error(data.error || 'Could not load products.')
  return data.products
}

async function writeCatalog(path: string, method: string, body?: unknown): Promise<CatalogWriteResult> {
  try {
    const res = await fetch(path, {
      method,
      headers: await authHeaders(),
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; id?: number; stock?: number }
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || 'Could not save the product.', stock: data.stock }
    }
    // Refresh the storefront cache of this browser and tell open views.
    void fetchCatalog().then(() => window.dispatchEvent(new Event('shri:catalog-change')))
    return { ok: true, id: data.id }
  } catch {
    return { ok: false, error: 'Network error. Nothing was saved.' }
  }
}

export function createProduct(product: ProductChanges): Promise<CatalogWriteResult> {
  return writeCatalog('/api/products', 'POST', { product })
}

/** Only the given fields change; null clears one. */
export type ProductChanges = { [K in keyof ProductFields]?: ProductFields[K] | null }

/**
 * Save the changed fields of one product. When `stock` changes, `expectedStock`
 * is the value the admin saw, so a sale made in the meantime is never undone.
 */
export function updateProduct(
  id: number,
  changes: ProductChanges,
  expectedStock?: number,
): Promise<CatalogWriteResult> {
  return writeCatalog('/api/products', 'PATCH', { id, changes, expectedStock })
}

export function deleteProduct(id: number): Promise<CatalogWriteResult> {
  return writeCatalog(`/api/products?id=${id}`, 'DELETE')
}
