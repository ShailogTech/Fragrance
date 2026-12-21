'use client'

import { useState, useMemo, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { ProductImage } from '@/components/ProductImage'
import { useRouter } from 'next/navigation'
import {
  ChevronRight,
  ChevronLeft,
  Heart,
  ShoppingBag,
  Minus,
  Plus,
  Check,
  Star,
  ShieldCheck,
  Truck,
  Sparkles,
  Tag,
  Package,
  ArrowLeft,
  Leaf,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Navbar } from '@/components/Navbar'
import { Footer } from '@/components/Footer'
import { useClientState } from '@/lib/client-state'
import { trackAnalyticsEvent } from '@/lib/analytics-client'
import { loadAdminCatalog, fetchCatalog } from '@/lib/catalog'
import {
  adminProductsSeed,
  isProductVisible,
  resolveProductDetails,
  sortCatalogProducts,
  type AdminProduct,
} from '@/lib/catalog-data'

export function ProductDetailsView({ productId }: { productId: number }) {
  const router = useRouter()
  const {
    session,
    wishlist,
    addToCart,
    handleToggleWishlist,
  } = useClientState()

  const [rawCatalog, setRawCatalog] = useState<AdminProduct[]>(adminProductsSeed)
  const [catalogLoaded, setCatalogLoaded] = useState(false)
  const [selectedImageIdx, setSelectedImageIdx] = useState(0)
  const [quantity, setQuantity] = useState(1)
  const [justAdded, setJustAdded] = useState(false)
  const [zoomed, setZoomed] = useState(false)
  const [recentlyViewed, setRecentlyViewed] = useState<AdminProduct[]>([])
  const [ratingSummary, setRatingSummary] = useState<{
    rating: number
    ratingCount: number
    userRating: number | null
  } | null>(null)
  const [hoverStar, setHoverStar] = useState<number>(0)
  const [ratingBusy, setRatingBusy] = useState(false)
  const [ratingFeedback, setRatingFeedback] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const refresh = () => {
      if (!active) return
      setRawCatalog(loadAdminCatalog())
      setCatalogLoaded(true)
    }
    queueMicrotask(refresh)
    void fetchCatalog().then((list) => {
      if (!active) return
      setRawCatalog(list)
      setCatalogLoaded(true)
    })
    window.addEventListener('storage', refresh)
    window.addEventListener('shri:catalog-change', refresh)
    return () => {
      active = false
      window.removeEventListener('storage', refresh)
      window.removeEventListener('shri:catalog-change', refresh)
    }
  }, [])

  const productIndex = useMemo(
    () => rawCatalog.findIndex((p) => p.id === productId),
    [rawCatalog, productId],
  )

  const product = useMemo(() => {
    const match = productIndex >= 0 ? rawCatalog[productIndex] : undefined
    if (!match || !isProductVisible(match)) return null
    return resolveProductDetails(match, productIndex)
  }, [rawCatalog, productIndex])

  const relatedProducts = useMemo(() => {
    if (!product) return []
    const visible = sortCatalogProducts(rawCatalog).filter(
      (p) => isProductVisible(p) && p.id !== product.id,
    )
    const sameCategory = visible.filter(
      (p, idx) => resolveProductDetails(p, idx).parentCategory === product.parentCategory,
    )
    const pool = sameCategory.length >= 4 ? sameCategory : visible
    return pool.slice(0, 4).map((p, idx) => resolveProductDetails(p, idx))
  }, [rawCatalog, product])

  useEffect(() => {
    if (!product) return
    try {
      const stored = JSON.parse(localStorage.getItem('shri:recently-viewed') || '[]') as number[]
      const next = [product.id, ...stored.filter((id) => id !== product.id)].slice(0, 8)
      localStorage.setItem('shri:recently-viewed', JSON.stringify(next))
      const viewed = next
        .map((id) => rawCatalog.find((item) => item.id === id))
        .filter((item): item is AdminProduct => Boolean(item) && item!.id !== product.id && isProductVisible(item!))
      queueMicrotask(() => setRecentlyViewed(viewed))
    } catch {
      queueMicrotask(() => setRecentlyViewed([]))
    }
    trackAnalyticsEvent({
      type: 'product_view',
      productId: product.id,
      productName: product.name,
      value: product.price,
    })
  }, [product, rawCatalog])

  useEffect(() => {
    let active = true
    fetch(`/api/products/${productId}/rating`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ok?: boolean; rating?: number; ratingCount?: number; userRating?: number | null } | null) => {
        if (!active || !data?.ok || typeof data.rating !== 'number') return
        setRatingSummary({
          rating: data.rating,
          ratingCount: data.ratingCount ?? 0,
          userRating: data.userRating ?? null,
        })
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [productId, session?.email])

  const isWished = product ? wishlist.includes(product.id) : false
  const images = product?.images ?? []
  const safeImageIdx = images.length > 0 ? selectedImageIdx % images.length : 0
  const activeImage = images[safeImageIdx] || product?.image || ''
  const maxQty = product ? Math.max(1, Math.min(99, product.stock || 99)) : 1

  const displayedRating = ratingSummary ? ratingSummary.rating : (product?.rating ?? 0)
  const displayedRatingCount = ratingSummary?.ratingCount ?? 0
  const currentUserRating = ratingSummary?.userRating ?? null

  const handleRateProduct = useCallback(
    async (star: number) => {
      if (!product || ratingBusy) return
      setRatingBusy(true)
      setRatingFeedback(null)
      try {
        const res = await fetch(`/api/products/${product.id}/rating`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rating: star }),
        })
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean
          rating?: number
          ratingCount?: number
          userRating?: number | null
          error?: string
        } | null
        if (!res.ok || !data?.ok || typeof data.rating !== 'number') {
          setRatingFeedback(data?.error || 'Could not save rating. Please try again.')
          return
        }
        setRatingSummary({
          rating: data.rating,
          ratingCount: data.ratingCount ?? 0,
          userRating: data.userRating ?? star,
        })
        setRatingFeedback(`Rated ${star}/5 — thank you!`)
        void fetchCatalog().then((list) => setRawCatalog(list))
      } catch {
        setRatingFeedback('Network error while saving your rating.')
      } finally {
        setRatingBusy(false)
      }
    },
    [product, ratingBusy],
  )

  const handleAdd = useCallback(() => {
    if (!product || !product.inStock) return
    const ok = addToCart(
      { id: product.id, name: product.name, price: product.price, image: product.image },
      false,
      quantity,
    )
    if (ok) {
      setJustAdded(true)
      setTimeout(() => setJustAdded(false), 1600)
    }
  }, [addToCart, product, quantity])

  const handleBuyNow = useCallback(() => {
    if (!product || !product.inStock) return
    const ok = addToCart(
      { id: product.id, name: product.name, price: product.price, image: product.image },
      true,
      quantity,
    )
    if (!ok) return
    if (!session) {
      router.push('/login?next=/checkout')
      return
    }
    router.push('/checkout')
  }, [addToCart, product, quantity, router, session])

  const handleWishlistClick = useCallback(() => {
    if (!product) return
    handleToggleWishlist(
      {
        id: product.id,
        name: product.name,
        category: product.parentCategory,
        price: product.price,
        originalPrice: product.originalPrice,
        image: product.image,
        inStock: product.inStock,
      },
      `/products/${product.id}`,
    )
  }, [handleToggleWishlist, product])

  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#2D0F13]">
      <Navbar />

      {!product && catalogLoaded ? (
        <main className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center">
          <Package className="w-12 h-12 text-[#B88A3B]/60 mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-[#5E121B]">Product not found</h1>
          <p className="text-sm text-[#7A5C38] mt-2 mb-6">
            This fragrance may no longer be available or has moved to another category.
          </p>
          <Link href="/collection">
            <Button className="bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] px-6 h-11">
              Continue Shopping
            </Button>
          </Link>
        </main>
      ) : product ? (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
          {/* Breadcrumbs & Continue Shopping */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-[#7A5C38]">
              <Link href="/" className="hover:text-[#5E121B] font-medium transition-colors">
                Home
              </Link>
              <ChevronRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
              <Link
                href={`/collection?category=${encodeURIComponent(product.parentCategory)}`}
                className="hover:text-[#5E121B] font-medium transition-colors"
              >
                {product.parentCategory}
              </Link>
              <ChevronRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
              <span className="font-semibold text-[#5E121B] line-clamp-1">{product.name}</span>
            </nav>

            <Link
              href="/collection"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#5E121B] hover:text-[#9E6822] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Continue Shopping</span>
            </Link>
          </div>

          {/* Amazon-style mobile product heading */}
          <div className="mb-4 lg:hidden">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9E6822]">
              {product.parentCategory} · {product.subcategory}
            </p>
            <h1 className="mt-1 text-[23px] font-bold leading-tight text-[#3D0D14]">
              {product.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className={`h-4 w-4 ${i < Math.round(displayedRating) ? 'fill-[#B88A3B] text-[#B88A3B]' : 'text-[#B88A3B]/25'}`} />
                ))}
                <span className="ml-1 text-xs font-semibold text-[#5E121B]">{displayedRating.toFixed(1)}</span>
              </div>
              {displayedRatingCount > 0 ? (
                <span className="text-xs text-[#7A5C38]">
                  ({displayedRatingCount} {displayedRatingCount === 1 ? 'rating' : 'ratings'})
                </span>
              ) : product.reviews > 0 ? (
                <span className="text-xs text-[#7A5C38]">({product.reviews} orders)</span>
              ) : null}
            </div>
          </div>

          {/* Main 2-Column Product Detail Stage */}
          <div className="flex flex-col gap-8 lg:grid lg:grid-cols-12 lg:gap-x-12 lg:items-start">
            {/* Left column wrapper: groups gallery + Recently Viewed on desktop; display:contents on mobile so info stays second */}
            <div className="contents lg:col-span-6 lg:col-start-1 lg:row-start-1 lg:flex lg:flex-col lg:gap-5">
              {/* LEFT: Large Dominant Product Image Gallery */}
              <div className="order-1 space-y-3 lg:order-none lg:col-span-6 lg:col-start-1 lg:row-start-1">
                <div className="relative w-full aspect-square rounded-2xl bg-[#F5EFE4] border border-[#E6DAC4] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setZoomed((value) => !value)}
                    aria-label={zoomed ? 'Reset image zoom' : 'Zoom product image'}
                    className="absolute inset-0 z-[1] cursor-zoom-in"
                  />
                  <div className={`absolute inset-0 z-0 transition-transform duration-300 ${zoomed ? 'scale-[1.18] cursor-zoom-out' : ''}`}>
                    <ProductImage
                      src={activeImage}
                      alt={product.name}
                      sizes="(max-width: 1024px) 100vw, 560px"
                      priority
                    />
                  </div>

                  {images.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedImageIdx((prev) => (prev - 1 + images.length) % images.length)
                        }
                        title="Previous image"
                        aria-label="Previous image"
                        className="absolute left-3 top-1/2 z-[3] -translate-y-1/2 h-10 px-3 rounded-full bg-white/95 border border-[#E6DAC4] text-[#5E121B] flex items-center justify-center gap-1 text-xs font-semibold shadow-sm hover:bg-white transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4 shrink-0" />
                        <span className="hidden sm:inline">Prev</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedImageIdx((prev) => (prev + 1) % images.length)
                        }
                        title="Next image"
                        aria-label="Next image"
                        className="absolute right-3 top-1/2 z-[3] -translate-y-1/2 h-10 px-3 rounded-full bg-white/95 border border-[#E6DAC4] text-[#5E121B] flex items-center justify-center gap-1 text-xs font-semibold shadow-sm hover:bg-white transition-colors cursor-pointer"
                      >
                        <span className="hidden sm:inline">Next</span>
                        <ChevronRight className="w-4 h-4 shrink-0" />
                      </button>
                    </>
                  )}

                  {!product.inStock && (
                    <span className="absolute top-3 left-3 px-3 py-1 rounded-md bg-[#5E121B] text-[#FAF6EE] text-xs font-semibold uppercase tracking-wider">
                      Out of Stock
                    </span>
                  )}
                </div>

                {images.length > 1 && (
                  <div className="flex items-center gap-3 overflow-x-auto pb-1">
                    {images.map((imgUrl, idx) => {
                      const active = idx === safeImageIdx
                      return (
                        <button
                          key={imgUrl + idx}
                          type="button"
                          onClick={() => setSelectedImageIdx(idx)}
                          aria-label={`View image ${idx + 1}`}
                          className={`relative w-20 h-20 rounded-xl bg-[#F5EFE4] border-2 flex items-center justify-center shrink-0 overflow-hidden transition-colors cursor-pointer ${
                            active
                              ? 'border-[#5E121B] shadow-sm'
                              : 'border-[#E6DAC4] hover:border-[#B88A3B]'
                          }`}
                        >
                          <ProductImage
                            src={imgUrl}
                            alt={`${product.name} thumbnail ${idx + 1}`}
                            sizes="80px"
                          />
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* REAL: Sacred Craftsmanship Card - Desktop Only */}
              <div className="hidden lg:block rounded-xl bg-white border border-[#E6DAC4] p-4 sm:p-5 space-y-2.5">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#5E121B]">
                  Trusted Quality & Assurance
                </h2>
                <p className="text-sm text-[#3D1D17] leading-relaxed">
                  We stand by the quality of our products. Enjoy hassle-free returns and exchanges within 30 days.
                </p>
                <div className="flex flex-wrap gap-4 text-xs text-[#7A5C38] border-t border-[#E6DAC4] pt-2">
                  <span className="inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#B88A3B]" /> Pan-India Tracked Shipping
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#B88A3B]" /> Charcoal-Free Natural Formulation
                  </span>
                </div>
              </div>
            </div>

            {/* RIGHT: Product Info, Offers, Quantity, Actions & Benefits */}
            <div className="order-2 lg:order-none lg:col-span-6 lg:col-start-7 lg:row-start-1 space-y-5">
              <div className="hidden lg:block">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#9E6822]">
                  <span>{product.parentCategory}</span>
                  <span>·</span>
                  <span>{product.subcategory}</span>
                </div>

                <h1 className="mt-2 text-2xl sm:text-3xl lg:text-[34px] font-bold text-[#3D0D14] leading-tight">
                  {product.name}
                </h1>

                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-4 h-4 ${
                          i < Math.round(displayedRating)
                            ? 'fill-[#B88A3B] text-[#B88A3B]'
                            : 'text-[#B88A3B]/25'
                        }`}
                      />
                    ))}
                    <span className="text-xs font-semibold text-[#5E121B] ml-1.5 tabular-nums">
                      {displayedRating.toFixed(1)}
                    </span>
                    {displayedRatingCount > 0 ? (
                      <span className="text-xs text-[#7A5C38] ml-1 tabular-nums">
                        ({displayedRatingCount} {displayedRatingCount === 1 ? 'rating' : 'ratings'})
                      </span>
                    ) : product.reviews > 0 ? (
                      <span className="text-xs text-[#7A5C38] ml-1 tabular-nums">
                        ({product.reviews} orders)
                      </span>
                    ) : null}
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                      product.inStock
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-red-50 text-red-700 border border-red-200'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        product.inStock ? 'bg-emerald-600' : 'bg-red-600'
                      }`}
                    />
                    {product.inStock ? `In Stock (${product.stock} available)` : 'Out of Stock'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-3xl font-bold text-[#5E121B] tabular-nums">
                  ₹{product.price}
                </span>
                {product.originalPrice > product.price && (
                  <>
                    <span className="text-base sm:text-lg text-[#7A5C38] line-through tabular-nums">
                      ₹{product.originalPrice}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      Save ₹{product.originalPrice - product.price}
                    </span>
                  </>
                )}
                <span className="text-xs text-[#7A5C38]">Inclusive of all taxes</span>
              </div>

              <div className="space-y-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-800">
                  <Leaf className="w-3.5 h-3.5 shrink-0" />
                  Carbon-Free
                </span>
                <p className="text-sm sm:text-base text-[#3D1D17] leading-relaxed">
                  {product.description}
                </p>
              </div>

              {/* Interactive Customer Rating */}
              <div className="rounded-xl bg-white border border-[#E6DAC4] p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#5E121B]">
                    {currentUserRating ? `Your Rating: ${currentUserRating}/5` : 'Rate This Product'}
                  </p>
                  <p className="text-[11px] text-[#7A5C38] mt-0.5">
                    {ratingFeedback
                      ? ratingFeedback
                      : currentUserRating
                        ? 'Tap a star to update your rating'
                        : 'Tap a star to share your experience'}
                  </p>
                </div>
                <div
                  className="flex items-center gap-1"
                  role="group"
                  aria-label="Rate this product from 1 to 5 stars"
                  onMouseLeave={() => setHoverStar(0)}
                >
                  {[1, 2, 3, 4, 5].map((star) => {
                    const activeStar = hoverStar > 0 ? star <= hoverStar : star <= (currentUserRating ?? 0)
                    return (
                      <button
                        key={star}
                        type="button"
                        disabled={ratingBusy}
                        onMouseEnter={() => setHoverStar(star)}
                        onClick={() => void handleRateProduct(star)}
                        aria-label={`Rate ${star} out of 5 stars`}
                        aria-pressed={currentUserRating === star}
                        className="p-1 rounded-md transition-transform hover:scale-110 active:scale-95 disabled:opacity-50 cursor-pointer"
                      >
                        <Star
                          className={`w-6 h-6 transition-colors ${
                            activeStar
                              ? 'fill-[#B88A3B] text-[#B88A3B]'
                              : 'text-[#B88A3B]/35 hover:text-[#B88A3B]'
                          }`}
                        />
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Available Offers */}
              <div className="rounded-xl bg-white border border-[#E6DAC4] p-4 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#5E121B] flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#B88A3B]" />
                  Available Offers & Assurance
                </p>
                <ul className="space-y-1.5 text-xs sm:text-sm text-[#5A3A1E]">
                  {product.offers.map((offer) => (
                    <li key={offer} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#B88A3B] shrink-0 mt-0.5" />
                      <span>{offer}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Quantity & Purchase Controls */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center gap-4">
                  <span className="text-sm font-semibold text-[#3D0D14]">Quantity</span>
                  <div className="inline-flex items-center rounded-full border border-[#B88A3B]/45 bg-white overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      disabled={quantity <= 1 || !product.inStock}
                      title="Decrease quantity"
                      aria-label="Decrease quantity"
                      className="w-11 h-11 flex items-center justify-center text-[#5E121B] hover:bg-[#FAF6EE] disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-12 text-center text-sm font-bold text-[#3D0D14] tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                      disabled={quantity >= maxQty || !product.inStock}
                      title="Increase quantity"
                      aria-label="Increase quantity"
                      className="w-11 h-11 flex items-center justify-center text-[#5E121B] hover:bg-[#FAF6EE] disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <Button
                    type="button"
                    disabled={!product.inStock}
                    onClick={handleAdd}
                    className="flex-1 h-12 bg-white hover:bg-[#FAF6EE] text-[#5E121B] border-2 border-[#5E121B] font-semibold text-sm cursor-pointer"
                  >
                    {justAdded ? (
                      <>
                        <Check className="w-4 h-4 mr-2 text-emerald-600" />
                        Added to Cart
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="w-4 h-4 mr-2" />
                        Add to Cart — ₹{product.price * quantity}
                      </>
                    )}
                  </Button>

                  <Button
                    type="button"
                    disabled={!product.inStock}
                    onClick={handleBuyNow}
                    className="flex-1 h-12 bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] border border-[#B88A3B]/40 font-semibold text-sm cursor-pointer"
                  >
                    Buy Now
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleWishlistClick}
                    title={isWished ? 'Remove from wishlist' : 'Add to wishlist'}
                    aria-label={isWished ? 'Remove from wishlist' : 'Add to wishlist'}
                    className={`h-12 px-4 border-2 transition-colors cursor-pointer ${
                      isWished
                        ? 'border-[#5E121B] bg-[#5E121B]/5 text-[#5E121B]'
                        : 'border-[#E6DAC4] bg-white text-[#5E121B] hover:border-[#5E121B]'
                    }`}
                  >
                    <Heart
                      className={`w-5 h-5 shrink-0 ${isWished ? 'fill-[#5E121B] text-[#5E121B]' : ''}`}
                    />
                    <span className="ml-2 text-sm font-semibold whitespace-nowrap">
                      {isWished ? 'Saved' : 'Wishlist'}
                    </span>
                  </Button>
                </div>
              </div>

              <Separator className="bg-[#E6DAC4]" />

              {/* Specifications & Benefits */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl bg-white border border-[#E6DAC4] p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-[#7A5C38] font-semibold">
                    Fragrance Notes
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-[#3D0D14] mt-1">
                    {product.fragranceNotes}
                  </p>
                </div>
                <div className="rounded-xl bg-white border border-[#E6DAC4] p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-[#7A5C38] font-semibold">
                    Burn Duration
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-[#3D0D14] mt-1">
                    {product.burnTime}
                  </p>
                </div>
                <div className="rounded-xl bg-white border border-[#E6DAC4] p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-[#7A5C38] font-semibold">
                    Pack Details
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-[#3D0D14] mt-1">
                    {product.weight}
                  </p>
                </div>
                {typeof product.numberOfSticks === 'number' && product.numberOfSticks > 0 && (
                  <div className="rounded-xl bg-white border border-[#E6DAC4] p-3.5">
                    <p className="text-[11px] uppercase tracking-wider text-[#7A5C38] font-semibold">
                      Number of Sticks
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-[#3D0D14] mt-1 tabular-nums">
                      Sticks: {product.numberOfSticks}
                    </p>
                  </div>
                )}
              </div>

              <Link
                href="/carbon-free"
                className="inline-flex items-center gap-2 rounded-xl bg-[#F4EBDC] border border-[#D9C7A8] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#5E121B] hover:bg-[#EBDEC7] transition-colors"
              >
                <Sparkles className="w-4 h-4 text-[#B88A3B] shrink-0" />
                <span>Learn about our Charcoal-Free &amp; Carbon-Free Crafting →</span>
              </Link>

              <div className="rounded-xl bg-white border border-[#E6DAC4] p-4 sm:p-5 space-y-2.5">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#5E121B]">
                  Key Benefits & Craftsmanship
                </h2>
                <ul className="space-y-2 text-sm text-[#3D1D17]">
                  {product.benefits.map((benefit) => (
                    <li key={benefit} className="flex items-start gap-2.5">
                      <Sparkles className="w-4 h-4 text-[#B88A3B] shrink-0 mt-0.5" />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Desktop-only sacred-craft panel */}
          </div>

          {/* Related Products */}
          {relatedProducts.length > 0 && (
            <section className="mt-10 pt-8 border-t border-[#E6DAC4]">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl sm:text-2xl font-bold text-[#5E121B]">
                  More from {product.parentCategory}
                </h2>
                <Link
                  href={`/collection?category=${encodeURIComponent(product.parentCategory)}`}
                  className="text-xs sm:text-sm font-semibold text-[#5E121B] hover:text-[#9E6822] inline-flex items-center gap-1"
                >
                  <span>View All</span>
                  <ChevronRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                {relatedProducts.map((rel) => (
                  <Link
                    key={rel.id}
                    href={`/products/${rel.id}`}
                    className="group rounded-xl bg-white border border-[#E6DAC4] overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="relative aspect-square w-full bg-[#FAF6EE] border-b border-[#E6DAC4]/70 overflow-hidden">
                      <ProductImage
                        src={rel.image}
                        alt={rel.name}
                        sizes="(max-width: 1024px) 50vw, 25vw"
                        className="transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                      <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50/95 text-emerald-800 border border-emerald-200/80 text-[10px] font-semibold shadow-xs">
                        <Leaf className="w-3 h-3 shrink-0" />
                        Carbon-Free
                      </span>
                    </div>
                    <div className="p-3">
                      <p className="text-[11px] uppercase tracking-wider text-[#7A5C38]">
                        {rel.subcategory}
                      </p>
                      <h3 className="text-sm font-semibold text-[#2D1410] line-clamp-2 mt-0.5">
                        {rel.name}
                      </h3>
                      <div className="flex items-baseline gap-2 mt-1">
                        <p className="text-sm font-bold text-[#5E121B] tabular-nums">
                          ₹{rel.price}
                        </p>
                        {rel.originalPrice > rel.price && (
                          <span className="text-xs text-[#7A5C38] line-through tabular-nums">
                            ₹{rel.originalPrice}
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </main>
      ) : (
        <div className="min-h-[60vh] flex items-center justify-center">
          <div className="w-10 h-10 rounded-full border-4 border-[#5E121B] border-t-transparent animate-spin" />
        </div>
      )}

      <Footer />
    </div>
  )
}
