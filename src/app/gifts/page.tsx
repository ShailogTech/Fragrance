import type { Metadata } from 'next'
import { PageHero } from '@/app/our-story/_components/PageHero'
import { Footer } from '@/components/Footer'
import { Navbar } from '@/components/Navbar'
import { ClientStateProvider } from '@/lib/client-state'
import { loadCatalogForPage } from '@/lib/storefront'
import { GiftBuilder } from './_components/GiftBuilder'

export const metadata: Metadata = {
  title: 'Gift hampers',
  description:
    'Choose agarbathis, sambrani cups and combos for a gift hamper, add a note, and send the request to our team on WhatsApp.',
  alternates: { canonical: '/gifts' },
}

// Only products that are in stock can go in a hamper.
export const dynamic = 'force-dynamic'

export default async function GiftsPage() {
  return (
    <ClientStateProvider initialCatalog={await loadCatalogForPage()}>
      <div className="flex min-h-screen flex-col bg-[#FAF6EE] text-[#2D1410]">
        <Navbar />
        <main className="flex-1">
          <PageHero
            title="Build a gift hamper"
            text="Pick the fragrances, add a note, and send it to us on WhatsApp. We reply with the final price before you pay."
            cta={{ href: '#gift-builder', label: 'Choose products' }}
          />
          <GiftBuilder />
        </main>
        <Footer />
      </div>
    </ClientStateProvider>
  )
}
