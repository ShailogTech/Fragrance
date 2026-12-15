import { ClientStateProvider } from '@/lib/client-state'
import { ProductDetailsView } from '@/components/ProductDetailsView'

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const productId = Number.parseInt(id, 10) || 0

  return (
    <ClientStateProvider>
      <ProductDetailsView productId={productId} />
    </ClientStateProvider>
  )
}
