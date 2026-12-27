import type { Metadata } from 'next'
import Link from '@/components/ShopLink'
import { headers } from 'next/headers'
import { Footer } from '@/components/Footer'
import { JsonLd } from '@/components/JsonLd'
import { Navbar } from '@/components/Navbar'
import { ClientStateProvider } from '@/lib/client-state'
import { buildFaq } from '@/lib/faq'
import { getPaymentProvider } from '@/lib/payments'
import { breadcrumbLd } from '@/lib/seo'
import { loadCatalogForPage, loadMinOrderValue } from '@/lib/storefront'

const description =
  'Minimum order, payment, delivery cost and order tracking at Shri Fragrance, and how agarbathi, sambrani, loban and dhoop differ.'

export const metadata: Metadata = {
  title: 'Questions about orders, delivery and incense',
  description,
  alternates: { canonical: '/faq' },
}

export default async function FaqPage() {
  const [catalog, minOrder, requestHeaders] = await Promise.all([loadCatalogForPage(), loadMinOrderValue(), headers()])
  const groups = buildFaq({ minOrder, ordersOpen: getPaymentProvider({ headers: requestHeaders }) !== null })

  return (
    <ClientStateProvider initialCatalog={catalog}>
      <JsonLd
        graph={[
          {
            '@type': 'FAQPage',
            mainEntity: groups.flatMap((group) =>
              group.items.map((item) => ({
                '@type': 'Question',
                name: item.question,
                acceptedAnswer: { '@type': 'Answer', text: item.answer },
              })),
            ),
          },
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: 'FAQ', path: '/faq' },
          ]),
        ]}
      />
      <div className="flex min-h-screen flex-col bg-[#FAF6EE] text-[#2D1410]">
        <Navbar />
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-14 pt-6 sm:px-6 sm:pb-20 sm:pt-10">
          <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-sm text-[#6B4A35]">
            <Link href="/" className="inline-flex min-h-6 items-center hover:underline">
              Home
            </Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">FAQ</span>
          </nav>
          <h1 className="text-balance text-2xl font-semibold leading-tight text-[#3D0D14] sm:text-4xl">
            Questions about orders, delivery and incense
          </h1>
          {groups.map((group) => (
            <section key={group.title} className="mt-9">
              <h2 className="text-lg font-semibold text-[#5E121B] sm:text-xl">{group.title}</h2>
              <div className="mt-3 divide-y divide-[#E6DAC4] border-y border-[#E6DAC4]">
                {group.items.map((item) => (
                  <div key={item.id} id={item.id} className="scroll-mt-48 py-5">
                    <h3 className="text-base font-semibold text-[#3D0D14]">{item.question}</h3>
                    <p className="mt-1.5 text-[15px] leading-relaxed text-[#4F453B]">{item.answer}</p>
                    {item.link && (
                      <Link
                        href={item.link.href}
                        className="mt-1 inline-flex min-h-9 items-center text-sm font-semibold text-[#5E121B] underline underline-offset-4"
                      >
                        {item.link.label}
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </main>
        <Footer />
      </div>
    </ClientStateProvider>
  )
}
