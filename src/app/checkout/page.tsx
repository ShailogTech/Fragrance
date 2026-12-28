import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { ClientStateProvider } from '@/lib/client-state'
import { getPaymentProvider } from '@/lib/payments'
import { loadCatalogForPage } from '@/lib/storefront'
import { CheckoutView } from './CheckoutView'

export const metadata: Metadata = { title: 'Checkout', robots: { index: false } }
export const dynamic = 'force-dynamic'

export default async function CheckoutPage() {
  const provider = getPaymentProvider({ headers: await headers() })
  const catalog = await loadCatalogForPage()
  return (
    <ClientStateProvider initialCatalog={catalog}>
      <CheckoutView paymentLabel={provider?.label ?? null} />
    </ClientStateProvider>
  )
}
