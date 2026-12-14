'use client'

import { useState, useEffect, useRef, useCallback, useMemo, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ShoppingBag,
  Heart,
  Star,
  ArrowRight,
  Check,
  Flame,
  FlameKindling,
  Package,
  ChevronsRight,
  Phone,
  Mail,
  Play,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import {
  BRAND_LOGO_URL,
  adminProductsSeed,
  buildCategoryTree,
  isProductBestSeller,
  isProductOnHomepage,
  isProductVisible,
  parseProductPrice,
  resolveParentCategory,
  resolveProductImage,
  resolveSubcategory,
  sortCatalogProducts,
  type AdminProduct,
} from '@/lib/catalog-data'
import Image from 'next/image'
import { BestsellerCarousel3D } from '@/components/BestsellerCarousel3D'
import { HeroFlorals } from '@/components/HeroFlorals'
import { Navbar } from '@/components/Navbar'
import { ClientStateProvider, useClientState } from '@/lib/client-state'

interface StoreProduct {
  id: number
  name: string
  category: string
  parentCategory: string
  subcategory: string
  price: number
  originalPrice: number
  image: string
  status: string
  stock: number
  rating: number
  reviews: number
  showOnHomepage: boolean
  isBestSeller: boolean
}

function mapCatalogProducts(raw: AdminProduct[]): StoreProduct[] {
  return sortCatalogProducts(raw)
    .filter(isProductVisible)
    .map((p, idx) => {
      const price = parseProductPrice(p.price)
      return {
        id: p.id,
        name: p.name,
        category: p.category || 'Bathis',
        parentCategory: resolveParentCategory(p),
        subcategory: resolveSubcategory(p),
        price,
        originalPrice: price,
        image: resolveProductImage(p, idx),
        status: p.status || 'Active',
        stock: p.stock ?? 0,
        rating: p.rating ?? 4.5,
        reviews: p.sales ?? 0,
        showOnHomepage: isProductOnHomepage(p, idx),
        isBestSeller: isProductBestSeller(p),
      }
    })
}

function ProductShowcaseCard({
  product,
  isWished,
  justAdded,
  eager,
  onQuickView,
  onToggleWishlist,
  onAddToCart,
}: {
  product: StoreProduct
  isWished: boolean
  justAdded: boolean
  eager?: boolean
  onQuickView: (p: StoreProduct) => void
  onToggleWishlist: (p: StoreProduct) => void
  onAddToCart: (p: StoreProduct) => void
}) {
  const isOutOfStock = product.status === 'Out of Stock' || product.stock === 0

  return (
    <article className="group bg-[#F9F4EB] border border-[#E6DAC4] rounded-xl p-3 sm:p-3.5 flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-14px_rgba(94,18,27,0.18)]">
      <div>
        <div className="relative aspect-square w-full rounded-lg bg-[#EFE6D7] overflow-hidden">
          <button
            type="button"
            onClick={() => onQuickView(product)}
            aria-label={`Quick view ${product.name}`}
            className="w-full h-full p-2 sm:p-3 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#B88A3B]"
          >
            <Image
              src={product.image}
              alt={product.name}
              width={400}
              height={400}
              priority={eager}
              className="product-image drop-shadow-[0_8px_14px_rgba(45,20,16,0.18)] transition-transform duration-300 group-hover:scale-[1.03]"
            />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onToggleWishlist(product)
            }}
            aria-label={`Save ${product.name} to wishlist`}
            className="absolute top-2 right-2 z-10 w-8 h-8 rounded-full bg-white/90 border border-[#E6DAC4] flex items-center justify-center text-[#5E121B] opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 hover:border-[#5E121B] transition-all"
          >
            <Heart className={`w-3.5 h-3.5 ${isWished ? 'fill-[#5E121B] text-[#5E121B]' : ''}`} />
          </button>

          {isOutOfStock && (
            <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-[#5E121B] text-[#FAF6EE] text-[10px] font-semibold uppercase tracking-wider">
              Sold Out
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onQuickView(product)}
          className="w-full text-center mt-3.5 px-1 cursor-pointer focus-visible:outline-none"
        >
          <h3 className="text-[13px] sm:text-[14px] font-medium text-[#2D1410] leading-snug line-clamp-2 min-h-[2.4rem] flex items-center justify-center">
            {product.name}
          </h3>
          <p className="text-sm sm:text-[15px] font-semibold text-[#5E121B] tabular-nums mt-1">
            ₹{product.price}
          </p>
        </button>
      </div>

      <div className="mt-3 flex justify-center">
        <button
          type="button"
          disabled={isOutOfStock}
          onClick={() => onAddToCart(product)}
          className="inline-flex items-center justify-center gap-1.5 px-6 h-8 sm:h-9 rounded-full bg-[#5E121B] hover:bg-[#450B12] disabled:opacity-50 text-[#FAF6EE] text-xs font-medium tracking-wide transition-colors cursor-pointer shadow-xs"
        >
          {justAdded ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#E5C16C]" />
              <span>Added</span>
            </>
          ) : (
            <>
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Add to Bag</span>
            </>
          )}
        </button>
      </div>
    </article>
  )
}

