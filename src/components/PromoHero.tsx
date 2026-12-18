'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { ProductImage } from '@/components/ProductImage'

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

  if (!current) return null

  const images = current.images.slice(0, 4)
  const backdropSrc = images[0]?.src || '/images/hero-banner-sticks.jpg'

  return (
    <section
      id={id}
      aria-label={ariaLabel}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative isolate w-full overflow-hidden border-b border-[#C8A96F]/35 bg-[#F3E5CF]"
    >
      {/* Warm photographic ambience pulled from the slide's own product photo */}
      <div key={`promo-bg-${safeIndex}`} aria-hidden="true" className="promo-hero-enter absolute inset-0 -z-10">
        <Image
          src={backdropSrc}
          alt=""
          fill
          sizes="100vw"
          className="scale-110 object-cover object-center opacity-30 blur-2xl saturate-125"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#F8F0E3] via-[#F5E9D6]/90 to-[#F1DFC4]/75" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_42%,rgba(255,251,243,0.7),transparent_52%)]" />
        <div className="absolute -left-24 top-1/2 h-72 w-72 -translate-y-1/2 rounded-full bg-[#FFF8EC]/55 blur-3xl" />
      </div>

      <div className="relative mx-auto w-full max-w-[1440px]">
        <div className="grid lg:min-h-[500px] lg:grid-cols-[minmax(0,46%)_minmax(0,54%)] xl:min-h-[520px]">
          {/* Editorial copy */}
          <div
            key={`promo-copy-${safeIndex}`}
            className="promo-hero-enter relative z-10 flex flex-col items-center justify-center px-5 pb-5 pt-8 text-center sm:px-10 sm:pb-7 sm:pt-10 lg:px-8 lg:py-10 xl:px-12"
          >
            {backLink && (
              <Link
                href={backLink.href}
                className="mb-4 inline-flex items-center gap-1.5 self-start text-xs font-semibold text-[#6B4528] transition-colors hover:text-[#2F1808] lg:self-center sm:text-sm"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>{backLink.label}</span>
              </Link>
            )}

            <div className="inline-flex items-center gap-2.5 rounded-lg border border-[#9A7A52]/60 bg-[#FFFBF3]/85 px-4 py-2 text-[#3D2410] shadow-[0_1px_0_rgba(255,255,255,0.8)_inset] backdrop-blur-sm sm:gap-3 sm:px-6">
              <Ornament className="text-[#A47A45]" />
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.22em] sm:text-xs sm:tracking-[0.26em]">
                {current.badge}
              </span>
              <Ornament className="text-[#A47A45]" />
            </div>

            <h1
              className="mt-4 max-w-[560px] text-balance text-[32px] font-semibold leading-[1.08] tracking-[-0.01em] text-[#3A2110] sm:mt-5 sm:text-[44px] lg:text-[44px] xl:text-[54px]"
              style={{ fontFamily: 'var(--font-playfair), Georgia, "Times New Roman", serif' }}
            >
              {current.headline}
            </h1>

            <div className="mt-4 flex w-full max-w-[540px] items-center justify-center gap-2.5 sm:gap-3">
              <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#8A6844]/65" />
              <Ornament className="hidden text-[#A47A45] sm:block" />
              <p className="max-w-[440px] text-pretty text-[13px] font-medium leading-snug text-[#4A3120] sm:text-[15px]">
                {current.subtext}
              </p>
              <Ornament className="hidden text-[#A47A45] sm:block" />
              <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#8A6844]/65" />
            </div>

            {current.highlights && current.highlights.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] font-semibold tracking-wide text-[#64482E] sm:text-xs">
                {current.highlights.map((item, idx) => (
                  <span key={`${item}-${idx}`} className="inline-flex items-center gap-2.5">
                    {idx > 0 && <span className="text-[#A47A45]/70">|</span>}
                    <span>{item}</span>
                  </span>
                ))}
              </div>
            )}

            <div className="mt-5 sm:mt-6">
              <Link
                href={current.ctaHref}
                className="group inline-flex items-center rounded-xl border border-[#B8966A]/70 bg-[#FFF9EF]/75 p-1.5 shadow-[0_14px_30px_-16px_rgba(74,42,18,0.65)] transition-transform duration-200 hover:-translate-y-0.5"
              >
                <span className="inline-flex items-center gap-2.5 rounded-lg bg-[#5B3524] px-6 py-2.5 text-[13px] font-semibold tracking-[0.02em] text-[#FFF7E8] transition-colors group-hover:bg-[#432516] sm:px-8 sm:py-3 sm:text-[15px]">
                  <Ornament className="text-[#E7C686]" />
                  <span>{current.ctaLabel}</span>
                  <ArrowRight className="h-4 w-4 text-[#E9C989] transition-transform duration-200 group-hover:translate-x-1" />
                </span>
              </Link>
            </div>
          </div>

          {/* Product collage — built entirely from the store's own product photos */}
          <div
            key={`promo-gallery-${safeIndex}`}
            className="promo-hero-enter relative z-0 flex items-center justify-center px-4 pb-10 pt-2 sm:px-8 sm:pb-12 lg:px-4 lg:py-6 xl:pr-14"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 h-[78%] w-[82%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#E4CBA5]/45 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-6 top-7 hidden h-24 w-24 rounded-full border border-[#B9915E]/30 lg:block"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-8 left-6 hidden h-16 w-16 rounded-full border border-[#B9915E]/30 lg:block"
            />

            <div className="relative grid w-full max-w-[380px] grid-cols-2 items-center gap-3 sm:max-w-[520px] sm:gap-4 lg:max-w-[430px] lg:gap-4 xl:max-w-[470px] xl:gap-5">
              {images.map((img, idx) => {
                const offsetClass =
                  idx === 0
                    ? '-translate-y-1 sm:-translate-y-2'
                    : idx === 1
                      ? 'translate-y-2 sm:translate-y-4'
                      : idx === 2
                        ? 'translate-y-2 sm:translate-y-4'
                        : 'translate-y-5 sm:translate-y-7'
                return (
                  <div
                    key={`${img.src}-${idx}`}
                    className={`relative aspect-square overflow-hidden rounded-[20px] border-[3px] border-[#FFF8EC] bg-[#EFE0C8] shadow-[0_24px_48px_-22px_rgba(61,36,16,0.6)] sm:rounded-[24px] ${offsetClass}`}
                  >
                    <ProductImage
                      src={img.src}
                      alt={img.alt}
                      sizes="(max-width: 640px) 44vw, (max-width: 1024px) 24vw, 235px"
                      priority={idx < 2}
                    />
                  </div>
                )
              })}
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
            className="absolute left-3 top-1/2 z-30 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#B8966A]/50 bg-[#FFFBF3]/85 text-[#4A2C18] shadow-sm backdrop-blur-sm transition-colors hover:bg-white sm:flex lg:left-5"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next hero slide"
            className="absolute right-3 top-1/2 z-30 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#B8966A]/50 bg-[#FFFBF3]/85 text-[#4A2C18] shadow-sm backdrop-blur-sm transition-colors hover:bg-white sm:flex lg:right-5"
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
                    ? 'w-7 bg-[#5B3524]'
                    : 'w-2 bg-[#5B3524]/30 hover:bg-[#5B3524]/55'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}
