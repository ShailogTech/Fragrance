import type { Metadata } from 'next'
import Link from '@/components/ShopLink'
import { PageHero } from '@/app/our-story/_components/PageHero'
import { Footer } from '@/components/Footer'
import { Navbar } from '@/components/Navbar'
import { ClientStateProvider } from '@/lib/client-state'
import { loadCatalogForPage } from '@/lib/storefront'

// The address keeps its old name so existing links work. The page itself says
// "charcoal-free": anything that burns gives off carbon.
export const metadata: Metadata = {
  title: 'Charcoal-free agarbathis',
  description: 'What charcoal-free means, what it does not mean, and how to burn agarbathis safely at home.',
  alternates: { canonical: '/carbon-free' },
}

// Text is fixed; the menu lists products, so refresh it now and then.
export const revalidate = 60

const SECTIONS = [
  {
    title: 'What it means',
    text: 'Many incense sticks use charcoal powder to keep them burning. Where a SHRI product says charcoal-free, it is made without added charcoal.',
  },
  {
    title: 'What it does not mean',
    text: 'It does not mean smoke-free. All incense makes smoke and ash when it burns, and ours does too.',
  },
  {
    title: 'How to burn it well',
    text: 'Open a window. Use a heat-safe holder on a level surface, away from curtains, children and pets. Never leave it burning alone. If smoke troubles your breathing, do not use it.',
  },
]

export default async function CharcoalFreePage() {
  return (
    <ClientStateProvider initialCatalog={await loadCatalogForPage()}>
      <div className="flex min-h-screen flex-col bg-[#FAF6EE] text-[#2D1410]">
        <Navbar />
        <main className="flex-1">
          <PageHero
            title="What charcoal-free means"
            text="A plain answer, and how to enjoy agarbathis safely at home."
            cta={{ href: '/collection?category=Agarbathis', label: 'See agarbathis' }}
          />
          <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
            {SECTIONS.map((s) => (
              <section key={s.title} className="border-b border-[#E6DAC4] py-6 first:pt-0">
                <h2 className="text-xl font-semibold text-[#5E121B] sm:text-2xl">{s.title}</h2>
                <p className="mt-2 text-base leading-relaxed text-[#3D1D17]">{s.text}</p>
              </section>
            ))}
            <p className="pt-6 text-base leading-relaxed text-[#3D1D17]">
              We also want to give temple flowers a second purpose.{' '}
              <Link
                href="/our-story"
                className="font-semibold text-[#5E121B] underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#5E121B]"
              >
                Read our story
              </Link>
              .
            </p>
          </div>
        </main>
        <Footer />
      </div>
    </ClientStateProvider>
  )
}