function HomeContent() {
  const { toast } = useToast()
  const router = useRouter()
  const {
    session,
    cart,
    wishlist,
    categoryTree,
    addToCart,
    handleToggleWishlist,
    handleAuthLogout,
  } = useClientState()

  const [rawCatalog, setRawCatalog] = useState<AdminProduct[]>(adminProductsSeed)
  const [quickViewProduct, setQuickViewProduct] = useState<StoreProduct | null>(null)
  const [storyExpanded, setStoryExpanded] = useState(false)
  const [newsletterEmail, setNewsletterEmail] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [justAdded, setJustAdded] = useState<number | null>(null)
  const [heroVideoBlocked, setHeroVideoBlocked] = useState(false)
  const heroVideoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    let active = true
    const refresh = () => {
      if (!active) return
      setRawCatalog(loadAdminCatalog())
    }
    queueMicrotask(refresh)
    void fetchCatalog().then((list) => {
      if (!active) return
      setRawCatalog(list)
    })
    window.addEventListener('storage', refresh)
    window.addEventListener('shri:catalog-change', refresh)
    return () => {
      active = false
      window.removeEventListener('storage', refresh)
      window.removeEventListener('shri:catalog-change', refresh)
    }
  }, [])

  useEffect(() => {
    const vid = heroVideoRef.current
    if (!vid) return
    vid.muted = true
    void vid.play().catch(() => setHeroVideoBlocked(true))
  }, [])

  const allVisibleProducts = useMemo(() => mapCatalogProducts(rawCatalog), [rawCatalog])

  const signatureProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (q) {
      return allVisibleProducts.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.parentCategory.toLowerCase().includes(q) ||
          p.subcategory.toLowerCase().includes(q),
      )
    }
    const featured = allVisibleProducts.filter((p) => p.showOnHomepage)
    return (featured.length >= 4 ? featured : allVisibleProducts).slice(0, 4)
  }, [allVisibleProducts, searchQuery])

  const bestSellerProducts = useMemo(() => {
    const sellers = allVisibleProducts.filter((p) => p.isBestSeller)
    return sellers.length >= 5 ? sellers : allVisibleProducts
  }, [allVisibleProducts])

  const ritualCategories = useMemo(
    () => [
      {
        title: 'Bathis',
        subtitle: 'Sacred Temple Agarbathi',
        href: '/collection?category=Bathis',
        image: '/images/product1.png',
      },
      {
        title: 'Cups',
        subtitle: 'Pure Sambrani & Resins',
        href: '/collection?category=Cups',
        image: '/images/product4.png',
      },
      {
        title: 'Combos',
        subtitle: 'Festival Gift Hampers',
        href: '/collection?category=Combos',
        image: '/images/hero-banner-sticks.jpg',
      },
      {
        title: 'Best Sellers',
        subtitle: 'Devotee Favorites',
        href: '/collection?category=Best+Sellers',
        image: '/images/about-bg.png',
      },
    ],
    [],
  )

  const handleBuyNow = useCallback(
    (product: StoreProduct) => {
      const ok = addToCart(product, true)
      if (ok) router.push('/checkout')
    },
    [addToCart, router],
  )

  const handleNewsletterSubmit = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = newsletterEmail.trim()
    if (!trimmed) return
    toast({
      title: 'Subscribed!',
      description: 'You will receive sacred fragrance updates and offers.',
    })
    setNewsletterEmail('')
  }

  return (
    <>
      <Navbar />

      <main className="flex-1">
        {/* ====== 3. LARGE EDITORIAL FULL-BLEED VIDEO HERO SECTION ====== */}
        <section
          id="home"
          className="relative overflow-hidden bg-[#1A0704] border-b border-[#D4A853]/30 lg:min-h-[540px] lg:h-[min(calc(100svh-76px),700px)] lg:flex lg:items-center"
        >
          {/* Full-Bleed Hero Promotional Video (edge-to-edge 16:9 on mobile/tablet, full-section fill on desktop) */}
          <div className="relative w-full aspect-video bg-[#1A0704] lg:absolute lg:inset-0 lg:aspect-auto lg:h-full">
            <video
              ref={heroVideoRef}
              src="/videos/hero-film.mp4"
              poster="/images/hero-video-poster.jpg"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              className="w-full h-full object-cover object-center"
              aria-label="Shri Fragrance sacred incense film"
            />

            {heroVideoBlocked && (
              <button
                type="button"
                onClick={() => {
                  const vid = heroVideoRef.current
                  if (!vid) return
                  vid.muted = true
                  void vid
                    .play()
                    .then(() => setHeroVideoBlocked(false))
                    .catch(() => {})
                }}
                aria-label="Play hero video"
                className="absolute inset-0 z-10 flex items-center justify-center bg-black/25 cursor-pointer"
              >
                <span className="flex items-center justify-center w-14 h-14 rounded-full bg-white/90 text-[#5E121B] shadow-lg">
                  <Play className="w-6 h-6 ml-0.5" fill="currentColor" />
                </span>
              </button>
            )}

            {/* Soft, feathered light behind the copy only — keeps the rest of the frame fully sharp */}
            <div className="hidden lg:block pointer-events-none absolute inset-y-0 left-0 w-[600px] xl:w-[820px] bg-[radial-gradient(ellipse_76%_50%_at_20%_50%,rgba(247,240,229,0.96)_0%,rgba(247,240,229,0.88)_40%,rgba(247,240,229,0.45)_70%,rgba(247,240,229,0)_100%)]" />
          </div>

          {/* Editorial Headline & CTA (clean band below full-width video on mobile, left-overlaid on desktop) */}
          <div className="relative z-10 w-full bg-gradient-to-b from-[#EFE5D4] to-[#FAF6EE] lg:bg-none lg:pointer-events-none">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-12">
              <div className="relative max-w-sm lg:max-w-[390px] mx-auto lg:mx-0 text-center lg:text-left lg:pointer-events-auto">
                <HeroFlorals />
                <div className="relative z-10">
                  <h1
                    className="text-3xl sm:text-5xl lg:text-[52px] font-semibold text-[#702D3C] leading-[1.1] tracking-[-0.02em]"
                    style={{ fontFamily: 'var(--font-cormorant), Georgia, serif' }}
                  >
                    A Fragrance
                    <br />
                    for Every
                    <br />
                    Sacred Moment
                  </h1>

                  <p className="mt-2.5 sm:mt-4 text-sm sm:text-base text-[#756B60] leading-relaxed">
                    Elevate your prayers, fill your home with positivity.
                  </p>

                  <div className="mt-4 sm:mt-6 flex justify-center lg:justify-start">
                    <Link
                      href="#products"
                      className="inline-flex items-center gap-2.5 px-7 py-3 sm:py-3.5 rounded-full bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] text-xs sm:text-sm font-medium tracking-wide shadow-lg shadow-[#5E121B]/25 transition-all hover:-translate-y-0.5"
                    >
                      <span>Explore Collections</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ====== DISCOVER BY RITUAL CATEGORY SECTION (BURGUNDY) ====== */}
        <section className="py-10 sm:py-12 bg-gradient-to-b from-[#4E0D15] via-[#5E121B] to-[#3B0A10] text-[#FAF6EE] border-b border-[#D4A853]/30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-center gap-4 mb-6 sm:mb-8">
              <span className="hidden sm:block h-px w-20 bg-[#D4A853]/55" />
              <h2
                className="text-2xl sm:text-3xl font-bold text-[#FAF6EE] text-center"
                style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
              >
                Discover by Ritual
              </h2>
              <span className="hidden sm:block h-px w-20 bg-[#D4A853]/55" />
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
              {ritualCategories.map((cat) => (
                <Link
                  key={cat.title}
                  href={cat.href}
                  className="group relative aspect-[4/3] rounded-xl overflow-hidden bg-[#2D1410] border border-[#D4A853]/35 shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:border-[#D4A853]/70"
                >
                  <img
                    src={cat.image}
                    alt={cat.title}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1A0508]/92 via-[#1A0508]/45 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4 flex items-end justify-between text-[#FAF6EE]">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.14em] text-[#E5C16C] opacity-90">
                        {cat.subtitle}
                      </p>
                      <h3
                        className="text-base sm:text-lg font-semibold leading-tight mt-0.5"
                        style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
                      >
                        {cat.title}
                      </h3>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#FAF6EE]/90 transition-transform duration-200 group-hover:translate-x-1 shrink-0" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* ====== 6. THE SIGNATURE COLLECTION PRODUCT SHOWCASE (WARM IVORY) ====== */}
        <section id="products" className="py-10 sm:py-14 bg-[#F7F0E5]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-center gap-4 mb-8 sm:mb-10">
              <span className="hidden sm:block h-px flex-1 max-w-[160px] bg-[#D9C7A8]" />
              <h2
                className="text-2xl sm:text-3xl font-bold text-[#5E121B] text-center whitespace-nowrap"
                style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
              >
                {searchQuery.trim() ? 'Search Results' : 'The Signature Collection'}
              </h2>
              <span className="hidden sm:block h-px flex-1 max-w-[160px] bg-[#D9C7A8]" />
            </div>

            {searchQuery.trim() && (
              <div className="mb-6 flex items-center justify-between text-xs sm:text-sm text-[#7A5C38] bg-[#F5EFE4] px-4 py-2.5 rounded-lg border border-[#E6DAC4]">
                <span>
                  Showing {signatureProducts.length} results for{' '}
                  <strong className="text-[#5E121B]">&ldquo;{searchQuery}&rdquo;</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-[#5E121B] font-semibold underline underline-offset-2 cursor-pointer"
                >
                  Clear search
                </button>
              </div>
            )}

            {signatureProducts.length > 0 ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
                {signatureProducts.map((product) => (
                  <ProductShowcaseCard
                    key={product.id}
                    product={product}
                    eager
                    isWished={wishlist.includes(product.id)}
                    justAdded={justAdded === product.id}
                    onQuickView={setQuickViewProduct}
                    onToggleWishlist={handleToggleWishlist}
                    onAddToCart={(p) => addToCart(p)}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-14 rounded-xl border border-dashed border-[#D9C7A8] bg-[#FDFBF7]">
                <Package className="w-9 h-9 text-[#B88A3B]/60 mx-auto mb-2.5" />
                <p className="text-sm font-medium text-[#5E121B]">
                  No products match your search.
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="mt-2 text-xs font-semibold text-[#9E6822] underline underline-offset-2 cursor-pointer"
                >
                  Reset search
                </button>
              </div>
            )}
          </div>
        </section>

        {/* ====== 7. PREMIUM BRAND STORY BANNER (MUTED BEIGE) ====== */}
        <section
          id="heritage"
          className="relative overflow-hidden bg-[#E9D7C8]"
        >
          {/* Blended Background Image on Right */}
          <div className="hidden md:block absolute right-0 top-0 bottom-0 w-1/2 pointer-events-none">
            <img
              src="/images/product6.png"
              alt="Shri Fragrance Sacred Incense Ritual"
              loading="lazy"
              className="w-full h-full object-cover object-center opacity-50"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#E9D7C8] via-[#E9D7C8]/60 to-transparent" />
            <div className="absolute -right-12 top-1/2 -translate-y-1/2 w-64 h-64 rounded-full border border-[#D4A853]/15 pointer-events-none" />
            <div className="absolute -right-4 top-1/2 -translate-y-1/2 w-48 h-48 rounded-full border border-[#D4A853]/20 pointer-events-none" />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
            <div className="flex flex-col md:flex-row items-center md:items-center gap-6 md:gap-10 max-w-2xl">
              <div className="shrink-0">
                <Image
                  src={BRAND_LOGO_URL}
                  alt="Shri Fragrance official logo"
                  width={96}
                  height={96}
                  className="h-14 w-auto sm:h-16 object-contain"
                />
              </div>

              <div className="text-center md:text-left">
                <h2
                  className="text-2xl sm:text-3xl font-bold text-[#2D1410]"
                  style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
                >
                  Our Brand Story
                </h2>
                <p className="mt-2.5 text-sm sm:text-base text-[#2D1410]/85 leading-relaxed max-w-lg">
                  A journey of devotion, fragrance and tradition since 1948, bringing temple
                  serenity and positivity to your home.
                </p>

                {storyExpanded && (
                  <p className="mt-3 text-xs sm:text-sm text-[#2D1410]/75 leading-relaxed max-w-lg border-t border-[#D4A853]/25 pt-3">
                    Handcrafted in small batches with Mysore sandalwood, Madurai jasmine, and
                    natural sacred resins trusted by 500+ South Indian temples across three
                    generations.
                  </p>
                )}

                <div className="mt-5">
                  <button
                    type="button"
                    onClick={() => setStoryExpanded((v) => !v)}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full border border-[#5E121B]/70 text-xs sm:text-sm font-medium text-[#5E121B] hover:bg-[#5E121B]/10 transition-colors cursor-pointer"
                  >
                    <span>{storyExpanded ? 'Show Less' : 'Know More'}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#5E121B]" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ====== 8. BEST SELLERS 3D CAROUSEL SECTION ====== */}
        <BestsellerCarousel3D
          products={bestSellerProducts}
          wishlist={wishlist}
          justAdded={justAdded}
          onQuickView={setQuickViewProduct}
          onToggleWishlist={handleToggleWishlist}
          onAddToCart={(p) => addToCart(p)}
        />
      </main>

      {/* ====== 9. COMPACT IVORY FOOTER ====== */}
      <footer id="contact" className="bg-[#FFFFF0] text-[#641E32] border-t border-[#641E32]/15">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10">
            {/* Section 1 — Brand & Contact */}
            <div className="lg:col-span-4 lg:pr-8 lg:border-r border-b lg:border-b-0 border-[#641E32]/15 pb-6 lg:pb-0">
              <div className="flex items-center gap-3">
                <Image
                  src={BRAND_LOGO_URL}
                  alt="Shri Fragrance official logo"
                  width={56}
                  height={56}
                  className="h-12 sm:h-14 w-auto object-contain shrink-0"
                />
                <div className="min-w-0">
                  <h2
                    className="text-lg sm:text-xl font-bold tracking-[0.06em] text-[#641E32]"
                    style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
                  >
                    SHRI FRAGRANCE
                  </h2>
                  <p className="text-sm text-[#641E32]/80 mt-0.5">
                    Fragrance for a Better Tomorrow
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2 text-sm">
                <a
                  href="tel:+919876543210"
                  className="flex items-center gap-2 hover:text-[#8A2E46] transition-colors"
                >
                  <Phone className="w-4 h-4 shrink-0" />
                  <span>+91 98765 43210</span>
                </a>
                <a
                  href="mailto:info@shrifragrance.com"
                  className="flex items-center gap-2 hover:text-[#8A2E46] transition-colors"
                >
                  <Mail className="w-4 h-4 shrink-0" />
                  <span className="break-all">info@shrifragrance.com</span>
                </a>
              </div>
            </div>

            {/* Section 2 — Navigation & Connectivity */}
            <div className="lg:col-span-8">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-5 sm:gap-x-6 gap-y-6">
                {/* Quick Links */}
                <div>
                  <h3 className="text-[13px] font-bold uppercase tracking-[0.14em] mb-3">
                    Quick Links
                  </h3>
                  <ul className="space-y-2 text-sm">
                    {[
                      { label: 'Home', href: '#home' },
                      { label: 'Shop', href: '/collection' },
                      { label: 'Our Story', href: '#heritage' },
                      { label: 'Contact', href: '#contact' },
                    ].map((link) => (
                      <li key={link.label}>
                        <Link
                          href={link.href}
                          className="hover:text-[#8A2E46] hover:underline underline-offset-4 decoration-[#641E32]/40 transition-colors"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Categories (Existing Catalog Categories Only) */}
                <div>
                  <h3 className="text-[13px] font-bold uppercase tracking-[0.14em] mb-3">
                    Categories
                  </h3>
                  <ul className="space-y-2 text-sm">
                    {[
                      { label: 'Bathis', href: '/collection?category=Bathis' },
                      { label: 'Cups', href: '/collection?category=Cups' },
                      { label: 'Combos', href: '/collection?category=Combos' },
                      { label: 'Best Sellers', href: '/collection?category=Best+Sellers' },
                    ].map((cat) => (
                      <li key={cat.label}>
                        <Link
                          href={cat.href}
                          className="hover:text-[#8A2E46] hover:underline underline-offset-4 decoration-[#641E32]/40 transition-colors"
                        >
                          {cat.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Customer Care (Existing Routes Only) */}
                <div className="col-span-2 sm:col-span-1">
                  <h3 className="text-[13px] font-bold uppercase tracking-[0.14em] mb-3">
                    Customer Care
                  </h3>
                  <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:block sm:space-y-2">
                    {[
                      { label: 'My Account', href: '/dashboard' },
                      { label: 'Shopping Cart', href: '/cart' },
                      { label: 'Checkout', href: '/checkout' },
                      { label: 'Sign In', href: '/login' },
                    ].map((care) => (
                      <li key={care.label}>
                        <Link
                          href={care.href}
                          className="hover:text-[#8A2E46] hover:underline underline-offset-4 decoration-[#641E32]/40 transition-colors"
                        >
                          {care.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Newsletter */}
                <div className="col-span-2 sm:col-span-1">
                  <h3 className="text-[13px] font-bold uppercase tracking-[0.14em] mb-3">
                    Newsletter
                  </h3>
                  <p className="text-sm text-[#641E32]/80 mb-2.5">
                    Subscribe for spiritual updates
                  </p>
                  <form onSubmit={handleNewsletterSubmit} className="flex items-stretch gap-1.5">
                    <input
                      type="email"
                      required
                      value={newsletterEmail}
                      onChange={(e) => setNewsletterEmail(e.target.value)}
                      placeholder="Enter your email"
                      aria-label="Enter your email"
                      className="flex-1 min-w-0 h-9 sm:h-10 rounded-md border border-[#641E32]/25 bg-white px-3 text-sm text-[#641E32] placeholder:text-[#641E32]/45 focus:outline-none focus:border-[#641E32]"
                    />
                    <button
                      type="submit"
                      aria-label="Subscribe to newsletter"
                      className="h-9 sm:h-10 w-9 sm:w-10 rounded-md bg-[#641E32] hover:bg-[#4E1626] text-[#FFFFF0] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                    >
                      <ChevronsRight className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-[#641E32]/15 py-3 px-4 text-center">
          <p className="text-xs sm:text-sm text-[#641E32]">
            © {new Date().getFullYear()} Shri Fragrance. All rights reserved.
          </p>
        </div>
      </footer>

      {/* ====== QUICK VIEW DIALOG ====== */}
      <Dialog open={!!quickViewProduct} onOpenChange={(open) => !open && setQuickViewProduct(null)}>
        <DialogContent className="max-w-lg bg-[#FAF6EE] border-[#B88A3B]/30">
          {quickViewProduct && (
            <>
              <DialogTitle className="sr-only">{quickViewProduct.name}</DialogTitle>
              <DialogDescription className="sr-only">
                {quickViewProduct.parentCategory} · ₹{quickViewProduct.price}
              </DialogDescription>
              <div className="flex flex-col sm:flex-row gap-5 p-1">
                <div className="flex-1 bg-white rounded-xl p-4 border border-[#B88A3B]/15 flex items-center justify-center aspect-square max-h-72">
                  <img
                    src={quickViewProduct.image}
                    alt={quickViewProduct.name}
                    className="product-image"
                  />
                </div>
                <div className="flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A5C38]">
                      {quickViewProduct.parentCategory} · {quickViewProduct.subcategory}
                    </p>
                    <h3
                      className="text-xl font-bold text-[#3D0D14]"
                      style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
                    >
                      {quickViewProduct.name}
                    </h3>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < Math.floor(quickViewProduct.rating)
                              ? 'fill-[#B88A3B] text-[#B88A3B]'
                              : 'text-[#B88A3B]/25'
                          }`}
                        />
                      ))}
                      <span className="text-[11px] text-[#7A5C38] ml-1.5 tabular-nums">
                        ({quickViewProduct.reviews})
                      </span>
                    </div>
                    <p className="text-xs text-[#7A5C38] flex items-center gap-1 pt-1">
                      <FlameKindling className="w-3.5 h-3.5 text-[#B88A3B]" />
                      {quickViewProduct.status}
                    </p>
                    <p className="text-2xl font-bold text-[#5E121B] tabular-nums pt-2">
                      ₹{quickViewProduct.price}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      onClick={() => {
                        setQuickViewProduct(null)
                        handleBuyNow(quickViewProduct)
                      }}
                      className="flex-1 bg-[#5E121B] text-[#FAF6EE] hover:bg-[#450B12] border border-[#B88A3B]/40 font-semibold h-11"
                    >
                      <Flame className="w-4 h-4 mr-1.5" /> Buy Now
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        addToCart(quickViewProduct)
                        setQuickViewProduct(null)
                      }}
                      className="flex-1 border-[#B88A3B]/40 text-[#5E121B] hover:bg-[#5E121B]/5 font-semibold h-11"
                    >
                      <ShoppingBag className="w-4 h-4 mr-1.5" /> Add to Bag
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

export default function Home() {
  return (
    <ClientStateProvider>
      <HomeContent />
    </ClientStateProvider>
  )
}

function loadAdminCatalog() {
  if (typeof window === 'undefined') return adminProductsSeed
  try {
    const raw = localStorage.getItem('shri:admin:catalog')
    if (!raw) return adminProductsSeed
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : adminProductsSeed
  } catch {
    return adminProductsSeed
  }
}

function fetchCatalog() {
  return fetch('/api/products')
    .then((r) => r.json())
    .then((data) => (data.ok && Array.isArray(data.products) ? data.products : adminProductsSeed))
    .catch(() => adminProductsSeed)
}