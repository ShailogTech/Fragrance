// Adds the current product picture to order lines. Name and price stay as they
// were bought: an invoice must not change when a product is renamed.

import type { Db } from 'mongodb'
import { BRAND_LOGO_URL, resolveProductImage, type AdminProduct } from './catalog-data'

type ProductDoc = Partial<AdminProduct> & { _id?: number | string }

/** Order fields that never leave the server, or only for the shop itself. */
export function orderProjection(forShop: boolean): Record<string, 0> {
  return {
    idempotencyKey: 0,
    followUpAt: 0,
    'paymentInfo.sessionId': 0,
    'paymentInfo.action': 0,
    ...(forShop ? {} : { bookingFailed: 0, courierCancelDue: 0, 'paymentInfo.reviewNotes': 0, 'paymentInfo.reviewedNotes': 0 }),
  }
}

export interface OrderCatalogSnapshot {
  name: string
  image: string
}

export async function getOrderCatalog(db: Db): Promise<Map<number, OrderCatalogSnapshot>> {
  const docs = await db
    .collection<ProductDoc>('products')
    .find({}, { projection: { _id: 1, id: 1, name: 1, image: 1, images: 1 } })
    .toArray()

  const catalog = new Map<number, OrderCatalogSnapshot>()
  for (const doc of docs) {
    const id = Number(doc.id ?? doc._id)
    if (!Number.isFinite(id) || !doc.name) continue
    catalog.set(id, { name: doc.name, image: resolveProductImage(doc) })
  }
  return catalog
}

export function withLiveCatalog<T extends { id?: number; name?: string }>(
  items: T[] | undefined,
  catalog: Map<number, OrderCatalogSnapshot>,
): Array<T & { name: string; image: string }> | undefined {
  if (!items) return undefined
  return items.map((item) => {
    const id = Number(item.id)
    const live = Number.isFinite(id) ? catalog.get(id) : undefined
    return {
      ...item,
      name: item.name || live?.name || 'Item',
      image: live?.image ?? BRAND_LOGO_URL,
    }
  })
}
