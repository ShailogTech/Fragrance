import type { Metadata } from 'next'
import { JsonLd } from '@/components/JsonLd'
import { absoluteUrl, breadcrumbLd } from '@/lib/seo'
import { ClientStateProvider } from '@/lib/client-state'
import { adminProductsSeed, type AdminProduct } from '@/lib/catalog-data'
import { loadCatalogForPage, loadMinOrderValue } from '@/lib/storefront'
import { CollectionView } from './_components/CollectionView'
import { collectionHref, resolveCollection } from './_components/filters'

// The catalog changes with every sale and admin edit.
export const dynamic = 'force-dynamic'

const TITLES: Record<string, string> = {
  'Our picks': 'Our picks: agarbathi and sambrani to start with',
  'Combo packs': 'Agarbathi combo packs',
  Agarbathis: 'Agarbathis (incense sticks)',
  'Sambrani cups': 'Sambrani cups, loban and dhoop',
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

async function resolve(searchParams: Props['searchParams'], catalog: AdminProduct[] | undefined) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(await searchParams)) {
    const first = Array.isArray(value) ? value[0] : value
    if (first) params.set(key, first)
  }
  return resolveCollection(catalog ?? adminProductsSeed, params)
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const view = await resolve(searchParams, await loadCatalogForPage())
  const { text, category, sub, q, products } = view
  // "Our picks" and "Combo packs" mean little in a list of search results.
  const title = category === 'All' && !q ? 'Buy agarbathi, sambrani cups and combo packs' : TITLES[view.title] ?? view.title
  const canonical = collectionHref({ category, sub, q: '', sort: 'featured' })
  const prices = products.map((p) => p.price).filter((price) => price > 0)
  const range =
    prices.length > 0 ? `${products.length} ${products.length === 1 ? 'product' : 'products'} from ₹${Math.min(...prices)}` : ''
  const description = q
    ? `Shri Fragrance products matching ${q}.`
    : sub
      ? `${title} by Shri Fragrance: ${range}, including ${products.slice(0, 3).map((p) => p.name).join(', ')}.`
      : [text, range && `${range}.`].filter(Boolean).join(' ')
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title: `${title} | Shri Fragrance`, description, url: canonical, type: 'website' },
    // Search result pages have no place in a search engine.
    ...(q ? { robots: { index: false, follow: true } } : {}),
  }
}

export default async function CollectionPage({ searchParams }: Props) {
  const [catalog, minOrder] = await Promise.all([loadCatalogForPage(), loadMinOrderValue()])
  const { title, category, sub, q, products } = await resolve(searchParams, catalog)
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Shop', path: '/collection' },
    ...(category === 'All' ? [] : [{ name: title, path: collectionHref({ category, sub, q: '', sort: 'featured' }) }]),
  ]
  return (
    <ClientStateProvider initialCatalog={catalog}>
      {!q && (
        <JsonLd
          graph={[
            breadcrumbLd(crumbs),
            {
              '@type': 'ItemList',
              name: title,
              numberOfItems: products.length,
              itemListElement: products.map((p, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                name: p.name,
                url: absoluteUrl(`/products/${p.id}`),
              })),
            },
          ]}
        />
      )}
      <CollectionView minOrder={minOrder} />
    </ClientStateProvider>
  )
}
