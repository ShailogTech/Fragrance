import { BLOG_POSTS } from '@/lib/blog-data'
import { resolveProductDetails, sortCatalogProducts } from '@/lib/catalog-data'
import { getPublicCatalog } from '@/lib/catalog-server'
import { buildFaq } from '@/lib/faq'
import { getPaymentProvider } from '@/lib/payments'
import { absoluteUrl } from '@/lib/seo'
import { loadMinOrderValue } from '@/lib/storefront'

export const dynamic = 'force-dynamic'

/** A plain-text summary for AI assistants (https://llmstxt.org), from live data. */
export async function GET(req: Request) {
  let products
  try {
    products = sortCatalogProducts(await getPublicCatalog()).map((p) => resolveProductDetails(p))
  } catch {
    return new Response('The catalog is unavailable. Please try again later.\n', { status: 503 })
  }
  const faq = buildFaq({ minOrder: await loadMinOrderValue(), ordersOpen: getPaymentProvider(req) !== null })
  const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim()

  const body = [
    '# Shri Fragrance',
    '',
    '> Agarbathi (incense sticks), sambrani cups and combo packs for pooja and gifting, from Salem, Tamil Nadu, India. Prices are in Indian rupees.',
    '',
    '## Products',
    '',
    ...products.map(
      (p) =>
        `- [${oneLine(p.name)}](${absoluteUrl(`/products/${p.id}`)}): ${oneLine(p.parentCategory)}, ₹${p.price}${p.inStock ? '' : ', out of stock'}`,
    ),
    '',
    '## Questions and answers',
    '',
    ...faq.flatMap((group) => group.items.flatMap((item) => [`### ${item.question}`, '', item.answer, ''])),
    '## Pages',
    '',
    `- [All products](${absoluteUrl('/collection')})`,
    `- [Our story](${absoluteUrl('/our-story')})`,
    `- [FAQ](${absoluteUrl('/faq')})`,
    '',
    '## Journal',
    '',
    ...BLOG_POSTS.map((post) => `- [${post.title}](${absoluteUrl(`/blog/${post.slug}`)}): ${oneLine(post.subtitle)}`),
    '',
  ].join('\n')

  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
