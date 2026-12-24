// Admin-managed catalog. Source of truth is MongoDB Atlas (via `/api/products`,
// a single shared/global collection — products are not per-user). localStorage
// is an instant, offline-friendly cache. The admin panel writes the catalog;
// the storefront (home + /collection) reads it.

import { authHeaders } from './client-auth'
import {
  ADMIN_PRODUCTS_KEY,
  CATALOG_VERSION,
  CATALOG_VERSION_KEY,
  adminProductsSeed,
  type AdminProduct,
} from './catalog-data'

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

// Synchronous cache reader (instant render). Falls back to the seed so the
// storefront always has something to show before the server responds.
export function loadAdminCatalog(): AdminProduct[] {
  if (typeof window === 'undefined') return adminProductsSeed
  try {
    const raw = localStorage.getItem(ADMIN_PRODUCTS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0 && !needsCatalogMigration(parsed)) {
        return parsed
      }
    }
  } catch { /* ignore */ }
  cacheCatalog(adminProductsSeed)
  return adminProductsSeed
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

// Push the catalog to the server. The write is authorized
// by the signed-in admin's session token (verified server-side).
export async function saveCatalogToServer(
  list: AdminProduct[],
): Promise<{ ok: boolean; error?: string }> {
  cacheCatalog(list)
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('shri:catalog-change'))
  }
  try {
    const res = await fetch('/api/products', {
      method: 'PUT',
      headers: await authHeaders(),
      body: JSON.stringify({ products: list }),
    })
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string }
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || 'Could not save catalog to server.' }
    }
    return { ok: true }
  } catch {
    return { ok: false, error: 'Network error while saving catalog.' }
  }
}

/**
 * Persist the catalog (admin). Writes the cache synchronously and pushes to the
 * server in the background.
 */
export function saveCatalog(list: AdminProduct[]): void {
  void saveCatalogToServer(list)
}
