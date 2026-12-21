'use client'

import { Suspense, useState, useEffect, useMemo, useCallback, useRef } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  ShoppingCart, Heart, ChevronRight,
  SlidersHorizontal, Package, X, Check, Leaf,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { loadAdminCatalog, fetchCatalog } from '@/lib/catalog'
import {
  AGARBATHIS_SUBCATEGORIES,
  adminProductsSeed,
  isProductBestSeller,
  isProductVisible,
  matchesAgarbathisSubcategory,
  normalizeCategoryParam,
  parseProductPrice,
  resolveParentCategory,
  resolveProductImage,
  resolveProductOriginalPrice,
  resolveSubcategory,
  searchCatalogProducts,
  sortCatalogProducts,
  type AdminProduct,
} from '@/lib/catalog-data'
import { PromoHero, type PromoHeroSlide } from '@/components/PromoHero'
import { ProductImage } from '@/components/ProductImage'
import { Navbar } from '@/components/Navbar'
import { Footer } from '@/components/Footer'
import { ClientStateProvider, useClientState } from '@/lib/client-state'

interface CollectionProduct {
  id: number
  name: string
  subtitle?: string
  fragrance?: string
  description?: string
  price: number
  originalPrice?: number
  image: string
  category: string
  parentCategory: string
  subcategory: string
  isBestSeller: boolean
  status: string
  rating: number
  reviews?: number
  stock?: number
  source: 'admin'
}

function mapCatalogToCollection(raw: AdminProduct[]): CollectionProduct[] {
  return sortCatalogProducts(raw)
    .filter(isProductVisible)
    .map((p, idx) => ({
      id: p.id,
      name: p.name ?? 'Unnamed',
      subtitle: resolveSubcategory(p),
      price: parseProductPrice(p.price),
      originalPrice: resolveProductOriginalPrice(p, parseProductPrice(p.price)),
      image: resolveProductImage(p, idx),
      category: p.category || 'Agarbathis',
      parentCategory: resolveParentCategory(p),
      subcategory: resolveSubcategory(p),
      isBestSeller: isProductBestSeller(p),
      status: p.status || 'Active',
      rating: p.rating ?? 4.5,
      reviews: p.sales ?? 0,
      stock: p.stock,
      source: 'admin' as const,
    }))
}

type SortKey = 'featured' | 'price-asc' | 'price-desc' | 'rating'

const COLLECTION_TABS = ['All', 'Best Sellers', 'Combos', 'Agarbathis', 'Sambrani Cups', 'Others'] as const

