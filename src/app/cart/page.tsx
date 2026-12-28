import type { Metadata } from 'next'
import { ClientStateProvider } from '@/lib/client-state'
import { loadCatalogForPage } from '@/lib/storefront'
import { CartView } from './CartView'

export const metadata: Metadata = { title: 'Your cart', robots: { index: false } }
export const dynamic = 'force-dynamic'

export default async function CartPage() {
  const catalog = await loadCatalogForPage()
  return (
    <ClientStateProvider initialCatalog={catalog}>
      <CartView />
    </ClientStateProvider>
  )
}
