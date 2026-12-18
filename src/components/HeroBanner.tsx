'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react'
import Image from 'next/image'

export interface HeroSlide {
  badge: string
  headline: string
  subtext: string
  ctaLabel: string
  ctaHref?: string
  filterCategory?: 'Featured' | 'Best Sellers' | 'Combos' | 'Agarbathis' | 'Sambrani Cups'
  image?: string
}

const DEFAULT_HOME_SLIDES: HeroSlide[] = [
  {
    badge: 'SACRED AGARBATHIS',
    headline: 'Buy Pack of 4 @ ₹300',
    subtext: 'Offer auto applied · Handcrafted from Temple Flowers',
    ctaLabel: 'Shop Combos',
    filterCategory: 'Combos',
    image: '/images/hero-banner-sticks.jpg',
  },
  {
    badge: 'SAMBRANI CUPS',
    headline: 'Pure Temple Sambrani',
    subtext: '100% Natural Resin · Charcoal-Free Sacred Aroma',
    ctaLabel: 'Explore Sambrani Cups',
    filterCategory: 'Sambrani Cups',
    image: '/images/hero-banner-sticks.jpg',
  },
  {
    badge: 'TEMPLE COLLECTION',
    headline: 'SMB & BLR Divine Packs',
    subtext: 'Mukthi · BHAKTHI · Sakthi - Crafted Since 1948',
    ctaLabel: 'View Best Sellers',
    filterCategory: 'Best Sellers',
    image: '/images/hero-banner-sticks.jpg',
  },
]

function FloralOrnament({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={`w-3.5 h-3.5 shrink-0 ${className}`}
    >
      <circle cx="8" cy="3" r="1.4" fill="currentColor" opacity="0.85" />
      <circle cx="8" cy="13" r="1.4" fill="currentColor" opacity="0.85" />
      <circle cx="3" cy="8" r="1.4" fill="currentColor" opacity="0.85" />
      <circle cx="13" cy="8" r="1.4" fill="currentColor" opacity="0.85" />
      <circle cx="4.5" cy="4.5" r="1.15" fill="currentColor" opacity="0.65" />
      <circle cx="11.5" cy="4.5" r="1.15" fill="currentColor" opacity="0.65" />
      <circle cx="4.5" cy="11.5" r="1.15" fill="currentColor" opacity="0.65" />
      <circle cx="11.5" cy="11.5" r="1.15" fill="currentColor" opacity="0.65" />
      <circle cx="8" cy="8" r="1.6" fill="currentColor" />
    </svg>
  )
}

interface HeroBannerProps {
  slides?: HeroSlide[]
  onSelectFilter?: (filter: 'Featured' | 'Best Sellers' | 'Combos' | 'Agarbathis' | 'Sambrani Cups') => void
  compact?: boolean
}

