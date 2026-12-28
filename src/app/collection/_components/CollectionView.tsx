'use client'

import { useEffect, useMemo, type MouseEvent } from 'react'
import Link from '@/components/ShopLink'
import { useSearchParams } from 'next/navigation'
import { Footer } from '@/components/Footer'
import { Navbar } from '@/components/Navbar'
import { useClientState } from '@/lib/client-state'
import { isProductVisible } from '@/lib/catalog-data'
import { buildWhatsAppClickToChatUrl } from '@/lib/whatsapp'
import { BagBar, BottomBarSpacer } from './BagProgress'
import { collectionHref, resolveCollection, SORTS, type CollectionQuery, type SortKey } from './filters'
import { OrderFacts } from './OrderFacts'
import { ProductCard } from './ProductCard'

const focusRing = 'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#5E121B]'

export function CollectionView() {
  const searchParams = useSearchParams()
  const { cartCount, catalogProducts, setSearchQuery } = useClientState()
  const view = useMemo(() => resolveCollection(catalogProducts, searchParams), [catalogProducts, searchParams])
  const { category, sub, q, sort, products } = view
  const liveCategories = [...new Set(catalogProducts.filter(isProductVisible).map(p=>p.category?.trim()).filter(Boolean))]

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
    `shri-collection-filter ${focusRing} ${
      active
        ? 'border-[#5E121B] bg-[#5E121B] text-[#FAF6EE]'
        : 'border-[#CDB98F] bg-white text-[#5E121B] hover:border-[#5E121B]'
    }`

  return (
    <div className="shri-collection-page min-h-screen bg-[#FAF6EE] text-[#2D0F13]">
      <Navbar />

      <main id="collection-grid" className="shri-collection-shell scroll-mt-24">
        <nav aria-label="Breadcrumb" className="shri-collection-bread">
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

        <div className="shri-collection-heading">
          <div><div className="bloom-eyebrow shri-collection-kicker">Shri Fragrance</div>
            <h1 className="shri-collection-title">{category === 'All' && !q ? <>All <em>fragrances.</em></> : view.title}</h1>
          </div>
          {view.text && <p className="shri-collection-intro">{view.text}</p>}
        </div>
        <OrderFacts className="shri-collection-strip" />

        <nav className="shri-live-category-links" aria-label="Catalog categories">
          <span>Current catalog categories</span>
          {liveCategories.map(c=><Link key={c} {...link({category:c,sub:''})} aria-current={c===category?'true':undefined}>{c}</Link>)}
        </nav>
        <nav aria-label="Product categories" className="shri-collection-categories">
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

        <div className="shri-collection-controls">
          <p role="status" className="text-sm tabular-nums text-[#5A3A1E]">
            {products.length} {products.length === 1 ? 'product' : 'products'}
          </p>
          <div className="shri-collection-tools">
            <form className="shri-collection-search" onSubmit={e=>{e.preventDefault();const q=String(new FormData(e.currentTarget).get('q')??'').trim().slice(0,80);window.history.pushState(null,'',collectionHref({category,sub,q,sort}))}}>
              <input type="search" aria-label="Search product catalog" name="q" placeholder="Find a fragrance" maxLength={80} defaultValue={q} key={q}/>
              <button type="submit" aria-label="Search product catalog">Search</button>
            </form>
          <label className="flex items-center gap-2 text-sm text-[#5A3A1E]">
            Sort
            <select
              value={sort}
              onChange={(e) =>
                window.history.pushState(null, '', collectionHref({ category, sub, q, sort: e.target.value as SortKey }))
              }
              className={`shri-collection-sort ${focusRing}`}
            >
              {Object.entries(SORTS).map(([key, label]) => (
                <option key={key} value={key}>
                  {key === 'featured' && q ? 'Best match' : label}
                </option>
              ))}
            </select>
          </label>
          </div>
        </div>

        {products.length > 0 ? (
          <div className="shri-collection-grid">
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
      <BagBar />
    </div>
  )
}
