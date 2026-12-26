import type { MetadataRoute } from 'next'
import { collectionHref, resolveCollection } from '@/app/collection/_components/filters'
import { BLOG_POSTS } from '@/lib/blog-data'
import { getPublicCatalog } from '@/lib/catalog-server'
import { absoluteUrl } from '@/lib/seo'

export const dynamic = 'force-dynamic'

// No lastModified: the store does not record when a page's content changed, and
// a made-up date teaches search engines to ignore the field. When the database
// is down this fails, so crawlers keep the previous list instead of a short one.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const catalog = await getPublicCatalog()
  const collection = (params: Record<string, string>) => resolveCollection(catalog, new URLSearchParams(params))
  const all = collection({})

  const collections = all.categories.flatMap(({ key }) => [
    collectionHref({ category: key, sub: '', q: '', sort: 'featured' }),
    ...collection({ category: key }).subs.map((sub) => collectionHref({ category: key, sub, q: '', sort: 'featured' })),
  ])
  const pages = ['/', ...collections, '/gifts', '/faq', '/our-story', '/carbon-free', '/blog']

  return [
    // "&" in a URL must be escaped in XML; Next writes the value as it is.
    ...pages.map((path) => ({ url: absoluteUrl(path).replaceAll('&', '&amp;') })),
    ...all.products.map((product) => {
      const { image } = product
      return {
        url: absoluteUrl(`/products/${product.id}`),
        ...(image.startsWith('data:') ? {} : { images: [absoluteUrl(image).replaceAll('&', '&amp;')] }),
      }
    }),
    ...BLOG_POSTS.map((post) => ({ url: absoluteUrl(`/blog/${post.slug}`) })),
  ]
}
