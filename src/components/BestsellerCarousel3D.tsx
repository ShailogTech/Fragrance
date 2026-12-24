'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import Link from 'next/link'
import {
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
  Heart,
  Star,
  Check,
  ArrowRight,
  Leaf,
} from 'lucide-react'
import { motion, type PanInfo } from 'framer-motion'
import { ProductImage } from '@/components/ProductImage'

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
  onToggleWishlist: (product: T) => void
  onAddToCart: (product: T) => void
}

const CARD_GAP = 20

export function BestsellerCarousel3D<T extends CarouselProduct>({
  products,
  wishlist,
  justAdded,
  onToggleWishlist,
  onAddToCart,
}: BestsellerCarousel3DProps<T>) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const [viewportWidth, setViewportWidth] = useState(0)
  const [offsetIndex, setOffsetIndex] = useState(0)

  useEffect(() => {
    const el = viewportRef.current
    if (!el) return

    const update = () => {
      setViewportWidth(el.clientWidth)
    }
    update()

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(update)
      observer.observe(el)
      return () => observer.disconnect()
    }
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  const visibleCount =
    viewportWidth >= 1280 ? 4 : viewportWidth >= 900 ? 3 : viewportWidth >= 600 ? 2 : 1
  const cardWidth =
    viewportWidth > 0
      ? Math.max(220, (viewportWidth - CARD_GAP * (visibleCount - 1)) / visibleCount)
      : 270
  const stepSize = cardWidth + CARD_GAP
  const maxIndex = Math.max(0, products.length - visibleCount)
  const safeIndex = Math.min(offsetIndex, maxIndex)
  const translateX = -(safeIndex * stepSize)

  const canShiftLeft = safeIndex > 0
  const canShiftRight = safeIndex < maxIndex

  const shiftLeft = useCallback(() => {
    setOffsetIndex((prev) => Math.max(0, prev - 1))
  }, [])

  const shiftRight = useCallback(() => {
    setOffsetIndex((prev) => Math.min(maxIndex, prev + 1))
  }, [maxIndex])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (e.key === 'ArrowRight') shiftRight()
      else if (e.key === 'ArrowLeft') shiftLeft()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [shiftLeft, shiftRight])

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    if (info.offset.x < -50 && canShiftRight) {
      shiftRight()
    } else if (info.offset.x > 50 && canShiftLeft) {
      shiftLeft()
    }
  }

  if (products.length === 0) return null

  return (
    <section
      id="best-sellers"
      aria-label="Best Sellers Carousel"
      className="relative py-8 sm:py-10 overflow-hidden bg-[#5E121B] text-[#FAF6EE] border-y-2 border-[#D4A853]/45"
    >
      {/* Subtle Golden Aura */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[720px] h-[720px] rounded-full blur-3xl opacity-45"
          style={{
            background:
              'radial-gradient(circle, rgba(212, 168, 83, 0.30) 0%, rgba(184, 138, 59, 0.14) 48%, rgba(94, 18, 27, 0) 72%)',
          }}
        />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Hover.dev Blog-Post-Carousel Style Header + Controls */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
          <div className="text-center sm:text-left">
            <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-[#FAF6EE]/10 border border-[#D4A853]/35 text-[10px] font-semibold tracking-wider uppercase text-[#E5C16C] mb-2 shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4A853] animate-pulse" />
              <span>Trusted by 500+ South Indian Temples</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#FAF6EE]">
              Best <span className="text-[#E5C16C]">Sellers</span>
            </h2>
          </div>

          <div className="flex items-center justify-center sm:justify-end gap-2">
            <button
              id="carousel-prev-btn"
              type="button"
              onClick={shiftLeft}
              disabled={!canShiftLeft}
              title="Previous Bestseller"
              aria-label="Previous Bestseller"
              className={`h-10 w-10 rounded-full border border-[#D4A853]/60 flex items-center justify-center transition-all ${
                canShiftLeft
                  ? 'bg-[#450B12] hover:bg-[#D4A853] text-[#FAF6EE] hover:text-[#3D0D14] cursor-pointer shadow-md'
                  : 'bg-[#450B12]/40 text-[#FAF6EE]/35 border-[#D4A853]/20 cursor-not-allowed'
              }`}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              id="carousel-next-btn"
              type="button"
              onClick={shiftRight}
              disabled={!canShiftRight}
              title="Next Bestseller"
              aria-label="Next Bestseller"
              className={`h-10 w-10 rounded-full border border-[#D4A853]/60 flex items-center justify-center transition-all ${
                canShiftRight
                  ? 'bg-[#450B12] hover:bg-[#D4A853] text-[#FAF6EE] hover:text-[#3D0D14] cursor-pointer shadow-md'
                  : 'bg-[#450B12]/40 text-[#FAF6EE]/35 border-[#D4A853]/20 cursor-not-allowed'
              }`}
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Sliding Card Track */}
        <div ref={viewportRef} className="overflow-hidden">
          <motion.div
            id="bestseller-carousel-stage"
            className="flex cursor-grab active:cursor-grabbing"
            style={{ gap: `${CARD_GAP}px` }}
            animate={{ x: translateX }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            drag="x"
            dragConstraints={{ left: -(maxIndex * stepSize), right: 0 }}
            dragElastic={0.12}
            onDragEnd={handleDragEnd}
          >
            {products.map((p) => {
              const isWished = wishlist.includes(p.id)
              const isAdded = justAdded === p.id
              const isOutOfStock = p.status === 'Out of Stock' || p.stock === 0

              return (
                <article
                  key={`bestseller-${p.id}`}
                  style={{ width: `${cardWidth}px`, minWidth: `${cardWidth}px` }}
                  className="group shrink-0 rounded-2xl bg-[#FFFDF8] text-[#2D1410] border-2 border-[#B88A3B]/80 shadow-[0_18px_40px_-15px_rgba(0,0,0,0.35)] overflow-hidden transition-transform duration-300 hover:-translate-y-1"
                >
                  {/* Top Category & Rating Strip */}
                  <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#FAF6EE] border-b border-[#E6DAC4]">
                    <span className="px-2 py-0.5 rounded-full bg-[#5E121B] text-[#FAF6EE] text-[9px] font-bold uppercase tracking-wider truncate">
                      {p.parentCategory} · Best Seller
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#5E121B] tabular-nums shrink-0">
                      <Star className="w-3 h-3 fill-[#D4A853] text-[#D4A853]" />
                      {p.rating}
                    </span>
                  </div>

                  {/* Contained Square Product Image */}
                  <div className="relative aspect-square w-full bg-[#FAF6EE] border-b border-[#E6DAC4] overflow-hidden p-2.5 sm:p-3">
                    <Link
                      href={`/products/${p.id}`}
                      className="relative z-10 block w-full h-full"
                    >
                      <ProductImage
                        src={p.image}
                        alt={p.name}
                        sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 25vw"
                        fit="contain"
                        className="transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    </Link>

                    {/* Wishlist Heart */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onToggleWishlist(p)
                      }}
                      title={isWished ? `Remove ${p.name} from wishlist` : `Save ${p.name} to wishlist`}
                      aria-label={isWished ? `Remove ${p.name} from wishlist` : `Save ${p.name} to wishlist`}
                      className="absolute top-2 right-2 z-20 h-6 px-2 rounded-full bg-white/95 border border-[#B88A3B]/30 flex items-center justify-center gap-1 text-[10px] font-semibold text-[#5E121B] hover:border-[#5E121B] transition-colors shadow-xs cursor-pointer"
                    >
                      <Heart
                        className={`w-3 h-3 shrink-0 ${
                          isWished ? 'fill-[#5E121B] text-[#5E121B]' : ''
                        }`}
                      />
                      <span>{isWished ? 'Saved' : 'Wishlist'}</span>
                    </button>

                    {/* Subcategory Pill */}
                    <span className="absolute bottom-2 left-2 z-10 px-2 py-0.5 rounded-full bg-[#450B12]/90 text-[#E5C16C] text-[9px] font-semibold">
                      {isOutOfStock ? 'Sold Out' : p.subcategory}
                    </span>

                    {/* Carbon-Free Badge */}
                    <span className="absolute bottom-2 right-2 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50/95 text-emerald-800 border border-emerald-200/80 text-[9px] font-semibold shadow-xs">
                      <Leaf className="w-2.5 h-2.5 shrink-0" />
                      Carbon-Free
                    </span>
                  </div>

                  {/* Compact Card Body */}
                  <div className="p-3">
                    <div className="text-left mb-2">
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <span className="font-semibold text-[#7A5C38] truncate">
                          {p.subcategory}
                        </span>
                        <span className="font-semibold text-emerald-700 shrink-0">
                          {isOutOfStock ? '● Out of Stock' : '● In Stock'}
                        </span>
                      </div>
                      <Link href={`/products/${p.id}`} className="block">
                        <h3 className="text-sm sm:text-[15px] font-semibold text-[#3D0D14] leading-tight line-clamp-1 mt-0.5 hover:text-[#5E121B]">
                          {p.name}
                        </h3>
                      </Link>
                    </div>

                    <div className="pt-2 border-t border-[#B88A3B]/25 flex items-center justify-between gap-1.5">
                      <div className="flex flex-col items-start min-w-0">
                        <span className="text-base sm:text-lg font-bold text-[#5E121B] tabular-nums leading-none">
                          ₹{p.price}
                        </span>
                        {p.originalPrice > p.price && (
                          <span className="text-[10px] sm:text-[11px] text-[#7A5C38] line-through tabular-nums mt-1">
                            ₹{p.originalPrice}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Link
                          href={`/products/${p.id}`}
                          className="px-2.5 py-1.5 rounded-full border border-[#B88A3B]/45 bg-[#F5EFE4] hover:bg-[#5E121B] hover:text-[#FAF6EE] text-[10px] font-semibold text-[#5E121B] transition-colors"
                        >
                          Details
                        </Link>
                        <button
                          type="button"
                          disabled={isOutOfStock}
                          onClick={() => onAddToCart(p)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#5E121B] hover:bg-[#450B12] disabled:opacity-50 text-[#FAF6EE] text-[11px] font-semibold shadow-xs transition-all active:scale-95 cursor-pointer"
                        >
                          {isAdded ? (
                            <>
                              <Check className="w-3 h-3 text-[#E5C16C]" />
                              <span>Added</span>
                            </>
                          ) : (
                            <>
                              <ShoppingBag className="w-3 h-3" />
                              <span>Add</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              )
            })}
          </motion.div>
        </div>

        {/* Dot Indicators & View All Link */}
        <div className="mt-6 flex flex-col items-center gap-4">
          {maxIndex > 0 && (
            <div className="flex items-center gap-1.5" aria-label="Carousel pages">
              {Array.from({ length: maxIndex + 1 }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setOffsetIndex(idx)}
                  aria-label={`Go to slide ${idx + 1}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === safeIndex
                      ? 'w-6 bg-[#E5C16C]'
                      : 'w-2 bg-[#E5C16C]/35 hover:bg-[#E5C16C]/65'
                  }`}
                />
              ))}
            </div>
          )}

          <Link
            href="/collection?category=Best+Sellers"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#450B12] hover:bg-[#2E0810] text-[#FAF6EE] text-xs sm:text-sm font-semibold tracking-wide shadow-lg transition-all hover:-translate-y-0.5 border border-[#D4A853]/55"
          >
            <span>View All Best Sellers</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  )
}
