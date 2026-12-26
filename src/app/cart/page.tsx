import type { Metadata } from 'next'
import { ClientStateProvider } from '@/lib/client-state'
import { loadCatalogForPage, loadMinOrderValue } from '@/lib/storefront'
import { CartView } from './CartView'

export const metadata: Metadata = { title: 'Your cart', robots: { index: false } }
export const dynamic = 'force-dynamic'

export default async function CartPage() {
  const [catalog, minOrderValue] = await Promise.all([loadCatalogForPage(), loadMinOrderValue()])
  return (
    <ClientStateProvider initialCatalog={catalog}>
      <CartView minOrderValue={minOrderValue} />
    </ClientStateProvider>
  )
}
