// Data every storefront page needs, read on the server so the first response
// already contains it. Never throws: a page still renders, and the browser
// retries, when the database is down.
//
// Server-only.

import type { AdminProduct } from './catalog-data'
import { getPublicCatalog } from './catalog-server'

export async function loadCatalogForPage(): Promise<AdminProduct[] | undefined> {
  try {
    return await getPublicCatalog()
  } catch (e) {
    console.error('[storefront] catalog unavailable:', (e as Error).message)
    return undefined
  }
}
