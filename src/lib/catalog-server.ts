// Server-only catalog reads: the public (customer-safe) list for rendering and
// the complete list for a verified admin.
//
// Never import this from a client component.

import type { Collection } from 'mongodb'
import {
  adminProductsSeed,
  isProductBestSeller,
  isProductVisible,
  type AdminProduct,
} from './catalog-data'
import { effectiveStatus } from './catalog-validation'
import { getDb, isMongoConfigured } from './mongodb'
import { ORDER_STATUSES, countsAsRevenue } from './order-status'

export interface ProductDoc extends AdminProduct {
  _id: number
  ratingCount?: number
}

// Allow-list: internal fields such as `reservations` can never leak out.
const FIELDS = {
  _id: 1,
  id: 1,
  name: 1,
  category: 1,
  subcategory: 1,
  price: 1,
  mrp: 1,
  stock: 1,
  status: 1,
  sales: 1,
  rating: 1,
  ratingCount: 1,
  image: 1,
  images: 1,
  description: 1,
  benefits: 1,
  fragranceNotes: 1,
  burnTime: 1,
  weight: 1,
  numberOfSticks: 1,
  keywords: 1,
  visible: 1,
  showOnHomepage: 1,
  sortOrder: 1,
  isBestSeller: 1,
} as const

export async function productsCollection(): Promise<Collection<ProductDoc>> {
  return (await getDb()).collection<ProductDoc>('products')
}

/**
 * Fill an empty collection from the default catalog. Safe when several first
 * requests race: each product is an insert-if-absent, so nobody fails and
 * nobody overwrites. The seed's `sales`/`rating` are placeholders, not facts,
 * so they are stored as 0.
 */
export async function seedCatalogIfEmpty(col: Collection<ProductDoc>): Promise<void> {
  if (await col.findOne({}, { projection: { _id: 1 } })) return
  try {
    await col.bulkWrite(
      adminProductsSeed.map((p) => ({
        updateOne: {
          filter: { _id: p.id },
          update: { $setOnInsert: { ...p, sales: 0, rating: 0 } },
          upsert: true,
        },
      })),
      { ordered: false },
    )
  } catch (e) {
    // Two upserts of the same new _id can still collide; the row exists then.
    if ((e as { code?: number }).code !== 11000) throw e
  }
}

async function readAll(): Promise<ProductDoc[]> {
  const col = await productsCollection()
  const read = () => col.find({}, { projection: FIELDS }).sort({ _id: 1 }).toArray()
  let docs = await read()
  if (docs.length === 0) {
    await seedCatalogIfEmpty(col)
    docs = await read()
  }
  return docs
}

/** Lower-case names of categories the shop has switched off. */
export async function disabledCategories(): Promise<Set<string>> {
  const rows = await (await getDb())
    .collection<{ name: string; active: boolean }>('categories')
    .find({ active: false }, { projection: { name: 1 } })
    .toArray()
  return new Set(rows.map((c) => c.name.toLowerCase()))
}

function normalize({ _id, ratingCount, ...doc }: ProductDoc): AdminProduct {
  const stock = Math.max(0, Math.trunc(Number(doc.stock) || 0))
  return {
    ...doc,
    id: _id,
    stock,
    status: effectiveStatus(stock, doc.status),
    // Older databases carry invented seed ratings; only a rating backed by
    // actual customer ratings is real.
    rating: ratingCount ? doc.rating : 0,
  }
}

function toPublic(doc: ProductDoc): AdminProduct {
  return {
    ...normalize(doc),
    // Decided here because it may fall back to the internal sales number.
    isBestSeller: isProductBestSeller(doc),
    // The field is required by the type but is internal: never published.
    sales: 0,
  }
}

const PUBLIC_TTL_MS = 15_000

interface PublicCatalogCache {
  value?: AdminProduct[]
  loadedAt: number
  pending?: Promise<AdminProduct[]>
  generation: number
}

// Route handlers and pages are separate bundles, so module state would give
// each its own copy that the others cannot invalidate.
const globalCache = globalThis as { _publicCatalog?: PublicCatalogCache }
const cache = (globalCache._publicCatalog ??= { loadedAt: 0, generation: 0 })

/**
 * Unpaid orders give their stock back when somebody looks at the shop, not only
 * when somebody orders: a sold-out product would otherwise stay sold out.
 */
function releaseExpiredStock(): void {
  if (process.env.NEXT_PHASE === 'phase-production-build') return
  // Imported late because order-service itself uses this module.
  void import('./order-service')
    .then(async ({ expireUnpaidOrders }) => expireUnpaidOrders(await getDb()))
    .catch((e: Error) => console.error('[catalog] releasing expired orders failed:', e.message))
}

/**
 * Visible products with customer-needed fields only. Cached in-process for a
 * few seconds; treat the result as read-only. Throws when the database is
 * unreachable and nothing was cached yet.
 */
export async function getPublicCatalog(): Promise<AdminProduct[]> {
  if (!isMongoConfigured) {
    return adminProductsSeed.filter(isProductVisible).map((p) => toPublic({ ...p, _id: p.id }))
  }
  if (cache.value && Date.now() - cache.loadedAt < PUBLIC_TTL_MS) return cache.value
  if (cache.pending) return cache.pending

  releaseExpiredStock()
  const generation = cache.generation
  const pending = Promise.all([readAll(), disabledCategories()])
    .then(([docs, disabled]) => {
      const list = docs
        .filter((p) => isProductVisible(p) && !disabled.has(p.category?.trim().toLowerCase()))
        .map(toPublic)
      // A write during the read makes this list stale: return it, don't keep it.
      if (generation === cache.generation) {
        cache.value = list
        cache.loadedAt = Date.now()
      }
      return list
    })
    .finally(() => {
      if (cache.pending === pending) cache.pending = undefined
    })
  cache.pending = pending
  return pending
}

/** Call after every write to `products` or `categories`. */
export function invalidateCatalog(): void {
  cache.generation += 1
  cache.value = undefined
  cache.pending = undefined
}

/** Units actually sold per product id, from paid and not cancelled orders. */
async function unitsSold(): Promise<Map<number, number>> {
  const rows = await (await getDb())
    .collection('orders')
    .aggregate<{ _id: number; units: number }>([
      { $match: { status: { $in: ORDER_STATUSES.filter(countsAsRevenue) } } },
      { $project: { 'items.id': 1, 'items.quantity': 1 } },
      { $unwind: '$items' },
      { $group: { _id: '$items.id', units: { $sum: '$items.quantity' } } },
    ])
    .toArray()
  return new Map(rows.map((r) => [Number(r._id), r.units]))
}

/** Units taken off `stock` for orders that have not left the shop yet. */
async function unitsHeld(): Promise<Map<number, number>> {
  const rows = await (await productsCollection())
    .aggregate<{ _id: number; units: number }>([
      { $match: { 'reservations.0': { $exists: true } } },
      { $project: { units: { $sum: '$reservations.quantity' } } },
    ])
    .toArray()
  return new Map(rows.map((r) => [r._id, r.units]))
}

/** Every product, hidden ones included, with real units sold. Admin only. */
export async function getAdminCatalog(): Promise<AdminProduct[]> {
  const [docs, sold, held] = await Promise.all([readAll(), unitsSold(), unitsHeld()])
  return docs.map((doc) => ({ ...normalize(doc), sales: sold.get(doc._id) ?? 0, held: held.get(doc._id) ?? 0 }))
}
