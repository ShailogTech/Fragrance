'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'

export interface PromoHeroImage {
  src: string
  alt: string
}

export interface PromoHeroSlide {
  badge: string
  headline: string
  subtext: string
  highlights?: string[]
  ctaLabel: string
  ctaHref: string
  images: PromoHeroImage[]
}

// Keep in sync with images.deviceSizes in next.config.mjs so preload URLs are valid.
const HERO_PRELOAD_WIDTHS = [320, 420, 640, 768, 1024, 1280, 1536, 1920, 2560, 3840] as const

interface PromoHeroProps {
  slides: PromoHeroSlide[]
  backLink?: { href: string; label: string }
  id?: string
  ariaLabel?: string
}

function Ornament({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
      className={`h-3.5 w-3.5 shrink-0 ${className}`}
    >
      <path
        d="M9 1.25 10.8 6.7 16.75 9 10.8 11.3 9 16.75 7.2 11.3 1.25 9 7.2 6.7Z"
        fill="currentColor"
      />
      <circle cx="9" cy="9" r="1.5" fill="#FFF8EC" />
    </svg>
  )
}

/**
 * Nirmalaya-inspired full-bleed promotional hero.
 * Composes the store's own square product photographs into a warm, editorial
 * banner with an ornamental badge, serif headline, highlights and CTA.
 */
export function PromoHero({
  slides,
  backLink,
  id,
  ariaLabel = 'Featured collection hero',
}: PromoHeroProps) {
  const count = slides.length
  const [activeIndex, setActiveIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const touchStartX = useRef<number | null>(null)

  const safeIndex = count > 0 ? activeIndex % count : 0
  const current = slides[safeIndex] ?? slides[0]

  const goNext = useCallback(() => {
    if (count > 1) setActiveIndex((prev) => (prev + 1) % count)
  }, [count])

  const goPrev = useCallback(() => {
    if (count > 1) setActiveIndex((prev) => (prev - 1 + count) % count)
  }, [count])

  useEffect(() => {
    if (count <= 1 || paused) return
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count)
    }, 6000)
    return () => clearInterval(timer)
  }, [count, paused])

  // Warm only the next slide's backdrop through Next's image optimizer.
  // Preloading every raw slide asset up front pulled multi-MB originals on mobile.
  useEffect(() => {
    if (count <= 1) return
    const nextSrc = slides[(safeIndex + 1) % count]?.images[0]?.src
    if (!nextSrc) return
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 3) : 1
    const needed = Math.ceil((window.innerWidth || 390) * dpr)
    const width = HERO_PRELOAD_WIDTHS.find((w) => w >= needed) ?? 3840
    const preload = new window.Image()
    preload.decoding = 'async'
    preload.src = `/_next/image?url=${encodeURIComponent(nextSrc)}&w=${width}&q=85`
  }, [count, safeIndex, slides])

  if (!current) return null

  const images = current.images.slice(0, 4)
  const backdropSrc = images[0]?.src || '/images/hero-banner-sticks.jpg'

  return (
    <section
      id={id}
      aria-label={ariaLabel}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(event) => {
        touchStartX.current = event.touches[0]?.clientX ?? null
        setPaused(true)
      }}
      onTouchEnd={(event) => {
        if (touchStartX.current === null) return
        const endX = event.changedTouches[0]?.clientX
        if (typeof endX === 'number') {
          const distance = endX - touchStartX.current
          if (Math.abs(distance) >= 50) {
            if (distance > 0) goPrev()
            else goNext()
          }
        }
        touchStartX.current = null
        setPaused(false)
      }}
      className="relative isolate w-full overflow-hidden border-b border-black/10 bg-[#F3E7D3]"
    >
      {/* Full-bleed active product image */}
      <div key={`promo-bg-${safeIndex}`} aria-hidden="true" className="promo-hero-enter absolute inset-0 -z-10">
        <Image
          src={backdropSrc}
          alt=""
          fill
          sizes="100vw"
          priority={safeIndex === 0}
          loading={safeIndex === 0 ? 'eager' : 'eager'}
          quality={85}
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/25 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/10" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_50%,transparent_25%,rgba(0,0,0,0.12)_100%)]" />
      </div>

      <div className="relative mx-auto w-full max-w-[1440px]">
        <div className="flex min-h-[440px] items-center sm:min-h-[480px] lg:min-h-[520px] xl:min-h-[560px]">
          {/* Editorial copy */}
          <div
            key={`promo-copy-${safeIndex}`}
            className="promo-hero-enter relative z-10 flex w-full max-w-[620px] flex-col items-start justify-center px-5 py-12 text-left sm:px-10 sm:py-14 lg:ml-10 lg:px-6 lg:py-16 xl:ml-14 xl:px-8"
          >
            {backLink && (
              <Link
                href={backLink.href}
                className="mb-5 inline-flex items-center gap-2 self-center text-xs font-semibold tracking-[0.08em] text-[#F3D58A] transition-colors hover:text-white sm:text-sm lg:self-start"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>{backLink.label}</span>
              </Link>
            )}

            <h1
              className="mt-0 max-w-[560px] text-balance text-[32px] font-semibold leading-[1.12] text-[#FFF8EC] drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] sm:text-[40px] sm:leading-[1.08] lg:text-[44px] xl:text-[48px]"
              style={{ fontFamily: 'var(--font-playfair), Georgia, "Times New Roman", serif' }}
            >
              {current.headline}
            </h1>

            <p className="mt-4 max-w-[500px] border-l border-[#E5C16C]/45 pl-4 text-pretty text-[14px] font-medium leading-[1.55] text-white/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)] sm:text-[15px]">
              {current.subtext}
            </p>

            {current.highlights && current.highlights.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center justify-start gap-2 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#F3D58A] sm:text-xs">
                {current.highlights.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center rounded-full border border-white/20 bg-black/30 px-3 py-1.5 backdrop-blur-sm"
                  >
                    {item}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-7 sm:mt-8">
              <Link
                href={current.ctaHref}
                className="group inline-flex min-h-12 items-center justify-center rounded-lg border border-[#F3EAD8]/70 bg-[#F3EAD8] px-7 py-3 text-[13px] font-bold uppercase tracking-[0.08em] text-[#2A2018] shadow-[0_12px_28px_-12px_rgba(0,0,0,0.75)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-white sm:px-8 sm:py-3.5 sm:text-[14px]"
              >
                <span>{current.ctaLabel}</span>
                <ArrowRight className="ml-3 h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {count > 1 && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous hero slide"
            className="absolute left-3 top-1/2 z-30 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/50 bg-black/65 text-white shadow-sm backdrop-blur-sm transition-colors hover:bg-black/85 sm:flex lg:left-5"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next hero slide"
            className="absolute right-3 top-1/2 z-30 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/50 bg-black/65 text-white shadow-sm backdrop-blur-sm transition-colors hover:bg-black/85 sm:flex lg:right-5"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          <div className="absolute inset-x-0 bottom-3 z-30 flex items-center justify-center gap-2 sm:justify-end sm:pr-10 lg:bottom-4 lg:pr-14">
            {slides.map((slide, idx) => (
              <button
                key={`${slide.badge}-${idx}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Show slide ${idx + 1}: ${slide.badge}`}
                aria-current={idx === safeIndex}
                className={`h-2 rounded-full transition-all duration-300 ${
                  idx === safeIndex
                    ? 'w-7 bg-[#E5C16C]' 
                    : 'w-2 bg-[#FFF8EC]/35 hover:bg-[#FFF8EC]/70'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}
