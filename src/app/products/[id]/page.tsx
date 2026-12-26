import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { JsonLd } from '@/components/JsonLd'
import { ProductDetailsView } from '@/components/ProductDetailsView'
import { adminProductsSeed, isProductVisible, resolveProductDetails } from '@/lib/catalog-data'
import { ClientStateProvider } from '@/lib/client-state'
import { SHIPPING_STANDARD } from '@/lib/constants'
import { getPaymentProvider } from '@/lib/payments'
import { absoluteUrl, breadcrumbLd, SITE_NAME } from '@/lib/seo'
import { loadCatalogForPage, loadMinOrderValue } from '@/lib/storefront'

// Price and stock change with every sale and admin edit.
export const dynamic = 'force-dynamic'

const KIND: Record<string, { word: RegExp; label: string }> = {
  Agarbathis: { word: /agarbath?i|incense/i, label: 'Agarbathi' },
  'Sambrani Cups': { word: /sambrani|loban|dhoop/i, label: 'Dhoop' },
  Combos: { word: /combo|gift|incense/i, label: 'Agarbathi Combo' },
}

/** Many names are only a fragrance; say what kind of product it is. */
function titleFor(product: { name: string; parentCategory: string }): string {
  const kind = KIND[product.parentCategory]
  return kind && !kind.word.test(product.name) ? `${product.name} ${kind.label}` : product.name
}

const loadProduct = cache(async (id: string) => {
  // "10abc" is not product 10.
  if (!/^[1-9]\d{0,8}$/.test(id)) notFound()
  const catalog = await loadCatalogForPage()
  const match = (catalog ?? adminProductsSeed).find((p) => p.id === Number(id) && isProductVisible(p))
  if (!match) notFound()
  return { catalog, product: resolveProductDetails(match) }
})

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { product } = await loadProduct((await params).id)
  const url = `/products/${product.id}`
  const title = titleFor(product)
  const description = `${product.description || product.fragranceNotes || product.name} ₹${product.price}.`.trim()
  // An uploaded photo stored as a data: address cannot be fetched by others.
  const images = product.image.startsWith('data:') ? undefined : [{ url: product.image, alt: product.name }]
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: 'website', siteName: SITE_NAME, images },
    twitter: { card: 'summary_large_image', title, description, images },
  }
}

export default async function ProductDetailPage({ params }: Props) {
  const { id } = await params
  const [{ catalog, product }, minOrder, requestHeaders] = await Promise.all([
    loadProduct(id),
    loadMinOrderValue(),
    headers(),
  ])
  const url = absoluteUrl(`/products/${product.id}`)
  const images = product.images.filter((src) => !src.startsWith('data:')).map(absoluteUrl)
  // An offer says "you can buy this here", which is only true once the store
  // takes payments.
  const canOrder = product.price > 0 && getPaymentProvider({ headers: requestHeaders }) !== null

  return (
    <ClientStateProvider initialCatalog={catalog}>
      <JsonLd
        graph={[
          {
            // No aggregateRating: this page has no rating count at this point.
            '@type': 'Product',
            name: product.name,
            url,
            ...(product.description ? { description: product.description } : {}),
            ...(images.length > 0 ? { image: images } : {}),
            sku: String(product.id),
            category: product.parentCategory,
            brand: { '@type': 'Brand', name: SITE_NAME },
            ...(canOrder
              ? {
                  offers: {
                    '@type': 'Offer',
                    url,
                    price: product.price,
                    priceCurrency: 'INR',
                    itemCondition: 'https://schema.org/NewCondition',
                    availability: `https://schema.org/${product.inStock ? 'InStock' : 'OutOfStock'}`,
                    eligibleTransactionVolume: {
                      '@type': 'PriceSpecification',
                      minPrice: minOrder,
                      priceCurrency: 'INR',
                    },
                    shippingDetails: {
                      '@type': 'OfferShippingDetails',
                      shippingRate: { '@type': 'MonetaryAmount', value: SHIPPING_STANDARD, currency: 'INR' },
                      shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'IN' },
                    },
                  },
                }
              : {}),
          },
          breadcrumbLd([
            { name: 'Shop', path: '/collection' },
            {
              name: product.parentCategory,
              path: `/collection?category=${encodeURIComponent(product.parentCategory)}`,
            },
            { name: product.name, path: `/products/${product.id}` },
          ]),
        ]}
      />
      {/* A new product starts with its own quantity, image and messages. */}
      <ProductDetailsView key={product.id} productId={product.id} minOrder={minOrder} />
    </ClientStateProvider>
  )
}
