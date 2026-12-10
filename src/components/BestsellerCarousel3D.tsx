'use client'

import { useState, useEffect, useRef, useCallback, type CSSProperties } from 'react'
import Link from 'next/link'
import {
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
  Heart,
  Star,
  Check,
  ArrowRight,
  Pause,
  Play,
} from 'lucide-react'

export interface CarouselProduct {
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
}

interface BestsellerCarousel3DProps<T extends CarouselProduct> {
  products: T[]
  wishlist: number[]
  justAdded: number | null
  onQuickView: (product: T) => void
  onToggleWishlist: (product: T) => void
  onAddToCart: (product: T) => void
}

const AUTOPLAY_DURATION = 4600

export function BestsellerCarousel3D<T extends CarouselProduct>({
  products,
  wishlist,
  justAdded,
  onQuickView,
  onToggleWishlist,
  onAddToCart,
}: BestsellerCarousel3DProps<T>) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [isAutoplaying, setIsAutoplaying] = useState(true)
  const [isMobile, setIsMobile] = useState(false)
  const [progress, setProgress] = useState(0)

  const pointerStartX = useRef(0)
  const isPointerDown = useRef(false)
  const isHovered = useRef(false)
  const elapsedRef = useRef(0)

  const total = products.length
  const safeIndex = total > 0 ? activeIndex % total : 0
  const activeProduct = products[safeIndex]

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 640)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  const resetProgress = useCallback(() => {
    elapsedRef.current = 0
    setProgress(0)
  }, [])

  const goToSlide = useCallback(
    (idx: number) => {
      if (total <= 0) return
      setActiveIndex(((idx % total) + total) % total)
      resetProgress()
    },
    [total, resetProgress],
  )

  const nextSlide = useCallback(() => {
    if (total <= 0) return
    setActiveIndex((curr) => (curr + 1) % total)
    resetProgress()
  }, [total, resetProgress])

  const prevSlide = useCallback(() => {
    if (total <= 0) return
    setActiveIndex((curr) => (curr - 1 + total) % total)
    resetProgress()
  }, [total, resetProgress])

  // Keyboard navigation when not typing inside inputs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (e.key === 'ArrowRight') nextSlide()
      else if (e.key === 'ArrowLeft') prevSlide()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [nextSlide, prevSlide])

  // Smooth circular progress ring autoplay loop
  useEffect(() => {
    if (!isAutoplaying || total <= 1) return
    let last = performance.now()
    let rafId = 0

    const tick = (now: number) => {
      const dt = now - last
      last = now
      if (!isPointerDown.current && !isHovered.current) {
        elapsedRef.current += dt
        const pct = Math.min(1, elapsedRef.current / AUTOPLAY_DURATION)
        setProgress(pct)
        if (elapsedRef.current >= AUTOPLAY_DURATION) {
          elapsedRef.current = 0
          setProgress(0)
          setActiveIndex((curr) => (curr + 1) % total)
        }
      }
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [isAutoplaying, total])

  // Window pointerup so releasing drag outside carousel finishes swipe
  useEffect(() => {
    const onPointerUp = (e: PointerEvent) => {
      if (!isPointerDown.current) return
      isPointerDown.current = false
      const deltaX = e.clientX - pointerStartX.current
      if (Math.abs(deltaX) > 42) {
        if (deltaX < 0) nextSlide()
        else prevSlide()
      }
    }
    window.addEventListener('pointerup', onPointerUp)
    return () => window.removeEventListener('pointerup', onPointerUp)
  }, [nextSlide, prevSlide])

  if (total === 0 || !activeProduct) return null

  const getSlideStyle = (idx: number): CSSProperties => {
    let offset = idx - safeIndex
    if (offset > total / 2) offset -= total
    if (offset < -total / 2) offset += total

    const absOffset = Math.abs(offset)
    const xStep = isMobile ? 215 : 320

    if (offset === 0) {
      return {
        transform: 'translate(-50%, -50%) translateX(0px) translateZ(90px) rotateY(0deg) scale(1)',
        opacity: 1,
        zIndex: 30,
        filter: 'brightness(1)',
        pointerEvents: 'auto',
      }
    }
    if (absOffset === 1) {
      const dir = offset > 0 ? 1 : -1
      return {
        transform: `translate(-50%, -50%) translateX(${dir * xStep}px) translateZ(-90px) rotateY(${-dir * 24}deg) scale(0.84)`,
        opacity: 0.86,
        zIndex: 20,
        filter: 'brightness(0.86)',
        pointerEvents: 'auto',
      }
    }
    if (absOffset === 2) {
      const dir = offset > 0 ? 1 : -1
      return {
        transform: `translate(-50%, -50%) translateX(${dir * xStep * 1.72}px) translateZ(-220px) rotateY(${-dir * 38}deg) scale(0.68)`,
        opacity: isMobile ? 0 : 0.48,
        zIndex: 10,
        filter: 'brightness(0.7)',
        pointerEvents: isMobile ? 'none' : 'auto',
      }
    }
    const dir = offset > 0 ? 1 : -1
    return {
      transform: `translate(-50%, -50%) translateX(${dir * xStep * 2.1}px) translateZ(-340px) rotateY(${-dir * 45}deg) scale(0.5)`,
      opacity: 0,
      zIndex: 1,
      pointerEvents: 'none',
    }
  }

  const activeShortLabel = activeProduct.name.split('—')[0].trim()
  const strokeDashoffset = (97.4 * (1 - progress)).toFixed(1)

  return (
    <section
      id="best-sellers"
      aria-label="Best Sellers 3D Carousel"
      className="relative py-12 sm:py-16 overflow-hidden bg-gradient-to-b from-[#FAF6EE] via-[#F2E7D5] to-[#EAE0CC] text-[#2D1410] border-y-2 border-[#D4A853]/45"
      onMouseEnter={() => {
        isHovered.current = true
      }}
      onMouseLeave={() => {
        isHovered.current = false
      }}
    >
      {/* Dynamic Radial Aura & Mandala Backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[720px] h-[720px] rounded-full blur-3xl opacity-65 transition-all duration-700"
          style={{
            background:
              'radial-gradient(circle, rgba(212, 168, 83, 0.28) 0%, rgba(184, 138, 59, 0.12) 48%, rgba(250, 246, 238, 0) 72%)',
          }}
        />

        <svg
          viewBox="0 0 400 400"
          className="animate-mandala absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] sm:w-[660px] h-[500px] sm:h-[660px] opacity-[0.14] text-[#B88A3B]"
          fill="none"
        >
          <circle cx="200" cy="200" r="190" stroke="currentColor" strokeWidth="1.2" strokeDasharray="6 6" />
          <circle cx="200" cy="200" r="150" stroke="currentColor" strokeWidth="1" />
          <polygon
            points="200,15 245,155 385,200 245,245 200,385 155,245 15,200 155,155"
            stroke="currentColor"
            strokeWidth="1"
          />
          <polygon
            points="69,69 200,136 331,69 264,200 331,331 200,264 69,331 136,200"
            stroke="currentColor"
            strokeWidth="1"
          />
        </svg>

        {/* Kinetic Background Watermark */}
        <div className="absolute inset-x-0 top-[24%] flex flex-col items-center justify-center select-none overflow-hidden">
          <span
            className="text-xl sm:text-2xl font-semibold tracking-[0.26em] uppercase text-[#9E6822]/30 transition-all duration-500"
            style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
          >
            {activeProduct.parentCategory}
          </span>
          <span
            className="text-[48px] sm:text-[108px] lg:text-[148px] font-bold uppercase tracking-[-0.03em] leading-none whitespace-nowrap transition-all duration-500"
            style={{
              fontFamily: 'var(--font-display), Georgia, serif',
              color: 'rgba(94, 18, 27, 0.06)',
            }}
          >
            {activeShortLabel}
          </span>
        </div>
      </div>

      {/* Section Header */}
      <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center mb-4 sm:mb-6">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#5E121B] border border-[#B88A3B]/55 text-[11px] font-semibold tracking-wider uppercase text-[#E5C16C] mb-2.5 shadow-sm">
          <span className="w-2 h-2 rounded-full bg-[#D4A853] animate-pulse" />
          <span>Trusted by 500+ South Indian Temples</span>
        </div>
        <h2
          className="text-3xl sm:text-4xl font-bold text-[#5E121B]"
          style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
        >
          Best <span className="text-[#9E6822] italic">Sellers</span>
        </h2>
      </div>

      {/* 3D Perspective Coverflow Carousel Stage */}
      <div className="relative z-20 w-full my-2 sm:my-4">
        <div
          id="bestseller-carousel-stage"
          onPointerDown={(e) => {
            const target = e.target as HTMLElement | null
            if (target?.closest('button')) return
            isPointerDown.current = true
            pointerStartX.current = e.clientX
          }}
          className="carousel-stage relative w-full h-[455px] sm:h-[495px] max-w-[1440px] mx-auto cursor-grab active:cursor-grabbing"
          aria-label="3D Bestsellers Product Carousel"
        >
          {products.map((p, idx) => {
            const isWished = wishlist.includes(p.id)
            const isAdded = justAdded === p.id
            const isOutOfStock = p.status === 'Out of Stock' || p.stock === 0

            return (
              <div
                key={`carousel-3d-${p.id}`}
                data-slide-index={idx}
                style={getSlideStyle(idx)}
                onClick={() => {
                  if (idx !== safeIndex) goToSlide(idx)
                }}
                className="carousel-slide w-[290px] sm:w-[360px] md:w-[395px]"
              >
                <div className="relative rounded-[24px] bg-white text-[#2D1410] border-2 border-[#B88A3B]/80 shadow-[0_24px_60px_-15px_rgba(94,18,27,0.25)] p-4 sm:p-5 overflow-hidden">
                  {/* Top Category & Rating Strip */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="px-2.5 py-1 rounded-full bg-[#8B1A1A] text-[#FAF6EE] text-[10px] font-bold uppercase tracking-wider">
                      {p.parentCategory} · Best Seller
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#5E121B] tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-[#D4A853] text-[#D4A853]" />
                      {p.rating}
                    </span>
                  </div>

                  {/* Product Visual Box with Rising Smoke + Petals */}
                  <div
                    onClick={(e) => {
                      if (idx === safeIndex) {
                        e.stopPropagation()
                        onQuickView(p)
                      }
                    }}
                    className="relative h-56 sm:h-64 rounded-2xl bg-gradient-to-b from-[#F5EFE4] to-[#EBDCC4] border border-[#B88A3B]/25 mb-3.5 p-3 sm:p-4 flex items-center justify-center overflow-hidden cursor-pointer"
                  >
                    <div
                      className="absolute inset-0 opacity-50 pointer-events-none"
                      style={{
                        background:
                          'radial-gradient(circle at 50% 45%, rgba(212, 168, 83, 0.36), transparent 70%)',
                      }}
                    />

                    {/* Floating Petals */}
                    <span className="animate-carousel-botanical absolute top-4 left-5 w-3.5 h-3.5 rounded-tl-full rounded-br-full bg-[#E5C16C]/80 pointer-events-none" />
                    <span
                      className="animate-carousel-botanical absolute bottom-6 right-6 w-3 h-3 rounded-tr-full rounded-bl-full bg-[#8B1A1A]/75 pointer-events-none"
                      style={{ animationDelay: '1.5s' }}
                    />

                    {/* Rising Incense Smoke Wisps */}
                    <svg
                      viewBox="0 0 80 90"
                      className="absolute top-2 right-6 w-12 h-14 pointer-events-none"
                      fill="none"
                    >
                      <path
                        className="animate-carousel-smoke-1"
                        d="M35 80 C28 62, 44 48, 34 30 C26 16, 38 8, 33 2"
                        stroke="#5E121B"
                        strokeWidth="2"
                        strokeLinecap="round"
                        opacity="0.45"
                      />
                      <path
                        className="animate-carousel-smoke-2"
                        d="M46 84 C54 66, 38 52, 48 34 C56 20, 44 10, 49 4"
                        stroke="#B88A3B"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        opacity="0.6"
                      />
                    </svg>

                    {/* Levitating Real Product Photo */}
                    <div className="relative z-10 w-full h-full flex items-center justify-center px-4 py-1">
                      <img
                        src={p.image}
                        alt={p.name}
                        loading="eager"
                        className="product-image animate-carousel-levitate drop-shadow-[0_14px_20px_rgba(45,20,16,0.22)]"
                      />
                    </div>

                    {/* Wishlist Heart */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onToggleWishlist(p)
                      }}
                      aria-label={`Save ${p.name} to wishlist`}
                      className="absolute top-2.5 right-2.5 z-20 w-8 h-8 rounded-full bg-white/95 border border-[#B88A3B]/30 flex items-center justify-center text-[#5E121B] hover:border-[#5E121B] transition-colors shadow-xs"
                    >
                      <Heart
                        className={`w-3.5 h-3.5 ${
                          isWished ? 'fill-[#5E121B] text-[#5E121B]' : ''
                        }`}
                      />
                    </button>

                    {/* Stock Pill */}
                    <span className="absolute bottom-2.5 left-2.5 z-10 px-2.5 py-0.5 rounded-full bg-[#360606]/90 text-[#E5C16C] text-[10px] font-semibold">
                      {isOutOfStock ? 'Sold Out' : p.subcategory}
                    </span>
                  </div>

                  {/* Product Title & Stock Row */}
                  <div className="text-left mb-3">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[#7A5C38] truncate">
                        {p.subcategory}
                      </span>
                      <span className="font-semibold text-emerald-700 shrink-0">
                        {isOutOfStock ? '● Out of Stock' : '● In Stock'}
                      </span>
                    </div>
                    <h3
                      onClick={(e) => {
                        if (idx === safeIndex) {
                          e.stopPropagation()
                          onQuickView(p)
                        }
                      }}
                      className="text-lg sm:text-xl font-bold text-[#3D0D14] leading-tight line-clamp-1 mt-0.5 cursor-pointer hover:text-[#5E121B]"
                      style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
                    >
                      {p.name}
                    </h3>
                  </div>

                  {/* Price & Quick Action Row */}
                  <div
                    className="pt-2.5 border-t border-[#B88A3B]/25 flex items-center justify-between gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="text-xl sm:text-2xl font-bold text-[#5E121B] tabular-nums">
                      ₹{p.price}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onQuickView(p)}
                        className="px-3 py-2 rounded-full border border-[#B88A3B]/45 bg-[#F5EFE4] hover:bg-[#5E121B] hover:text-[#FAF6EE] text-[11px] font-semibold text-[#5E121B] transition-colors cursor-pointer"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        disabled={isOutOfStock}
                        onClick={() => onAddToCart(p)}
                        className="carousel-shimmer-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#5E121B] hover:bg-[#7A1925] disabled:opacity-50 text-[#FAF6EE] text-xs font-semibold shadow-xs transition-all active:scale-95 cursor-pointer"
                      >
                        {isAdded ? (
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
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Left & Right Floating Arrows */}
        <button
          id="carousel-prev-btn"
          type="button"
          onClick={prevSlide}
          aria-label="Previous Bestseller"
          className="absolute left-2 sm:left-6 lg:left-12 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-[#5E121B]/95 hover:bg-[#D4A853] text-[#FAF6EE] hover:text-[#360606] border-2 border-[#D4A853]/80 shadow-xl flex items-center justify-center transition-all cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <button
          id="carousel-next-btn"
          type="button"
          onClick={nextSlide}
          aria-label="Next Bestseller"
          className="absolute right-2 sm:right-6 lg:right-12 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-[#5E121B]/95 hover:bg-[#D4A853] text-[#FAF6EE] hover:text-[#360606] border-2 border-[#D4A853]/80 shadow-xl flex items-center justify-center transition-all cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Bottom Carousel Dock: Autoplay Ring + Thumbnail Pills + View All Link */}
      <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2">
        <div className="rounded-2xl lg:rounded-full bg-[#3B0A10]/95 backdrop-blur-md border border-[#D4A853]/45 px-3 sm:px-5 py-2.5 flex flex-col lg:flex-row items-center justify-between gap-3 shadow-2xl">
          {/* Play/Pause Autoplay Ring & Counter */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              id="carousel-autoplay-btn"
              type="button"
              onClick={() => setIsAutoplaying((v) => !v)}
              aria-label={isAutoplaying ? 'Pause Autoplay' : 'Resume Autoplay'}
              className="relative w-10 h-10 rounded-full bg-[#5E121B] border border-[#D4A853]/50 flex items-center justify-center text-[#D4A853] hover:bg-[#D4A853] hover:text-[#360606] transition-colors cursor-pointer"
            >
              <svg className="w-10 h-10 -rotate-90 absolute inset-0" viewBox="0 0 36 36">
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  fill="none"
                  stroke="rgba(212,168,83,0.22)"
                  strokeWidth="2"
                />
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  fill="none"
                  stroke="#D4A853"
                  strokeWidth="2.2"
                  strokeDasharray="97.4"
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                />
              </svg>
              {isAutoplaying ? (
                <Pause className="w-3.5 h-3.5 relative z-10" />
              ) : (
                <Play className="w-3.5 h-3.5 relative z-10 ml-0.5" />
              )}
            </button>

            <div className="text-left">
              <span className="text-xs font-bold text-[#E5C16C] tabular-nums block">
                {String(safeIndex + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
              </span>
              <span className="text-[10px] text-[#FAF6EE]/70 hidden sm:block">
                Drag, swipe, or click any product
              </span>
            </div>
          </div>

          {/* Interactive Product Thumbnail Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full py-0.5 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            {products.map((p, idx) => {
              const active = idx === safeIndex
              const label = p.name.split('—')[0].trim()
              return (
                <button
                  key={`dock-${p.id}`}
                  type="button"
                  onClick={() => goToSlide(idx)}
                  className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all border cursor-pointer ${
                    active
                      ? 'bg-[#D4A853] text-[#2D080A] border-[#FAF6EE] shadow-sm scale-[1.03]'
                      : 'bg-[#5E121B]/75 text-[#FAF6EE]/85 border-[#D4A853]/25 hover:border-[#D4A853]/65'
                  }`}
                >
                  <img
                    src={p.image}
                    alt=""
                    aria-hidden="true"
                    className="w-4 h-4 rounded-sm object-contain bg-white/90"
                  />
                  <span className="max-w-[96px] truncate">{label}</span>
                </button>
              )
            })}
          </div>

          {/* Right Action Link */}
          <Link
            href="/collection?category=Best+Sellers"
            className="hidden lg:inline-flex items-center gap-1.5 shrink-0 pl-3 border-l border-[#D4A853]/25 text-xs font-semibold text-[#E5C16C] hover:text-[#FAF6EE] transition-colors whitespace-nowrap"
          >
            <span>View All Best Sellers</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </section>
  )
}
