'use client'

import { useEffect, useMemo, type MouseEvent } from 'react'
import Link from '@/components/ShopLink'
import { useSearchParams } from 'next/navigation'
import { Footer } from '@/components/Footer'
import { Navbar } from '@/components/Navbar'
import { useClientState } from '@/lib/client-state'
import { buildWhatsAppClickToChatUrl } from '@/lib/whatsapp'
import { BagBar, BottomBarSpacer } from './BagProgress'
import { collectionHref, resolveCollection, SORTS, type CollectionQuery, type SortKey } from './filters'
import { OrderFacts } from './OrderFacts'
import { ProductCard } from './ProductCard'

const focusRing = 'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#5E121B]'

export function CollectionView({ minOrder }: { minOrder: number }) {
  const searchParams = useSearchParams()
  const { cartCount, catalogProducts, setSearchQuery } = useClientState()
  const view = useMemo(() => resolveCollection(catalogProducts, searchParams), [catalogProducts, searchParams])
  const { category, sub, q, sort, products } = view

  // Keep the search box in the header in step with the address.
  useEffect(() => setSearchQuery(q), [q, setSearchQuery])
  useEffect(() => {
    document.title = `${view.title} | Shri Fragrance`
  }, [view.title])

  const link = (change: Partial<CollectionQuery>) => {
    const href = collectionHref({ category, sub, q, sort, ...change })
    return {
      href,
      scroll: false,
      prefetch: false,
      // The full list is already here, so filter in place. The address and the
      // Back button still work; new-tab clicks stay ordinary links.
      onClick: (e: MouseEvent) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        window.history.pushState(null, '', href)
      },
    }
  }

  const chip = (active: boolean) =>
    `flex min-h-11 shrink-0 items-center rounded-lg border px-4 text-sm font-medium transition-colors ${focusRing} ${
      active
        ? 'border-[#5E121B] bg-[#5E121B] text-[#FAF6EE]'
        : 'border-[#CDB98F] bg-white text-[#5E121B] hover:border-[#5E121B]'
    }`

  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#2D0F13]">
      <Navbar />

      <main id="collection-grid" className="mx-auto max-w-7xl scroll-mt-24 px-4 pb-12 pt-4 sm:px-6 sm:pt-6">
        <nav aria-label="Breadcrumb" className="text-[13px] text-[#6B4A35]">
          <ol className="flex flex-wrap items-center gap-x-2">
            <li>
              <Link href="/" className={`inline-flex min-h-6 items-center hover:underline ${focusRing}`}>
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              {category === 'All' && !q ? (
                <span aria-current="page">Shop</span>
              ) : (
                <Link
                  {...link({ category: 'All', sub: '', q: '' })}
                  className={`inline-flex min-h-6 items-center hover:underline ${focusRing}`}
                >
                  Shop
                </Link>
              )}
            </li>
          </ol>
        </nav>

        <h1
          className="mt-2 text-balance text-[28px] font-semibold leading-tight text-[#5E121B] sm:text-4xl"
          style={{ fontFamily: 'var(--font-playfair), Georgia, serif' }}
        >
          {view.title}
        </h1>
        {view.text && (
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#4B2E1E] sm:text-base">{view.text}</p>
        )}
        <OrderFacts minOrder={minOrder} className="mt-3 border-l-2 border-[#B88A3B] pl-3" />

        {/* Below 1024px the header shows the same categories. */}
        <nav aria-label="Product categories" className="mt-6 hidden flex-wrap gap-2 lg:flex">
          {view.categories.map((c) => (
            <Link
              key={c.key}
              {...link({ category: c.key, sub: '' })}
              aria-current={c.key === category ? 'true' : undefined}
              className={chip(c.key === category)}
            >
              {c.label}
              <span className={`ml-2 text-xs tabular-nums ${c.key === category ? 'text-[#EBDEC7]' : 'text-[#6B4A35]'}`}>
                {c.count}
              </span>
            </Link>
          ))}
        </nav>

        {view.subs.length > 0 && (
          <nav
            aria-label="Types"
            className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 lg:mt-3"
          >
            <Link {...link({ sub: '' })} aria-current={sub ? undefined : 'true'} className={chip(!sub)}>
              All types
            </Link>
            {view.subs.map((s) => (
              <Link
                key={s}
                {...link({ sub: s })}
                aria-current={s === sub ? 'true' : undefined}
                className={chip(s === sub)}
              >
                {s}
              </Link>
            ))}
          </nav>
        )}

        <div className="mb-4 mt-5 flex min-h-11 items-center justify-between gap-3">
          <p role="status" className="text-sm tabular-nums text-[#5A3A1E]">
            {products.length} {products.length === 1 ? 'product' : 'products'}
          </p>
          <label className="flex items-center gap-2 text-sm text-[#5A3A1E]">
            Sort
            <select
              value={sort}
              onChange={(e) =>
                window.history.pushState(null, '', collectionHref({ category, sub, q, sort: e.target.value as SortKey }))
              }
              className={`h-11 rounded-lg border border-[#8A6A3B] bg-white px-3 text-base text-[#2D0F13] sm:text-sm ${focusRing}`}
            >
              {Object.entries(SORTS).map(([key, label]) => (
                <option key={key} value={key}>
                  {key === 'featured' && q ? 'Best match' : label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {products.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {products.map((p, i) => (
              <ProductCard key={p.id} product={p} priority={i < 2} />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-[#D9C7A8] bg-white px-5 py-10 text-center">
            <h2 className="text-lg font-semibold text-[#5E121B]">Nothing matches here</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#4B2E1E]">
              {view.matchesEverywhere > 0
                ? `Other categories have ${view.matchesEverywhere} matching ${view.matchesEverywhere === 1 ? 'product' : 'products'}.`
                : 'Try a fragrance name such as jasmine, sandal or sambrani, in English or Tamil. You can also ask us.'}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {view.matchesEverywhere > 0 && (
                <Link {...link({ category: 'All', sub: '' })} className={chip(true)}>
                  Search all products
                </Link>
              )}
              <Link {...link({ category: 'All', sub: '', q: '' })} className={chip(view.matchesEverywhere === 0)}>
                Show all products
              </Link>
              <a
                href={buildWhatsAppClickToChatUrl(`Hello Shri Fragrance! I am looking for: ${q || view.title}`)}
                target="_blank"
                rel="noopener noreferrer"
                className={chip(false)}
              >
                Ask on WhatsApp
              </a>
            </div>
          </div>
        )}

        {view.notes.length > 0 && (
          <section aria-label="Good to know" className="mt-12 grid gap-6 border-t border-[#E6DAC4] pt-8 sm:grid-cols-2 sm:gap-10">
            {view.notes.map((note) => (
              <div key={note.question}>
                <h2 className="text-base font-semibold text-[#5E121B] sm:text-lg">{note.question}</h2>
                <p className="mt-1.5 text-[15px] leading-relaxed text-[#4B2E1E]">{note.answer}</p>
                <Link
                  href={note.link.href}
                  className={`mt-1 inline-flex min-h-9 items-center text-sm font-semibold text-[#5E121B] underline underline-offset-4 ${focusRing}`}
                >
                  {note.link.label}
                </Link>
              </div>
            ))}
          </section>
        )}
      </main>

      <Footer />
      {cartCount > 0 && <BottomBarSpacer />}
      <BagBar minOrder={minOrder} />
    </div>
  )
}