function getCollectionHeroSlide(activeCategory: string, activeSub: string): PromoHeroSlide {
  const cat = activeCategory.toLowerCase()
  if (cat === 'combos') {
    return {
      badge: activeSub ? `COMBOS · ${activeSub.toUpperCase()}` : 'SACRED COMBOS',
      headline: 'Customizable Pooja Combos',
      subtext: '2-in-1, 4-in-1, 6-in-1, BLR & SMB Combo Packs',
      highlights: ['BLR Combo', 'SMB Combo', 'Pooja Sugandham'],
      ctaLabel: 'Browse Combos',
      ctaHref: '#collection-grid',
      images: [
        { src: '/assets/aistudio/image_03d49030.png', alt: 'BLR Combo pack' },
        { src: '/assets/aistudio/image_5195317e.png', alt: 'SMB Combo pack' },
        { src: '/assets/aistudio/image_7223406a.png', alt: 'Pooja Sugandham 4-in-1 Combo pack' },
        { src: '/assets/aistudio/image_89db4973.png', alt: 'Shri Pooja Sugandha pack' },
      ],
    }
  }
  if (cat === 'sambrani cups') {
    return {
      badge: activeSub ? `SAMBRANI CUPS · ${activeSub.toUpperCase()}` : 'SAMBRANI CUPS',
      headline: 'Pure Temple Sambrani',
      subtext: 'Natural Resin · Charcoal-Free Sacred Aroma',
      highlights: ['Chandan', 'Turmeric', 'Sambrani'],
      ctaLabel: 'Browse Sambrani Cups',
      ctaHref: '#collection-grid',
      images: [
        { src: '/images/products/chandan-02-photoshoot.jpg', alt: 'Chandanmala sambrani cup' },
        { src: '/images/products/turmeric-cup.jpg', alt: 'Turmeric sambrani cup' },
        { src: '/images/products/chandanmala-cup.jpg', alt: 'Chandanmala cup' },
        { src: '/images/products/sambarani-02-photoshoot.jpg', alt: 'Sambarani Divine Fragrance pack' },
      ],
    }
  }
  if (cat === 'agarbathis') {
    return {
      badge: activeSub ? `AGARBATHIS · ${activeSub.toUpperCase()}` : 'AGARBATHIS',
      headline: 'Handcrafted Agarbathis',
      subtext: 'Made from Sacred Temple Flowers · Charcoal Free',
      highlights: ['Floral', 'Traditional', 'Fancy', 'Jumbo'],
      ctaLabel: 'Browse Agarbathis',
      ctaHref: '#collection-grid',
      images: [
        { src: '/images/products/champa-02-photoshoot.jpg', alt: 'Champa Divine Fragrance agarbathi pack' },
        { src: '/images/products/chandana-raaja-02-photoshoot.jpg', alt: 'Chadhana Raajaa agarbathi pack' },
        { src: '/images/products/divya-gandha-02-photoshoot.jpg', alt: 'Sugandha Divya agarbathi pack' },
        { src: '/images/products/raja-parimala-champa-02-photoshoot.jpg', alt: 'Raja Parimala Champa agarbathi pack' },
      ],
    }
  }
  if (cat === 'best sellers') {
    return {
      badge: 'BEST SELLERS',
      headline: 'Most Loved Fragrances',
      subtext: 'Trusted by 500K+ Families Since 1948',
      highlights: ['Mukthi', 'Sakthi', 'Bhakthi'],
      ctaLabel: 'Shop Best Sellers',
      ctaHref: '#collection-grid',
      images: [
        { src: '/images/products/mukthi-02-photoshoot.jpg', alt: 'Mukthi agarbathi pack' },
        { src: '/images/products/sakthi-02-photoshoot.jpg', alt: 'Sakthi agarbathi pack' },
        { src: '/images/products/bhakthi.jpg', alt: 'Bhakthi agarbathi pack' },
        { src: '/images/products/chandana-raaja-02-photoshoot.jpg', alt: 'Chadhana Raajaa agarbathi pack' },
      ],
    }
  }
  if (cat === 'others') {
    return {
      badge: 'POOJA ESSENTIALS',
      headline: 'Sacred Ritual Essentials',
      subtext: 'Gift boxes, loban, long sticks & pooja favourites',
      highlights: ['Gift Box', 'White Loban', 'Big Sticks'],
      ctaLabel: 'Explore Essentials',
      ctaHref: '#collection-grid',
      images: [
        { src: '/images/products/gift-box.jpg', alt: 'Shri Fragrance gift box' },
        { src: '/images/products/white-loban.jpg', alt: 'White Loban pack' },
        { src: '/images/products/big-stick-5-feet.jpg', alt: 'Big Stick 5 feet pack' },
        { src: '/images/products/tikki.jpg', alt: 'Tikki pack' },
      ],
    }
  }
  return {
    badge: 'SACRED COLLECTION',
    headline: 'Sacred Temple Origins',
    subtext: 'Handcrafted Agarbathis, Sambrani Cups & Pooja Packs',
    highlights: ['Agarbathis', 'Sambrani Cups', 'Combos'],
    ctaLabel: 'Explore Catalog',
    ctaHref: '#collection-grid',
    images: [
      { src: '/images/products/champa-02-photoshoot.jpg', alt: 'Champa Divine Fragrance pack' },
      { src: '/images/products/divine-fragrance-collections-02-photoshoot.jpg', alt: 'Divine Fragrance Collections box' },
      { src: '/images/products/jasmine-02-photoshoot.jpg', alt: 'Jasmine Divine Fragrance pack' },
      { src: '/images/products/sandal-02-photoshoot.jpg', alt: 'Sandal Divine Fragrance pack' },
    ],
  }
}

