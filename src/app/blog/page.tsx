import type { Metadata } from 'next'
import { BlogIndex } from '@/components/BlogIndex'
import { Footer } from '@/components/Footer'
import { Navbar } from '@/components/Navbar'
import { ClientStateProvider } from '@/lib/client-state'
import { loadCatalogForPage } from '@/lib/storefront'

// Text is fixed; the menu lists products, so refresh it now and then.
export const revalidate = 60

export const metadata: Metadata = {
  title: 'Journal: incense, temple flowers and pooja traditions',
  description:
    'Explore stories on Indian devotional traditions, fragrance, temple flowers and the rituals that bring meaning to everyday life.',
  alternates: { canonical: '/blog' },
  openGraph: {
    title: 'The SHRI Journal | Shri Fragrance',
    description:
      'Thoughtful reads on the rituals, flowers and familiar aromas that make everyday devotion feel special.',
    url: '/blog',
    type: 'website',
  },
}

export default async function BlogPage() {
  return (
    <ClientStateProvider initialCatalog={await loadCatalogForPage()}>
      <div className="flex min-h-screen flex-col bg-[#FAF6EE]">
        <Navbar />
        <div className="flex-1">
          <BlogIndex />
        </div>
        <Footer />
      </div>
    </ClientStateProvider>
  )
}
