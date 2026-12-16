// Server-side helper that reconnects historical order line snapshots to the
// current product catalog. Orders still store the name/price at purchase time,
// but display surfaces use the live name/image so an admin rename propagates
// to dashboards, the admin order list, and invoices without touching ids or
// historical prices.

import type { Db } from 'mongodb'
import { BRAND_LOGO_URL, resolveProductImage, type AdminProduct } from './catalog-data'

type ProductDoc = Partial<AdminProduct> & { _id?: number | string }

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
      name: live?.name ?? item.name ?? 'Item',
      image: live?.image ?? BRAND_LOGO_URL,
    }
  })
}
