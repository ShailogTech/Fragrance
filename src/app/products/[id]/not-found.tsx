import Link from '@/components/ShopLink'
import { Footer } from '@/components/Footer'
import { Navbar } from '@/components/Navbar'
import { ClientStateProvider } from '@/lib/client-state'
import { loadCatalogForPage } from '@/lib/storefront'

export default async function ProductNotFound() {
  return (
    <ClientStateProvider initialCatalog={await loadCatalogForPage()}>
      <div className="min-h-screen bg-[#FAF6EE] text-[#2D0F13]">
        <Navbar />
        <main className="mx-auto max-w-xl px-4 py-16 text-center sm:py-24">
          <h1 className="text-2xl font-semibold text-[#5E121B] sm:text-3xl">We could not find this product</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-[#4B2E1E]">
            The link may be old, or the shop no longer sells it.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {[
              { href: '/collection', label: 'See all fragrances' },
              { href: '/collection?category=Agarbathis', label: 'Agarbathis' },
              { href: '/collection?category=Sambrani+Cups', label: 'Sambrani cups' },
            ].map((l, i) => (
              <Link
                key={l.href}
                href={l.href}
                className={`flex min-h-11 items-center rounded-lg border border-[#5E121B] px-5 text-sm font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#5E121B] ${
                  i === 0 ? 'bg-[#5E121B] text-[#FAF6EE]' : 'text-[#5E121B] hover:bg-white'
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>
        </main>
        <Footer />
      </div>
    </ClientStateProvider>
  )
}
