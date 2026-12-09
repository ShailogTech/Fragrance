'use client'

import { Suspense, useState, useEffect, useMemo, useCallback } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  ArrowLeft, Search, Star, ShoppingCart, Eye, Heart,
  FlameKindling, SlidersHorizontal, Package, X, Check, Flame, Menu,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import {
  Dialog, DialogContent, DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { addToStoredCart, loadCart, fetchCart, type CartLine } from '@/lib/cart'
import { loadAdminCatalog, fetchCatalog } from '@/lib/catalog'
import {
  adminProductsSeed,
  buildCategoryTree,
  isProductBestSeller,
  isProductVisible,
  parseProductPrice,
  resolveParentCategory,
  resolveProductImage,
  resolveSubcategory,
  sortCatalogProducts,
  type AdminProduct,
} from '@/lib/catalog-data'
import { fetchWishlist, toggleWishlist as toggleWishlistBackend } from '@/lib/wishlist'
import { ensureAdminSeed, getSession, subscribeAuth, type Session } from '@/lib/auth'
import { MobileCategoryNav } from '@/components/MobileCategoryNav'
import { AnnouncementBar } from '@/components/AnnouncementBar'
import { HeroBanner, type HeroSlide } from '@/components/HeroBanner'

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
      image: resolveProductImage(p, idx),
      category: p.category || 'Bathis',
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

const COLLECTION_TABS = ['All', 'Best Sellers', 'Combos', 'Bathis', 'Cups'] as const

function getCollectionHeroSlide(activeCategory: string, activeSub: string): HeroSlide {
  const cat = activeCategory.toLowerCase()
  if (cat === 'combos') {
    return {
      badge: activeSub ? `COMBOS · ${activeSub.toUpperCase()}` : 'SACRED COMBOS',
      headline: 'Buy Pack of 4 @ ₹300',
      subtext: 'Offer auto applied · Customizable Pooja Packs',
      ctaLabel: 'Browse Combos',
      ctaHref: '#collection-grid',
      image: '/images/hero-banner-sticks.jpg',
    }
  }
  if (cat === 'cups') {
    return {
      badge: activeSub ? `CUPS · ${activeSub.toUpperCase()}` : 'SAMBRANI & CUPS',
      headline: 'Pure Temple Sambrani',
      subtext: '100% Natural Resin · Charcoal-Free Sacred Aroma',
      ctaLabel: 'Browse Cups',
      ctaHref: '#collection-grid',
      image: '/images/hero-banner-sticks.jpg',
    }
  }
  if (cat === 'bathis') {
    return {
      badge: activeSub ? `BATHIS · ${activeSub.toUpperCase()}` : 'BATHIS & STICKS',
      headline: 'Handcrafted Agarbathi',
      subtext: 'Made from Sacred Temple Flowers · Charcoal Free',
      ctaLabel: 'Browse Bathis',
      ctaHref: '#collection-grid',
      image: '/images/hero-banner-sticks.jpg',
    }
  }
  if (cat === 'best sellers') {
    return {
      badge: 'BEST SELLERS',
      headline: 'Most Loved Fragrances',
      subtext: 'Trusted by 500K+ Families Since 1948',
      ctaLabel: 'Shop Best Sellers',
      ctaHref: '#collection-grid',
      image: '/images/hero-banner-sticks.jpg',
    }
  }
  return {
    badge: 'SACRED COLLECTION',
    headline: 'Sacred Temple Origins',
    subtext: 'Handcrafted Agarbathi, Sambrani Cups & Pooja Packs',
    ctaLabel: 'Explore Catalog',
    ctaHref: '#collection-grid',
    image: '/images/hero-banner-sticks.jpg',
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

  const [rawCatalog, setRawCatalog] = useState<AdminProduct[]>(adminProductsSeed)
  const [hydrated, setHydrated] = useState(true)
  const [activeCategory, setActiveCategory] = useState<string>(initialCategory)
  const [activeSub, setActiveSub] = useState<string>(initialSub)
  const [search, setSearch] = useState(initialQuery)
  const [sort, setSort] = useState<SortKey>('featured')
  const [wishlist, setWishlist] = useState<number[]>([])
  const [quickView, setQuickView] = useState<CollectionProduct | null>(null)
  const [justAdded, setJustAdded] = useState<number | null>(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [cartCount, setCartCount] = useState(0)
  const [session, setSession] = useState<Session | null>(null)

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

  useEffect(() => {
    ensureAdminSeed()
    queueMicrotask(() => setSession(getSession()))
    const unsub = subscribeAuth(() => setSession(getSession()))
    return unsub
  }, [])

  useEffect(() => {
    let active = true
    const updateCartCount = (lines: CartLine[]) => {
      if (active) setCartCount(lines.reduce((n, l) => n + l.quantity, 0))
    }
    queueMicrotask(() => updateCartCount(loadCart()))
    void fetchCart().then((items) => {
      updateCartCount(items)
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    void fetchWishlist().then((items) => {
      if (active) setWishlist(items.map((i) => i.id))
    })
    return () => {
      active = false
    }
  }, [])

  const allProducts = useMemo(() => mapCatalogToCollection(rawCatalog), [rawCatalog])
  const categoryTree = useMemo(() => buildCategoryTree(rawCatalog), [rawCatalog])

  const subcategoriesForActive = useMemo(() => {
    if (activeCategory === 'All' || activeCategory === 'Best Sellers') return []
    const subs = new Set<string>()
    for (const p of allProducts) {
      if (p.parentCategory === activeCategory || p.category === activeCategory) {
        if (p.subcategory) subs.add(p.subcategory)
      }
    }
    return Array.from(subs)
  }, [allProducts, activeCategory])

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    let list = allProducts.filter((p) => {
      let matchCategory = true
      if (activeCategory === 'Best Sellers') {
        matchCategory = p.isBestSeller
      } else if (activeCategory !== 'All') {
        matchCategory =
          p.parentCategory.toLowerCase() === activeCategory.toLowerCase() ||
          p.category.toLowerCase() === activeCategory.toLowerCase()
      }
      const matchSub =
        !activeSub ||
        p.subcategory.toLowerCase() === activeSub.toLowerCase() ||
        p.category.toLowerCase() === activeSub.toLowerCase()
      const matchSearch =
        !term ||
        p.name.toLowerCase().includes(term) ||
        (p.fragrance ?? '').toLowerCase().includes(term) ||
        (p.subtitle ?? '').toLowerCase().includes(term) ||
        p.parentCategory.toLowerCase().includes(term)
      return matchCategory && matchSub && matchSearch
    })
    if (sort === 'price-asc') list = [...list].sort((a, b) => a.price - b.price)
    else if (sort === 'price-desc') list = [...list].sort((a, b) => b.price - a.price)
    else if (sort === 'rating') list = [...list].sort((a, b) => b.rating - a.rating)
    return list
  }, [allProducts, activeCategory, activeSub, search, sort])

  const handleAddToCart = useCallback(
    (p: CollectionProduct) => {
      if (!p.price) {
        toast({ title: 'Price unavailable', description: 'This product has no price set.' })
        return
      }
      const line: CartLine = {
        id: p.id,
        name: p.name,
        price: p.price,
        image: p.image || '/assets/aistudio/image_03d49030.png',
        quantity: 1,
      }
      const nextCart = addToStoredCart([line])
      setCartCount(nextCart.reduce((n, l) => n + l.quantity, 0))
      setJustAdded(p.id)
      setTimeout(() => setJustAdded((curr) => (curr === p.id ? null : curr)), 1400)
      toast({ title: 'Added to cart', description: `${p.name} added.` })
    },
    [toast],
  )

  const toggleWishlist = useCallback((p: CollectionProduct) => {
    const next = toggleWishlistBackend({
      id: p.id,
      name: p.name,
      price: p.price,
      originalPrice: p.originalPrice ?? p.price,
      image: p.image || '',
    })
    setWishlist(next.map((i) => i.id))
  }, [])

  const selectCategory = useCallback((cat: string) => {
    setActiveCategory(cat)
    setActiveSub('')
  }, [])

  const heroSlides = useMemo(
    () => [getCollectionHeroSlide(activeCategory, activeSub)],
    [activeCategory, activeSub],
  )

  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#2D0F13]">
      {/* ===== Announcement Bar ===== */}
      <AnnouncementBar />

      {/* ===== Header ===== */}
      <header className="sticky top-0 z-40 bg-[#FAF6EE]/95 backdrop-blur-md border-b border-[#B88A3B]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open category navigation"
              className="lg:hidden flex items-center justify-center w-11 h-11 rounded-lg text-[#5E121B] hover:bg-[#B88A3B]/10 transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link
              href="/"
              className="flex items-center gap-2 text-[#5E121B] font-semibold hover:text-[#9E6822] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="text-sm whitespace-nowrap">Home</span>
            </Link>
          </div>

          <span className="font-serif text-base sm:text-lg font-bold text-[#5E121B] tracking-wide truncate">
            {activeCategory === 'All' ? 'All Products' : activeCategory}
            {activeSub ? ` · ${activeSub}` : ''}
          </span>

          <Link
            href="/cart"
            className="text-xs sm:text-sm font-semibold text-[#5E121B] hover:text-[#9E6822] transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Cart{cartCount > 0 ? ` (${cartCount})` : ''}</span>
          </Link>
        </div>
      </header>

      <MobileCategoryNav
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        categoryTree={categoryTree}
        cartCount={cartCount}
        session={session}
      />

      {/* ===== Collection Hero Banner ===== */}
      <HeroBanner slides={heroSlides} compact />

      {/* ===== Filter & Search Bar ===== */}
      <section className="sticky top-16 z-30 bg-[#FAF6EE]/95 backdrop-blur-md border-b border-[#B88A3B]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7A5C38]/70" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by product name or category..."
                className="pl-10 h-10 border-[#B88A3B]/30 bg-white focus:border-[#5E121B]"
              />
            </div>
            <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
              <SelectTrigger className="sm:w-52 h-10 border-[#B88A3B]/30 bg-white text-[#2D0F13]">
                <SlidersHorizontal className="w-3.5 h-3.5 mr-1.5 text-[#7A5C38]" />
                <SelectValue placeholder="Sort" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="featured">Featured Order</SelectItem>
                <SelectItem value="price-asc">Price: Low to High</SelectItem>
                <SelectItem value="price-desc">Price: High to Low</SelectItem>
                <SelectItem value="rating">Top Rated</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            {COLLECTION_TABS.map((cat) => {
              const active = activeCategory.toLowerCase() === cat.toLowerCase()
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => selectCategory(cat)}
                  className={`shrink-0 px-4 py-2 min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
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

          {subcategoriesForActive.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto text-xs pt-0.5 [&::-webkit-scrollbar]:hidden">
              <span className="text-[#7A5C38] shrink-0">Subcategory:</span>
              <button
                type="button"
                onClick={() => setActiveSub('')}
                className={`shrink-0 px-2.5 py-1 rounded-md transition-colors ${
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
                  onClick={() => setActiveSub(sub)}
                  className={`shrink-0 px-2.5 py-1 rounded-md transition-colors ${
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
        <div className="mb-5 flex items-center justify-between gap-4">
          <p className="text-xs sm:text-sm text-[#7A5C38] tabular-nums">
            Showing <span className="font-semibold text-[#3D0D14]">{visible.length}</span> of{' '}
            {allProducts.length} products
          </p>
          {(search || activeCategory !== 'All' || activeSub) && (
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-[#5E121B] hover:bg-[#B88A3B]/10"
              onClick={() => {
                setSearch('')
                setActiveCategory('All')
                setActiveSub('')
              }}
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
              onClick={() => {
                setSearch('')
                setActiveCategory('All')
                setActiveSub('')
              }}
            >
              Show all products
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-6">
            {visible.map((p) => {
              const isWished = wishlist.includes(p.id)
              return (
                <Card
                  key={p.id}
                  className="group relative overflow-hidden border-[#B88A3B]/20 bg-white transition-all duration-200 hover:shadow-lg hover:shadow-[#5E121B]/10 hover:-translate-y-0.5 flex flex-col"
                >
                  <div className="relative aspect-[4/5] bg-[#FFFDF9] overflow-hidden border-b border-[#B88A3B]/10">
                    <button
                      type="button"
                      onClick={() => setQuickView(p)}
                      aria-label={`Quick view ${p.name}`}
                      className="w-full h-full p-2 sm:p-3 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#B88A3B]"
                    >
                      {p.image ? (
                        <img
                          src={p.image}
                          alt={p.name}
                          loading="lazy"
                          className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <Package className="w-14 h-14 text-[#B88A3B]/35" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleWishlist(p)
                      }}
                      aria-label="Toggle wishlist"
                      className="absolute top-2.5 right-2.5 z-10 w-9 h-9 rounded-full bg-white/95 border border-[#B88A3B]/20 flex items-center justify-center text-[#5E121B] hover:border-[#5E121B] transition-colors shadow-xs"
                    >
                      <Heart className={`w-4 h-4 ${isWished ? 'fill-[#5E121B] text-[#5E121B]' : ''}`} />
                    </button>
                  </div>

                  <CardContent
                    onClick={() => setQuickView(p)}
                    className="p-3.5 sm:p-4 flex-1 cursor-pointer"
                  >
                    <p className="text-[11px] uppercase tracking-[0.1em] text-[#7A5C38]">
                      {p.parentCategory}
                      {p.subcategory && p.subcategory !== p.parentCategory ? ` · ${p.subcategory}` : ''}
                    </p>
                    <h3 className="font-serif font-semibold text-[#3D0D14] text-sm sm:text-base leading-snug mt-1 line-clamp-2">
                      {p.name}
                    </h3>
                    <div className="flex items-baseline gap-2 mt-2">
                      <span className="text-base sm:text-lg font-bold text-[#5E121B] tabular-nums">
                        ₹{p.price}
                      </span>
                    </div>
                  </CardContent>

                  <CardFooter className="p-3.5 sm:p-4 pt-0 flex gap-2">
                    <Button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleAddToCart(p)
                        router.push('/checkout')
                      }}
                      className="flex-1 bg-[#5E121B] text-[#FAF6EE] hover:bg-[#450B12] border border-[#B88A3B]/35 font-semibold text-xs min-h-[40px]"
                      size="sm"
                    >
                      <Flame className="w-3.5 h-3.5 mr-1.5" /> Buy Now
                    </Button>
                    <Button
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleAddToCart(p)
                      }}
                      aria-label={`Add ${p.name} to cart`}
                      className="border-[#B88A3B]/40 text-[#5E121B] hover:bg-[#5E121B]/5 min-h-[40px] px-3"
                      size="sm"
                    >
                      {justAdded === p.id ? (
                        <Check className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <ShoppingCart className="w-4 h-4" />
                      )}
                    </Button>
                  </CardFooter>
                </Card>
              )
            })}
          </div>
        )}
      </section>

      {/* ===== Quick View Dialog ===== */}
      <Dialog open={!!quickView} onOpenChange={(open) => !open && setQuickView(null)}>
        <DialogContent className="max-w-2xl p-0 overflow-hidden bg-[#FAF6EE]">
          {quickView && (
            <div className="grid grid-cols-1 md:grid-cols-2">
              <div className="bg-white p-6 flex items-center justify-center border-b md:border-b-0 md:border-r border-[#B88A3B]/15">
                {quickView.image ? (
                  <img
                    src={quickView.image}
                    alt={quickView.name}
                    className="max-h-72 max-w-full w-auto h-auto object-contain"
                  />
                ) : (
                  <Package className="w-24 h-24 text-[#B88A3B]/35" />
                )}
              </div>
              <div className="p-6 flex flex-col justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A5C38]">
                    {quickView.parentCategory} · {quickView.subcategory}
                  </p>
                  <DialogTitle className="font-serif text-xl font-bold text-[#3D0D14] mt-1">
                    {quickView.name}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-[#7A5C38] mt-1">
                    {quickView.status}
                    {typeof quickView.stock === 'number' ? ` · ${quickView.stock} in stock` : ''}
                  </DialogDescription>

                  <div className="flex items-center gap-0.5 mt-3">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3.5 h-3.5 ${
                          i < Math.floor(quickView.rating)
                            ? 'fill-[#B88A3B] text-[#B88A3B]'
                            : 'text-[#B88A3B]/25'
                        }`}
                      />
                    ))}
                    {!!quickView.reviews && (
                      <span className="text-xs text-[#7A5C38] ml-1.5 tabular-nums">
                        ({quickView.reviews})
                      </span>
                    )}
                  </div>

                  {quickView.fragrance && (
                    <p className="text-sm text-[#5E121B]/80 flex items-center gap-1 mt-3">
                      <FlameKindling className="w-3.5 h-3.5 text-[#B88A3B]" /> {quickView.fragrance}
                    </p>
                  )}

                  <div className="mt-5">
                    <span className="text-2xl font-bold text-[#5E121B] tabular-nums">
                      ₹{quickView.price}
                    </span>
                  </div>
                </div>

                <div className="mt-6 flex flex-col sm:flex-row gap-2">
                  <Button
                    onClick={() => {
                      handleAddToCart(quickView)
                      setQuickView(null)
                      router.push('/checkout')
                    }}
                    className="flex-1 bg-[#5E121B] text-[#FAF6EE] hover:bg-[#450B12] border border-[#B88A3B]/40 font-semibold h-11"
                  >
                    <Flame className="w-4 h-4 mr-2" /> Buy Now
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      handleAddToCart(quickView)
                      setQuickView(null)
                    }}
                    className="border-[#B88A3B]/40 text-[#5E121B] hover:bg-[#5E121B]/5 h-11"
                  >
                    <ShoppingCart className="w-4 h-4 mr-1.5" /> Add
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => toggleWishlist(quickView)}
                    aria-label="Toggle wishlist"
                    className="border-[#B88A3B]/40 h-11 px-3"
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        wishlist.includes(quickView.id) ? 'fill-[#5E121B] text-[#5E121B]' : 'text-[#5E121B]'
                      }`}
                    />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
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
      <CollectionContent />
    </Suspense>
  )
}