export function HeroBanner({
  slides = DEFAULT_HOME_SLIDES,
  onSelectFilter,
  compact = false,
}: HeroBannerProps) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [paused, setPaused] = useState(false)

  const count = slides.length
  const safeIndex = activeIndex % count
  const current = slides[safeIndex] ?? slides[0]

  const goNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % count)
  }, [count])

  const goPrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + count) % count)
  }, [count])

  useEffect(() => {
    if (count <= 1 || paused) return
    const id = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count)
    }, 5500)
    return () => clearInterval(id)
  }, [count, paused])

  const handleCtaClick = () => {
    if (current.filterCategory && onSelectFilter) {
      onSelectFilter(current.filterCategory)
      const el = document.getElementById('products')
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <section
      id="hero"
      aria-label="Featured Collection Hero"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative w-full overflow-hidden bg-[#F5ECE0] border-b border-[#B88A3B]/25"
    >
      {/* Mobile-first stacked layout (< 640px): crisp photo top + warm sunlit cream text block below */}
      <div className="sm:hidden">
        <div className="relative h-[220px] w-full overflow-hidden bg-[#EFE4D3]">
          <Image
            src={current.image || '/images/hero-banner-sticks.jpg'}
            alt={current.headline}
            width={640}
            height={220}
            className="w-full h-full object-cover object-left"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#F7EFE2] to-transparent"
          />
        </div>

        <div className="px-4 pt-3 pb-7 text-center bg-gradient-to-b from-[#F7EFE2] to-[#FAF6EE]">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 border border-[#8C6239]/55 rounded-sm bg-[#FFFDF9]/80 text-[#3E220D] shadow-[0_1px_0_rgba(140,98,57,0.12)]">
            <FloralOrnament className="text-[#A06B2E]" />
            <span className="text-[11px] font-semibold tracking-[0.22em] uppercase">
              {current.badge}
            </span>
            <FloralOrnament className="text-[#A06B2E]" />
          </div>

          <h1
            className="mt-3.5 text-3xl font-bold italic text-[#3B210B] tracking-tight leading-[1.12]"
            style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
          >
            {current.headline}
          </h1>

          <div className="mt-3 flex items-center justify-center gap-2.5 max-w-xs mx-auto">
            <FloralOrnament className="text-[#9E6822]" />
            <span className="h-px flex-1 bg-[#8C6239]/40" />
            <p className="text-xs font-medium text-[#5A3A1E] px-1 shrink-0 max-w-[230px] leading-snug">
              {current.subtext}
            </p>
            <span className="h-px flex-1 bg-[#8C6239]/40" />
            <FloralOrnament className="text-[#9E6822]" />
          </div>

          <div className="mt-4 flex items-center justify-center gap-3">
            {current.filterCategory && onSelectFilter ? (
              <button
                type="button"
                onClick={handleCtaClick}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-sm bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] text-xs font-semibold tracking-[0.14em] uppercase transition-colors border border-[#B88A3B]/45"
              >
                <span>{current.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#D4A853]" />
              </button>
            ) : current.ctaHref ? (
              <Link
                href={current.ctaHref}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-sm bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] text-xs font-semibold tracking-[0.14em] uppercase transition-colors border border-[#B88A3B]/45"
              >
                <span>{current.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#D4A853]" />
              </Link>
            ) : null}
          </div>

          {count > 1 && (
            <div className="mt-4 flex items-center justify-center gap-2">
              {slides.map((s, idx) => (
                <button
                  key={s.badge + idx}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Show slide ${idx + 1}: ${s.badge}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === safeIndex
                      ? 'w-6 bg-[#5E121B]'
                      : 'w-1.5 bg-[#8C6239]/35 hover:bg-[#8C6239]/60'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Tablet & Desktop full-bleed horizontal hero (>= 640px), matching Nirmalaya 1920x600 banner */}
      <div
        className={`hidden sm:flex relative w-full items-center ${
          compact
            ? 'min-h-[290px] md:min-h-[340px] lg:min-h-[380px]'
            : 'min-h-[340px] md:min-h-[410px] lg:min-h-[470px] xl:min-h-[510px]'
        }`}
      >
        <Image
          src={current.image || '/images/hero-banner-sticks.jpg'}
          alt={current.headline}
          width={1920}
          height={1080}
          className="absolute inset-0 w-full h-full object-cover object-[18%_55%] lg:object-left select-none"
        />

        {/* Subtle sunlit warm-cream radial/linear wash on the right half so text stays ultra-crisp */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-transparent via-[#F7EFE2]/25 via-[52%] to-[#FAF4E9]/88 pointer-events-none"
        />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-6 lg:px-12 py-10 flex justify-end">
          <div className="w-[54%] md:w-[50%] lg:w-[46%] flex flex-col items-center text-center">
            {/* Chamfered-style framed category pill */}
            <div className="relative inline-flex items-center gap-2.5 px-5 py-1.5 border border-[#8C6239]/65 bg-[#FFFDF9]/75 backdrop-blur-[2px] text-[#3B210B]">
              <span
                aria-hidden="true"
                className="absolute -top-1 -left-1 w-2 h-2 border-t border-l border-[#8C6239]"
              />
              <span
                aria-hidden="true"
                className="absolute -top-1 -right-1 w-2 h-2 border-t border-r border-[#8C6239]"
              />
              <span
                aria-hidden="true"
                className="absolute -bottom-1 -left-1 w-2 h-2 border-b border-l border-[#8C6239]"
              />
              <span
                aria-hidden="true"
                className="absolute -bottom-1 -right-1 w-2 h-2 border-b border-r border-[#8C6239]"
              />
              <FloralOrnament className="text-[#9E6822]" />
              <span className="text-xs lg:text-[13px] font-semibold tracking-[0.26em] uppercase">
                {current.badge}
              </span>
              <FloralOrnament className="text-[#9E6822]" />
            </div>

            {/* Italic serif editorial headline */}
            <h1
              key={current.headline}
              className="mt-4 lg:mt-5 text-3xl md:text-4xl lg:text-5xl xl:text-[52px] font-bold italic text-[#3B210B] tracking-tight leading-[1.1] animate-fade-in"
              style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
            >
              {current.headline}
            </h1>

            {/* Ornamental divider flanking subtext */}
            <div className="mt-4 w-full max-w-md flex items-center justify-center gap-3">
              <FloralOrnament className="text-[#9E6822]" />
              <span className="h-px flex-1 bg-[#8C6239]/55" />
              <p className="text-xs md:text-sm font-medium text-[#4D2E15] tracking-wide whitespace-nowrap">
                {current.subtext}
              </p>
              <span className="h-px flex-1 bg-[#8C6239]/55" />
              <FloralOrnament className="text-[#9E6822]" />
            </div>

            {/* Action button */}
            <div className="mt-5 lg:mt-6">
              {current.filterCategory && onSelectFilter ? (
                <button
                  type="button"
                  onClick={handleCtaClick}
                  className="inline-flex items-center gap-2.5 px-6 py-2.5 bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] text-xs font-semibold tracking-[0.16em] uppercase transition-all border border-[#B88A3B]/50 shadow-sm hover:shadow-md cursor-pointer"
                >
                  <span>{current.ctaLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#D4A853]" />
                </button>
              ) : current.ctaHref ? (
                <Link
                  href={current.ctaHref}
                  className="inline-flex items-center gap-2.5 px-6 py-2.5 bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] text-xs font-semibold tracking-[0.16em] uppercase transition-all border border-[#B88A3B]/50 shadow-sm hover:shadow-md"
                >
                  <span>{current.ctaLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#D4A853]" />
                </Link>
              ) : null}
            </div>
          </div>
        </div>

        {/* Subtle slideshow arrows + dot indicators when multiple slides exist */}
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous hero slide"
              className="absolute left-3 lg:left-5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/75 hover:bg-white text-[#3B210B] border border-[#8C6239]/25 flex items-center justify-center shadow-xs transition-all cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next hero slide"
              className="absolute right-3 lg:right-5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/75 hover:bg-white text-[#3B210B] border border-[#8C6239]/25 flex items-center justify-center shadow-xs transition-all cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="absolute bottom-3.5 right-6 lg:right-12 z-20 flex items-center gap-2">
              {slides.map((s, idx) => (
                <button
                  key={s.badge + idx}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Show slide ${idx + 1}: ${s.badge}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === safeIndex
                      ? 'w-7 bg-[#5E121B]'
                      : 'w-2 bg-[#8C6239]/35 hover:bg-[#8C6239]/60'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  )
}
