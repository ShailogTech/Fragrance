'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import Link from 'next/link'
import {
  ShoppingBag,
  Heart,
  ArrowRight,
  Check,
  Package,
  Leaf,
} from 'lucide-react'
import { loadAdminCatalog, fetchCatalog } from '@/lib/catalog'
import {
  BRAND_LOGO_URL,
  adminProductsSeed,
  isProductBestSeller,
  isProductOnHomepage,
  isProductVisible,
  parseProductPrice,
  resolveParentCategory,
  resolveProductImage,
  resolveProductOriginalPrice,
  resolveSubcategory,
  searchCatalogProducts,
  sortCatalogProducts,
  type AdminProduct,
} from '@/lib/catalog-data'
import Image from 'next/image'
import { BestsellerCarousel3D } from '@/components/BestsellerCarousel3D'
import { ProductImage } from '@/components/ProductImage'
import { PromoHero, type PromoHeroSlide } from '@/components/PromoHero'
import { Navbar } from '@/components/Navbar'
import { Footer } from '@/components/Footer'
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
        category: p.category || 'Agarbathis',
        parentCategory: resolveParentCategory(p),
        subcategory: resolveSubcategory(p),
        price,
        originalPrice: resolveProductOriginalPrice(p, price),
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

const HOME_HERO_SLIDES: PromoHeroSlide[] = [
  {
    badge: 'Sacred Agarbathis · Since 1948',
    headline: 'Divine fragrance for every moment',
    subtext: 'Handcrafted from temple-blessed flowers · Charcoal-free',
    highlights: ['CHAMPA', 'JASMINE', 'LAVENDER', 'ROSE'],
    ctaLabel: 'Shop Sacred Agarbathis',
    ctaHref: '/collection?category=Agarbathis',
    images: [
      { src: '/images/products/champa-02-photoshoot.jpg', alt: 'Champa Divine Fragrance agarbathi pack' },
      { src: '/images/products/jasmine-02-photoshoot.jpg', alt: 'Jasmine Divine Fragrance agarbathi pack' },
      { src: '/images/products/lavender-02-photoshoot.jpg', alt: 'Lavender Divine Fragrance agarbathi pack' },
      { src: '/images/products/rose-02-photoshoot.jpg', alt: 'Rose Divine Fragrance agarbathi pack' },
    ],
  },
  {
    badge: 'Temple Combos',
    headline: 'Buy any 4 packs at just ₹300',
    subtext: 'Offer auto applied at checkout · Sacred gifting packs',
    highlights: ['Agarbathis', 'Sambrani Cups', 'Pooja Combos'],
    ctaLabel: 'Shop Combos',
    ctaHref: '/collection?category=Combos',
    images: [
      { src: '/assets/aistudio/image_03d49030.png', alt: 'BLR Combo pack' },
      { src: '/assets/aistudio/image_5195317e.png', alt: 'SMB Combo pack' },
      { src: '/assets/aistudio/image_7223406a.png', alt: 'Pooja Sugandham 4-in-1 Combo pack' },
      { src: '/images/products/divine-fragrance-collections-02-photoshoot.jpg', alt: 'Divine Fragrance Collections gift box' },
    ],
  },
  {
    badge: 'Sambrani Cups',
    headline: 'Pure temple sambrani ritual',
    subtext: 'Natural resins · Charcoal-free sacred aroma',
    highlights: ['Chandan', 'Turmeric', 'Sambrani'],
    ctaLabel: 'Explore Sambrani Cups',
    ctaHref: '/collection?category=Sambrani+Cups',
    images: [
      { src: '/images/products/chandan-02-photoshoot.jpg', alt: 'Chandanmala sambrani cup' },
      { src: '/images/products/turmeric-cup.jpg', alt: 'Turmeric sambrani cup' },
      { src: '/images/products/chandanmala-cup.jpg', alt: 'Chandanmala cup' },
      { src: '/images/products/sambarani-02-photoshoot.jpg', alt: 'Sambarani Divine Fragrance pack' },
    ],
  },
  {
    badge: 'Temple Collection',
    headline: 'Mukthi · Bhakthi · Sakthi',
    subtext: 'Sacred temple fragrances crafted since 1948',
    highlights: ['Mukthi', 'Bhakthi', 'Sakthi'],
    ctaLabel: 'View Best Sellers',
    ctaHref: '/collection?category=Best+Sellers',
    images: [
      { src: '/images/products/mukthi-02-photoshoot.jpg', alt: 'Mukthi agarbathi pack' },
      { src: '/images/products/sakthi-02-photoshoot.jpg', alt: 'Sakthi agarbathi pack' },
      { src: '/images/products/bhakthi.jpg', alt: 'Bhakthi agarbathi pack' },
      { src: '/images/products/chandana-raaja-02-photoshoot.jpg', alt: 'Chadhana Raajaa agarbathi pack' },
    ],
  },
]

