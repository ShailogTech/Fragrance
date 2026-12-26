import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { ClientStateProvider } from '@/lib/client-state'
import { getPaymentProvider } from '@/lib/payments'
import { loadCatalogForPage, loadMinOrderValue } from '@/lib/storefront'
import { CheckoutView } from './CheckoutView'

export const metadata: Metadata = { title: 'Checkout', robots: { index: false } }
export const dynamic = 'force-dynamic'

export default async function CheckoutPage() {
  const provider = getPaymentProvider({ headers: await headers() })
  const [catalog, minOrderValue] = await Promise.all([loadCatalogForPage(), loadMinOrderValue()])
  return (
    <ClientStateProvider initialCatalog={catalog}>
      <CheckoutView minOrderValue={minOrderValue} paymentLabel={provider?.label ?? null} />
    </ClientStateProvider>
  )
}