function CollectionInner({
  initialCategory,
  initialSub,
  initialQuery,
}: {
  initialCategory: string
  initialSub: string
  initialQuery: string
}) {
  const router = useRouter()
  const { toast } = useToast()
  const {
    session,
    wishlist,
    addToCart,
    handleToggleWishlist,
    searchQuery,
    setSearchQuery,
  } = useClientState()

  const normalizedInitialCategory = normalizeCategoryParam(initialCategory)
  const [rawCatalog, setRawCatalog] = useState<AdminProduct[]>(adminProductsSeed)
  const [hydrated, setHydrated] = useState(true)
  const [activeCategory, setActiveCategory] = useState<string>(normalizedInitialCategory)
  const [activeSub, setActiveSub] = useState<string>(initialSub)
  const [sort, setSort] = useState<SortKey>('featured')
  const [justAdded, setJustAdded] = useState<number | null>(null)
  const [filtersVisible, setFiltersVisible] = useState(true)
  const lastScrollY = useRef(0)

  useEffect(() => {
    setSearchQuery(initialQuery)
  }, [initialQuery, setSearchQuery])

  useEffect(() => {
    const onScroll = () => {
      const currentY = Math.max(0, window.scrollY)
      const delta = currentY - lastScrollY.current
      if (currentY < 180) {
        setFiltersVisible(true)
        lastScrollY.current = currentY
      } else if (delta > 12) {
        setFiltersVisible(false)
        lastScrollY.current = currentY
      } else if (delta < -8) {
        setFiltersVisible(true)
        lastScrollY.current = currentY
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    let active = true
    const sync = () => {
      if (!active) return
      setRawCatalog(loadAdminCatalog())
      setHydrated(true)
    }
    queueMicrotask(sync)
    void fetchCatalog().then((list) => {
      if (!active) return
      setRawCatalog(list)
      setHydrated(true)
    })
    window.addEventListener('storage', sync)
    window.addEventListener('shri:catalog-change', sync)
    return () => {
      active = false
      window.removeEventListener('storage', sync)
      window.removeEventListener('shri:catalog-change', sync)
    }
  }, [])

  const allProducts = useMemo(() => mapCatalogToCollection(rawCatalog), [rawCatalog])

  const subcategoriesForActive = useMemo(() => {
    if (activeCategory === 'All' || activeCategory === 'Best Sellers' || activeCategory === 'Agarbathis') {
      return []
    }
    const subs = new Set<string>()
    for (const p of allProducts) {
      if (p.parentCategory === activeCategory || p.category === activeCategory) {
        if (p.subcategory) subs.add(p.subcategory)
      }
    }
    return Array.from(subs)
  }, [allProducts, activeCategory])

  // Use the shared catalog search so names, descriptions, keywords and Tamil
  // aliases all resolve through one source of truth (same logic as the navbar
  // and /api/products?q=).
  const searchMatchIds = useMemo(() => {
    const term = searchQuery.trim()
    if (!term) return null
    return new Set(searchCatalogProducts(rawCatalog, term, 500).map((r) => r.id))
  }, [rawCatalog, searchQuery])

  const visible = useMemo(() => {
    let list = allProducts.filter((p) => {
      let matchCategory = true
      if (activeCategory === 'Best Sellers') {
        matchCategory = p.isBestSeller
      } else if (activeCategory !== 'All') {
        matchCategory =
          p.parentCategory.toLowerCase() === activeCategory.toLowerCase() ||
          p.category.toLowerCase() === activeCategory.toLowerCase()
      }
      const matchSub = !activeSub
        ? true
        : activeCategory.toLowerCase() === 'agarbathis'
          ? matchesAgarbathisSubcategory(p, activeSub)
          : p.subcategory.toLowerCase() === activeSub.toLowerCase() ||
            p.category.toLowerCase() === activeSub.toLowerCase()
      const matchSearch = !searchMatchIds || searchMatchIds.has(p.id)
      return matchCategory && matchSub && matchSearch
    })
    if (sort === 'price-asc') list = [...list].sort((a, b) => a.price - b.price)
    else if (sort === 'price-desc') list = [...list].sort((a, b) => b.price - a.price)
    else if (sort === 'rating') list = [...list].sort((a, b) => b.rating - a.rating)
    return list
  }, [allProducts, activeCategory, activeSub, searchMatchIds, sort])

  const handleAddToCart = useCallback(
    (p: CollectionProduct, silent = false) => {
      if (!p.price) {
        toast({ title: 'Price unavailable', description: 'This product has no price set.' })
        return false
      }
      if (!p.status || p.status === 'Out of Stock' || (p.stock ?? 1) <= 0) {
        toast({ title: 'Out of stock', description: `${p.name} is currently unavailable.` })
        return false
      }
      const ok = addToCart(
        { id: p.id, name: p.name, price: p.price, image: p.image || '/assets/aistudio/image_03d49030.png' },
        silent,
      )
      if (ok && !silent) {
        setJustAdded(p.id)
        setTimeout(() => setJustAdded((curr) => (curr === p.id ? null : curr)), 1400)
      }
      return ok
    },
    [toast, addToCart],
  )

  const syncUrl = useCallback(
    (cat: string, sub: string, q: string) => {
      const params = new URLSearchParams()
      if (cat && cat !== 'All') params.set('category', cat)
      if (sub) params.set('sub', sub)
      if (q.trim()) params.set('q', q.trim())
      const qs = params.toString()
      const target = qs ? `/collection?${qs}` : '/collection'
      // Push to browser history so mobile Back navigates cleanly across categories
      router.push(target, { scroll: false })
    },
    [router],
  )

  const selectCategory = useCallback(
    (cat: string) => {
      setActiveCategory(cat)
      setActiveSub('')
      syncUrl(cat, '', searchQuery)
    },
    [searchQuery, syncUrl],
  )

  const selectSubcategory = useCallback(
    (sub: string) => {
      setActiveSub(sub)
      syncUrl(activeCategory, sub, searchQuery)
    },
    [activeCategory, searchQuery, syncUrl],
  )

  const resetAllFilters = useCallback(() => {
    setSearchQuery('')
    setActiveCategory('All')
    setActiveSub('')
    router.push('/collection', { scroll: false })
  }, [router, setSearchQuery])

  const heroSlides = useMemo(() => {
    const primary = getCollectionHeroSlide(activeCategory, activeSub)
    const secondary: PromoHeroSlide = {
      ...primary,
      badge: activeSub ? `${activeSub.toUpperCase()} · SHRI FRAGRANCE` : 'SHRI FRAGRANCE · EST. 1948',
      headline: 'Sacred fragrance, handcrafted for you',
      subtext: 'Discover temple-inspired aromas made in South India since 1948',
      highlights: ['Handcrafted', 'Charcoal-Free', 'Pan-India Delivery'],
      ctaLabel: 'Explore the Collection',
    }
    return [primary, secondary]
  }, [activeCategory, activeSub])

  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#2D0F13]">
      <Navbar />

      {/* ===== Collection Hero Banner ===== */}
      <PromoHero slides={heroSlides} ariaLabel="Collection hero" />

      {/* ===== Filter & Category Bar (Search lives only in Navbar) ===== */}
      <section className={`z-30 border-b border-[#B88A3B]/20 bg-[#FAF6EE]/95 backdrop-blur-md transition-transform duration-300 lg:sticky lg:top-[var(--shri-nav-h)] ${filtersVisible ? 'lg:translate-y-0' : 'lg:-translate-y-[calc(100%+var(--shri-nav-h))]'}`}>
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-3 py-2 sm:px-6 sm:py-3">
          {/* Breadcrumbs + Sort */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden whitespace-nowrap text-xs text-[#7A5C38]">
              <Link href="/" className="hover:text-[#5E121B] font-medium transition-colors">
                Home
              </Link>
              <ChevronRight className="w-3.5 h-3.5 opacity-60" />
              <button
                type="button"
                onClick={() => selectCategory('All')}
                className="hover:text-[#5E121B] font-medium transition-colors cursor-pointer"
              >
                Shop
              </button>
              {activeCategory !== 'All' && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                  <button
                    type="button"
                    onClick={() => selectSubcategory('')}
                    className={`font-semibold transition-colors cursor-pointer ${
                      activeSub ? 'text-[#7A5C38] hover:text-[#5E121B]' : 'text-[#5E121B]'
                    }`}
                  >
                    {activeCategory}
                  </button>
                </>
              )}
              {activeSub && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                  <span className="font-semibold text-[#5E121B]">{activeSub}</span>
                </>
              )}
            </nav>

            <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
              <SelectTrigger className="h-8 w-auto min-w-[125px] max-w-[180px] shrink-0 gap-1.5 border-[#B88A3B]/30 bg-white px-2.5 text-xs text-[#2D0F13] sm:h-9 sm:w-48 sm:px-3">
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-[#7A5C38]" />
                <SelectValue placeholder="Sort">
                  <span className="truncate">
                    {sort === 'featured'
                      ? 'Featured Order'
                      : sort === 'price-asc'
                        ? 'Price: Low to High'
                        : sort === 'price-desc'
                          ? 'Price: High to Low'
                          : 'Top Rated'}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="featured">Featured Order</SelectItem>
                <SelectItem value="price-asc">Price: Low to High</SelectItem>
                <SelectItem value="price-desc">Price: High to Low</SelectItem>
                <SelectItem value="rating">Top Rated</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto px-0.5 pb-0.5 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            {COLLECTION_TABS.map((cat) => {
              const active = activeCategory.toLowerCase() === cat.toLowerCase()
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => selectCategory(cat)}
                  className={`shrink-0 px-4 py-2 min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#5E121B] text-[#FAF6EE] border border-[#B88A3B]/50'
                      : 'bg-white text-[#5E121B]/80 border border-[#B88A3B]/25 hover:border-[#B88A3B]/60'
                  }`}
                >
                  {cat === 'All' ? 'View All Products' : cat}
                </button>
              )
            })}
          </div>

          {/* Agarbathis Structured Subcategories */}
          {activeCategory === 'Agarbathis' && (
            <div className="flex flex-wrap items-center gap-2 text-xs pt-0.5">
              <span className="text-[#7A5C38] font-medium shrink-0">Agarbathis:</span>
              <button
                type="button"
                onClick={() => selectSubcategory('')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  !activeSub
                    ? 'bg-[#5E121B] text-[#FAF6EE] font-semibold'
                    : 'bg-white border border-[#E6DAC4] text-[#5E121B] hover:border-[#B88A3B]'
                }`}
              >
                All
              </button>
              {AGARBATHIS_SUBCATEGORIES.map((sub) => {
                const isActive = activeSub.toLowerCase() === sub.label.toLowerCase()
                return (
                  <div key={sub.label} className="inline-flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => selectSubcategory(sub.label)}
                      className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#5E121B] text-[#FAF6EE] font-semibold'
                          : 'bg-white border border-[#E6DAC4] text-[#5E121B] hover:border-[#B88A3B]'
                      }`}
                    >
                      {sub.label}
                    </button>
                    {sub.children && (
                      <div className="inline-flex items-center gap-1 pl-1 border-l border-[#D9C7A8]">
                        {sub.children.map((nested) => {
                          const isNestedActive = activeSub.toLowerCase() === nested.toLowerCase()
                          return (
                            <button
                              key={nested}
                              type="button"
                              onClick={() => selectSubcategory(nested)}
                              className={`px-2 py-1 rounded-md text-[11px] transition-colors cursor-pointer ${
                                isNestedActive
                                  ? 'bg-[#B88A3B]/25 text-[#5E121B] font-semibold border border-[#B88A3B]/50'
                                  : 'bg-[#FAF6EE] text-[#7A5C38] hover:text-[#5E121B] border border-transparent'
                              }`}
                            >
                              {nested}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {/* Other Category Subcategories */}
          {subcategoriesForActive.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto text-xs pt-0.5 [&::-webkit-scrollbar]:hidden">
              <span className="text-[#7A5C38] font-medium shrink-0">Subcategory:</span>
              <button
                type="button"
                onClick={() => selectSubcategory('')}
                className={`shrink-0 px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  !activeSub
                    ? 'bg-[#B88A3B]/20 text-[#5E121B] font-semibold'
                    : 'text-[#7A5C38] hover:text-[#5E121B]'
                }`}
              >
                All
              </button>
              {subcategoriesForActive.map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => selectSubcategory(sub)}
                  className={`shrink-0 px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    activeSub.toLowerCase() === sub.toLowerCase()
                      ? 'bg-[#B88A3B]/20 text-[#5E121B] font-semibold'
                      : 'text-[#7A5C38] hover:text-[#5E121B]'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ===== Product Grid ===== */}
      <section id="collection-grid" className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs sm:text-sm text-[#7A5C38] tabular-nums">
            Showing <span className="font-semibold text-[#3D0D14]">{visible.length}</span> of{' '}
            {allProducts.length} products
            {searchQuery.trim() && (
              <span>
                {' '}
                for <strong className="text-[#5E121B]">&ldquo;{searchQuery.trim()}&rdquo;</strong>
              </span>
            )}
          </p>
          {(searchQuery.trim() || activeCategory !== 'All' || activeSub) && (
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-[#5E121B] hover:bg-[#B88A3B]/10"
              onClick={resetAllFilters}
            >
              <X className="w-3.5 h-3.5 mr-1" /> Reset filters
            </Button>
          )}
        </div>

        {hydrated && visible.length === 0 ? (
          <div className="text-center py-20 border border-dashed border-[#B88A3B]/35 rounded-xl bg-white/70">
            <Package className="w-10 h-10 text-[#B88A3B]/50 mx-auto mb-3" />
            <p className="text-[#5E121B] text-sm font-medium">No products match your selection.</p>
            <Button
              variant="link"
              className="text-[#9E6822] mt-1"
              onClick={resetAllFilters}
            >
              Show all products
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-6">
            {visible.map((p) => {
              const isWished = wishlist.includes(p.id)
              const inStock = p.status !== 'Out of Stock' && (p.stock ?? 1) > 0
              return (
                <Card
                  key={p.id}
                  role="link"
                  tabIndex={0}
                  onClick={() => router.push(`/products/${p.id}`)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      router.push(`/products/${p.id}`)
                    }
                  }}
                  className="group relative cursor-pointer flex-col gap-0 overflow-hidden border-[#E6DAC4] bg-[#F9F4EB] p-0 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-[#5E121B]/10"
                >
                  <div className="relative aspect-square w-full bg-[#F5EFE4] border-b border-[#E6DAC4] overflow-hidden">
                    <Link
                      href={`/products/${p.id}`}
                      aria-label={`View ${p.name}`}
                      className="relative block w-full h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#B88A3B]"
                    >
                      {p.image ? (
                        <ProductImage
                          src={p.image}
                          alt={p.name}
                          sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
                        />
                      ) : (
                        <Package className="w-14 h-14 text-[#B88A3B]/35" />
                      )}
                    </Link>

                    {/* Carbon-Free Badge */}
                    <span className="absolute bottom-2 left-2 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50/95 text-emerald-800 border border-emerald-200/80 text-[10px] font-semibold shadow-xs pointer-events-none">
                      <Leaf className="w-3 h-3 shrink-0" />
                      Carbon-Free
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleToggleWishlist({
                          id: p.id,
                          name: p.name,
                          category: p.parentCategory,
                          price: p.price,
                          originalPrice: p.originalPrice ?? p.price,
                          image: p.image || '',
                          inStock,
                        })
                      }}
                      title={isWished ? `Remove ${p.name} from wishlist` : `Save ${p.name} to wishlist`}
                      aria-label={isWished ? `Remove ${p.name} from wishlist` : `Save ${p.name} to wishlist`}
                      className="absolute top-2.5 right-2.5 z-10 h-7 px-2.5 rounded-full bg-white/95 border border-[#E6DAC4] flex items-center justify-center gap-1 text-[11px] font-semibold text-[#5E121B] hover:border-[#5E121B] transition-colors shadow-xs cursor-pointer"
                    >
                      <Heart className={`w-3.5 h-3.5 shrink-0 ${isWished ? 'fill-[#5E121B] text-[#5E121B]' : ''}`} />
                      <span>{isWished ? 'Saved' : 'Wishlist'}</span>
                    </button>
                  </div>

                  <CardContent className="p-3.5 sm:p-4 flex-1">
                    <Link href={`/products/${p.id}`} className="block">
                      <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#7A5C38]">
                        {p.parentCategory}
                        {p.subcategory && p.subcategory !== p.parentCategory ? ` · ${p.subcategory}` : ''}
                      </p>
                      <h3 className="font-semibold text-[#3D0D14] text-sm sm:text-[15px] leading-snug mt-1 line-clamp-2 hover:text-[#5E121B]">
                        {p.name}
                      </h3>
                      <div className="flex items-baseline gap-2 mt-2">
                        <span className="text-base sm:text-lg font-bold text-[#5E121B] tabular-nums">
                          ₹{p.price}
                        </span>
                        {(p.originalPrice ?? p.price) > p.price && (
                          <span className="text-xs sm:text-sm text-[#7A5C38] line-through tabular-nums">
                            ₹{p.originalPrice}
                          </span>
                        )}
                      </div>
                    </Link>
                  </CardContent>

                  <CardFooter className="grid grid-cols-1 gap-1.5 p-3 pt-0 min-[360px]:grid-cols-[minmax(0,1fr)_58px] sm:flex sm:p-4 sm:pt-0 sm:gap-2">
                    <Button
                      onClick={(e) => {
                        e.stopPropagation()
                        if (handleAddToCart(p, true)) {
                          router.push(session ? '/checkout' : '/login?next=/checkout')
                        }
                      }}
                      className="min-h-[40px] min-w-0 px-1.5 border border-[#B88A3B]/35 bg-[#5E121B] text-[11px] font-semibold whitespace-nowrap text-[#FAF6EE] hover:bg-[#450B12] sm:flex-1 sm:px-4 sm:text-xs"
                      size="sm"
                    >
                      <span>Buy Now</span>
                    </Button>
                    <Button
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleAddToCart(p)
                      }}
                      title={justAdded === p.id ? 'Added to cart' : `Add ${p.name} to cart`}
                      aria-label={`Add ${p.name} to cart`}
                      className="h-[40px] w-[58px] shrink-0 gap-1 border-[#B88A3B]/40 bg-white px-1.5 text-[11px] font-semibold whitespace-nowrap text-[#5E121B] hover:bg-[#5E121B]/5 sm:px-3 sm:text-xs"
                      size="sm"
                    >
                      {justAdded === p.id ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>Added</span>
                        </>
                      ) : (
                        <>
                          <ShoppingCart className="w-4 h-4 shrink-0" />
                          <span>Cart</span>
                        </>
                      )}
                    </Button>
                  </CardFooter>
                </Card>
              )
            })}
          </div>
        )}
      </section>

      <Footer />
    </div>
  )
}

function CollectionContent() {
  const searchParams = useSearchParams()
  const key = searchParams.toString()
  return (
    <CollectionInner
      key={key}
      initialCategory={searchParams.get('category') || 'All'}
      initialSub={searchParams.get('sub') || ''}
      initialQuery={searchParams.get('q') || ''}
    />
  )
}

export default function CollectionPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAF6EE]">
          <div className="w-9 h-9 rounded-full border-3 border-[#5E121B] border-t-transparent animate-spin" />
        </div>
      }
    >
      <ClientStateProvider>
        <CollectionContent />
      </ClientStateProvider>
    </Suspense>
  )
}