function ProductShowcaseCard({
  product,
  isWished,
  justAdded,
  eager,
  onToggleWishlist,
  onAddToCart,
}: {
  product: StoreProduct
  isWished: boolean
  justAdded: boolean
  eager?: boolean
  onToggleWishlist: (p: StoreProduct) => void
  onAddToCart: (p: StoreProduct) => void
}) {
  const isOutOfStock = product.status === 'Out of Stock' || product.stock === 0

  return (
    <article className="group bg-[#F9F4EB] border border-[#E6DAC4] rounded-xl overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-14px_rgba(94,18,27,0.18)]">
      <div>
        <div className="relative aspect-square w-full bg-[#F5EFE4] border-b border-[#E6DAC4] overflow-hidden">
          <Link
            href={`/products/${product.id}`}
            aria-label={`View ${product.name}`}
            className="relative block w-full h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#B88A3B]"
          >
            <ProductImage
              src={product.image}
              alt={product.name}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              priority={eager}
            />
          </Link>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onToggleWishlist(product)
            }}
            title={isWished ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
            aria-label={isWished ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
            className="absolute top-2.5 right-2.5 z-10 h-7 px-2.5 rounded-full bg-white/95 border border-[#E6DAC4] flex items-center justify-center gap-1 text-[11px] font-semibold text-[#5E121B] hover:border-[#5E121B] transition-all cursor-pointer shadow-xs"
          >
            <Heart className={`w-3.5 h-3.5 shrink-0 ${isWished ? 'fill-[#5E121B] text-[#5E121B]' : ''}`} />
            <span>{isWished ? 'Saved' : 'Wishlist'}</span>
          </button>

          {isOutOfStock && (
            <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-[#5E121B] text-[#FAF6EE] text-[10px] font-semibold uppercase tracking-wider">
              Sold Out
            </span>
          )}

          {/* Carbon-Free Badge */}
          <span className="absolute bottom-2 left-2 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50/95 text-emerald-800 border border-emerald-200/80 text-[10px] font-semibold shadow-xs pointer-events-none">
            <Leaf className="w-3 h-3 shrink-0" />
            Carbon-Free
          </span>
        </div>

        <Link
          href={`/products/${product.id}`}
          className="block w-full text-center pt-3 px-3 focus-visible:outline-none"
        >
          <h3 className="text-[13px] sm:text-[14px] font-medium text-[#2D1410] leading-snug line-clamp-2 min-h-[2.4rem] flex items-center justify-center hover:text-[#5E121B]">
            {product.name}
          </h3>
          <div className="flex items-baseline justify-center gap-2 mt-1">
            <p className="text-sm sm:text-[15px] font-semibold text-[#5E121B] tabular-nums">
              ₹{product.price}
            </p>
            {product.originalPrice > product.price && (
              <span className="text-xs text-[#7A5C38] line-through tabular-nums">
                ₹{product.originalPrice}
              </span>
            )}
          </div>
        </Link>
      </div>

      <div className="p-3 pt-2.5 flex justify-center">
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
  const {
    wishlist,
    addToCart,
    handleToggleWishlist,
    searchQuery,
    setSearchQuery,
  } = useClientState()

  const [rawCatalog, setRawCatalog] = useState<AdminProduct[]>(adminProductsSeed)
  const [justAdded, setJustAdded] = useState<number | null>(null)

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

  const allVisibleProducts = useMemo(() => mapCatalogProducts(rawCatalog), [rawCatalog])

  const handleAddProduct = useCallback(
    (product: StoreProduct) => {
      const ok = addToCart(product)
      if (ok) {
        setJustAdded(product.id)
        setTimeout(() => setJustAdded((curr) => (curr === product.id ? null : curr)), 1400)
      }
    },
    [addToCart],
  )

  const signatureProducts = useMemo(() => {
    const q = searchQuery.trim()
    if (q) {
      // Shared catalog search keeps English, Tamil and keyword queries aligned
      // with the navbar and collection page.
      const matchIds = new Set(
        searchCatalogProducts(rawCatalog, q, 500).map((r) => r.id),
      )
      return allVisibleProducts.filter((p) => matchIds.has(p.id))
    }
    const featured = allVisibleProducts.filter((p) => p.showOnHomepage)
    return (featured.length >= 4 ? featured : allVisibleProducts).slice(0, 4)
  }, [allVisibleProducts, rawCatalog, searchQuery])

  const bestSellerProducts = useMemo(() => {
    const sellers = allVisibleProducts.filter((p) => p.isBestSeller)
    return sellers.length >= 5 ? sellers : allVisibleProducts
  }, [allVisibleProducts])

  const ritualCategories = useMemo(
    () => [
      {
        title: 'Agarbathis',
        subtitle: 'Temple Agarbathis',
        href: '/collection?category=Agarbathis',
        image: '/images/products/champa-02-photoshoot.jpg',
        alt: 'Champa Divine Fragrance agarbathi pack',
      },
      {
        title: 'Sambrani Cups',
        subtitle: 'Sambrani & Resins',
        href: '/collection?category=Sambrani+Cups',
        image: '/images/products/chandanmala-cup.jpg',
        alt: 'Chandanmala sambrani cup pack',
      },
      {
        title: 'Combos',
        subtitle: 'Gift Hampers',
        href: '/collection?category=Combos',
        image: '/images/products/divine-fragrance-collections-02-photoshoot.jpg',
        alt: 'Divine Fragrance Collections gift box',
      },
      {
        title: 'Best Sellers',
        subtitle: 'Devotee Favorites',
        href: '/collection?category=Best+Sellers',
        image: '/images/products/jasmine-02-photoshoot.jpg',
        alt: 'Jasmine Divine Fragrance agarbathi pack',
      },
    ],
    [],
  )

  return (
    <>
      <Navbar />

      <main className="flex-1">
        {/* ====== NIRMALAYA-INSPIRED PROMOTIONAL HERO ====== */}
        <PromoHero id="home" slides={HOME_HERO_SLIDES} ariaLabel="Featured collection hero" />

        {/* ====== DISCOVER BY RITUAL CATEGORY SECTION (BURGUNDY) ====== */}
        <section className="py-10 sm:py-12 bg-gradient-to-b from-[#4E0D15] via-[#5E121B] to-[#3B0A10] text-[#FAF6EE] border-b border-[#D4A853]/30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-center gap-4 mb-6 sm:mb-8">
              <span className="hidden sm:block h-px w-20 bg-[#D4A853]/55" />
              <h2 className="text-2xl sm:text-3xl font-bold text-[#FAF6EE] text-center">
                Discover by Ritual
              </h2>
              <span className="hidden sm:block h-px w-20 bg-[#D4A853]/55" />
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
              {ritualCategories.map((cat, idx) => (
                <Link
                  key={cat.title}
                  href={cat.href}
                  className="group relative aspect-square rounded-xl overflow-hidden bg-[#FAF6EE] border border-[#D4A853]/35 shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:border-[#D4A853]/70"
                >
                  <ProductImage
                    src={cat.image}
                    alt={cat.alt}
                    sizes="(max-width: 1023px) 50vw, 360px"
                    priority={idx < 2}
                    className="transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-t from-[#1A0508]/92 via-[#1A0508]/30 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 z-[3] p-3.5 sm:p-4 flex items-end justify-between gap-2 text-[#FAF6EE]">
                    <div className="min-w-0">
                      <p className="text-[9.5px] sm:text-[10px] uppercase tracking-[0.1em] text-[#E5C16C] opacity-95">
                        {cat.subtitle}
                      </p>
                      <h3 className="text-base sm:text-lg font-semibold leading-tight mt-0.5">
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
              <h2 className="text-2xl sm:text-3xl font-bold text-[#5E121B] text-center whitespace-nowrap">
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
                    onToggleWishlist={(p) =>
                      handleToggleWishlist({
                        id: p.id,
                        name: p.name,
                        category: p.parentCategory,
                        price: p.price,
                        originalPrice: p.originalPrice,
                        image: p.image,
                        inStock: p.status !== 'Out of Stock' && p.stock > 0,
                      })
                    }
                    onAddToCart={handleAddProduct}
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
          <div className="hidden md:block absolute right-0 top-0 bottom-0 w-1/2 pointer-events-none overflow-hidden">
            <Image
              src="/images/product6.png"
              alt="Shri Fragrance Sacred Incense Ritual"
              fill
              sizes="(min-width: 768px) 50vw, 0px"
              loading="lazy"
              className="object-cover object-center opacity-50"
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
                <h2 className="text-2xl sm:text-3xl font-bold text-[#2D1410]">
                  Our Brand Story
                </h2>
                <p className="mt-3 text-sm sm:text-base text-[#2D1410]/85 leading-relaxed max-w-xl">
                  At SHRI, we believe that fragrance is more than just a pleasant aroma; it is an
                  expression of devotion, tradition and the beautiful connection between people and
                  nature. Inspired by the rich spiritual heritage of South India, SHRI was envisioned
                  to bring the essence of traditional worship into everyday life.
                </p>

                <div className="mt-6">
                  <Link
                    href="/our-story"
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full border border-[#5E121B]/75 bg-[#5E121B] text-[#FAF6EE] hover:bg-[#450B12] text-xs sm:text-sm font-medium transition-colors"
                  >
                    <span>Discover Our Story →</span>
                  </Link>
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
          onToggleWishlist={(p) =>
            handleToggleWishlist({
              id: p.id,
              name: p.name,
              category: p.parentCategory,
              price: p.price,
              originalPrice: p.originalPrice,
              image: p.image,
              inStock: p.status !== 'Out of Stock' && p.stock > 0,
            })
          }
          onAddToCart={handleAddProduct}
        />
      </main>

      <Footer />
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
