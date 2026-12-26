// Data every storefront page needs, read on the server so the first response
// already contains it. Never throws: a page still renders, and the browser
// retries, when the database is down.
//
// Server-only.

import type { AdminProduct } from './catalog-data'
import { getPublicCatalog } from './catalog-server'
import { MIN_ORDER_VALUE } from './constants'
import { getSettings } from './settings'

export async function loadCatalogForPage(): Promise<AdminProduct[] | undefined> {
  try {
    return await getPublicCatalog()
  } catch (e) {
    console.error('[storefront] catalog unavailable:', (e as Error).message)
    return undefined
  }
}

export async function loadMinOrderValue(): Promise<number> {
  try {
    return (await getSettings()).minOrderValue
  } catch {
    return MIN_ORDER_VALUE
  }
}
