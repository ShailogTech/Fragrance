'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft, ArrowRight } from 'lucide-react'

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

// Shared, silent brand film used as the background of every hero banner.
const HERO_VIDEO_SRC = '/videos/shri-hero.mp4'
const HERO_VIDEO_POSTER = '/images/shri-hero-poster.jpg'

const SLIDE_INTERVAL_MS = 6000
const SLIDE_EXIT_CLEAR_MS = 720

type SlideDirection = 'next' | 'prev'

interface PromoHeroProps {
  slides: PromoHeroSlide[]
  backLink?: { href: string; label: string }
  id?: string
  ariaLabel?: string
}

interface OutgoingSlide {
  slide: PromoHeroSlide
  direction: SlideDirection
  id: number
}

const COPY_CLASS_NAME =
  'relative flex w-full max-w-[620px] flex-col items-start justify-center px-5 py-12 text-left sm:px-10 sm:py-14 lg:ml-10 lg:px-6 lg:py-16 xl:ml-14 xl:px-8'

function SlideCopy({
  slide,
  backLink,
  animationClassName = '',
  focusable = true,
  headingAsDiv = false,
}: {
  slide: PromoHeroSlide
  backLink?: { href: string; label: string }
  animationClassName?: string
  focusable?: boolean
  headingAsDiv?: boolean
}) {
  const linkTabIndex = focusable ? undefined : -1
  const HeadingTag = headingAsDiv ? 'div' : 'h1'

  return (
    <div
      className={`${COPY_CLASS_NAME} ${animationClassName}`}
      aria-hidden={focusable && !headingAsDiv ? undefined : true}
    >
      {backLink && (
        <Link
          href={backLink.href}
          tabIndex={linkTabIndex}
          className="mb-5 inline-flex items-center gap-2 self-center text-xs font-semibold tracking-[0.08em] text-[#F3D58A] transition-colors hover:text-white sm:text-sm lg:self-start"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{backLink.label}</span>
        </Link>
      )}

      <HeadingTag
        className="mt-0 max-w-[560px] text-balance text-[32px] font-semibold leading-[1.12] text-[#FFF8EC] drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] sm:text-[40px] sm:leading-[1.08] lg:text-[44px] xl:text-[48px]"
        style={{ fontFamily: 'var(--font-playfair), Georgia, "Times New Roman", serif' }}
      >
        {slide.headline}
      </HeadingTag>

      <p className="mt-4 max-w-[500px] border-l border-[#E5C16C]/45 pl-4 text-pretty text-[14px] font-medium leading-[1.55] text-white/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)] sm:text-[15px]">
        {slide.subtext}
      </p>

      {slide.highlights && slide.highlights.length > 0 && (
        <div className="mt-4 hidden flex-wrap items-center justify-start gap-2 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#F3D58A] sm:flex sm:text-xs">
          {slide.highlights.map((item) => (
            <span
              key={item}
              className="inline-flex items-center rounded-full border border-white/20 bg-black/35 px-3 py-1.5"
            >
              {item}
            </span>
          ))}
        </div>
      )}

      <div className="mt-7 sm:mt-8">
        <Link
          href={slide.ctaHref}
          tabIndex={linkTabIndex}
          className="group inline-flex min-h-12 items-center justify-center rounded-lg border border-[#F3EAD8]/70 bg-[#F3EAD8] px-7 py-3 text-[13px] font-bold uppercase tracking-[0.08em] text-[#2A2018] shadow-[0_12px_28px_-12px_rgba(0,0,0,0.75)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-white sm:px-8 sm:py-3.5 sm:text-[14px]"
        >
          <span>{slide.ctaLabel}</span>
          <ArrowRight className="ml-3 h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
        </Link>
      </div>
    </div>
  )
}

/**
 * Nirmalaya-inspired full-bleed promotional hero.
 * Composes a shared silent brand film with an auto-playing text slideshow:
 * each slide's editorial copy glides horizontally in and out, with working
 * arrows, dots, swipe gestures and keyboard controls.
 */
export function PromoHero({
  slides,
  backLink,
  id,
  ariaLabel = 'Featured collection hero',
}: PromoHeroProps) {
  const count = slides.length
  const [activeIndex, setActiveIndex] = useState(0)
  const [direction, setDirection] = useState<SlideDirection>('next')
  const [transitionId, setTransitionId] = useState(0)
  const [outgoing, setOutgoing] = useState<OutgoingSlide | null>(null)
  const [held, setHeld] = useState(false)
  const touchStartX = useRef<number | null>(null)
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const transitionRef = useRef(0)
  const suppressClickUntilRef = useRef(0)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [videoReady, setVideoReady] = useState(false)

  const safeIndex = count > 0 ? ((activeIndex % count) + count) % count : 0
  const current = slides[safeIndex] ?? slides[0]

  const showSlide = useCallback(
    (rawNextIndex: number, nextDirection: SlideDirection) => {
      if (count <= 1) return
      const currentIndex = ((activeIndex % count) + count) % count
      const nextIndex = ((rawNextIndex % count) + count) % count
      if (nextIndex === currentIndex) return

      const outgoingSlide = slides[currentIndex]
      const nextTransitionId = ++transitionRef.current

      if (outgoingSlide) {
        setOutgoing({ slide: outgoingSlide, direction: nextDirection, id: nextTransitionId })
      }
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current)
      exitTimerRef.current = setTimeout(() => {
        setOutgoing(null)
        exitTimerRef.current = null
      }, SLIDE_EXIT_CLEAR_MS)

      setDirection(nextDirection)
      setTransitionId(nextTransitionId)
      setActiveIndex(nextIndex)
    },
    [activeIndex, count, slides]
  )

  const goNext = useCallback(() => {
    showSlide(safeIndex + 1, 'next')
  }, [safeIndex, showSlide])

  const goPrev = useCallback(() => {
    showSlide(safeIndex - 1, 'prev')
  }, [safeIndex, showSlide])

  const goTo = useCallback(
    (index: number) => {
      showSlide(index, index > safeIndex ? 'next' : 'prev')
    },
    [safeIndex, showSlide]
  )

  // Auto-advance the text slideshow. The timer restarts after every slide
  // change and pauses only while a touch gesture is in progress.
  useEffect(() => {
    if (count <= 1 || held) return
    const timer = setTimeout(() => {
      showSlide(safeIndex + 1, 'next')
    }, SLIDE_INTERVAL_MS)
    return () => clearTimeout(timer)
  }, [count, held, safeIndex, showSlide])

  useEffect(() => {
    return () => {
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current)
    }
  }, [])

  // Defer heavy hero video download until after initial paint/LCP so the
  // lightweight poster image renders immediately.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
      cancelIdleCallback?: (id: number) => void
    }
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(() => setVideoReady(true), { timeout: 1200 })
      return () => win.cancelIdleCallback?.(id)
    }
    const id = window.setTimeout(() => setVideoReady(true), 600)
    return () => window.clearTimeout(id)
  }, [])

  // The film has no audio track; keep it muted and start playback reliably on
  // every browser, while respecting reduced-motion preferences.
  useEffect(() => {
    if (!videoReady) return
    const video = videoRef.current
    if (!video) return
    video.muted = true
    const playPromise = video.play()
    if (playPromise) playPromise.catch(() => {})
  }, [videoReady])

  if (!current) return null

  return (
    <section
      id={id}
      aria-label={ariaLabel}
      aria-roledescription="carousel"
      onKeyDown={(event) => {
        if (count <= 1) return
        if (event.key === 'ArrowLeft') {
          event.preventDefault()
          goPrev()
        } else if (event.key === 'ArrowRight') {
          event.preventDefault()
          goNext()
        }
      }}
      onTouchStart={(event) => {
        touchStartX.current = event.touches[0]?.clientX ?? null
        suppressClickUntilRef.current = 0
        setHeld(true)
      }}
      onTouchEnd={(event) => {
        if (touchStartX.current !== null) {
          const endX = event.changedTouches[0]?.clientX
          if (typeof endX === 'number') {
            const distance = endX - touchStartX.current
            if (Math.abs(distance) >= 50) {
              // Swallow the synthetic click the browser fires after a swipe so
              // dragging across a CTA changes slides instead of navigating.
              suppressClickUntilRef.current = Date.now() + 600
              if (distance > 0) goPrev()
              else goNext()
            }
          }
        }
        touchStartX.current = null
        setHeld(false)
      }}
      onTouchCancel={() => {
        touchStartX.current = null
        setHeld(false)
      }}
      onClickCapture={(event) => {
        if (Date.now() < suppressClickUntilRef.current) {
          event.preventDefault()
          event.stopPropagation()
          suppressClickUntilRef.current = 0
        }
      }}
      className="promo-hero relative isolate w-full [touch-action:pan-y_pinch-zoom] overflow-hidden border-b border-black/20 bg-[#24110E]"
    >
      {/* Full-bleed, silent product film shared across every hero */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden bg-[#24110E]">
        <Image
          src={HERO_VIDEO_POSTER}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
        {videoReady && (
          <video
            ref={videoRef}
            className="absolute inset-0 h-full w-full object-cover object-center"
            src={HERO_VIDEO_SRC}
            poster={HERO_VIDEO_POSTER}
            autoPlay
            muted
            loop
            playsInline
            preload="none"
            disablePictureInPicture
            tabIndex={-1}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#1C0908]/90 via-[#1C0908]/55 to-[#1C0908]/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/20" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_50%,transparent_25%,rgba(0,0,0,0.16)_100%)]" />
      </div>

      <div className="relative mx-auto w-full max-w-[1440px]">
        <div className="relative grid min-h-[440px] grid-cols-1 overflow-hidden sm:min-h-[480px] lg:min-h-[520px] xl:min-h-[560px]">
          {/* Invisible sizers keep the hero height stable across slides */}
          {slides.map((slide, idx) => (
            <div
              key={`promo-sizer-${idx}-${slide.headline}`}
              aria-hidden="true"
              className="invisible col-start-1 row-start-1 flex items-center"
            >
              <SlideCopy slide={slide} backLink={backLink} focusable={false} headingAsDiv />
            </div>
          ))}

          {/* Outgoing copy slides out while the active copy slides in */}
          {outgoing && (
            <div
              key={`promo-copy-out-${outgoing.id}`}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 flex items-center overflow-hidden"
            >
              <SlideCopy
                slide={outgoing.slide}
                backLink={backLink}
                focusable={false}
                animationClassName={`promo-hero-exit-${outgoing.direction}`}
              />
            </div>
          )}

          <div className="relative z-10 col-start-1 row-start-1 flex items-center">
            <SlideCopy
              key={`promo-copy-${safeIndex}-${transitionId}`}
              slide={current}
              backLink={backLink}
              animationClassName={`promo-hero-enter-${direction}`}
            />
          </div>
        </div>
      </div>

      {count > 1 && (
        <>
          <div
            className="absolute inset-x-0 bottom-2 z-30 flex items-center justify-center gap-0.5 sm:justify-end sm:pr-8 lg:bottom-3 lg:pr-12"
            role="group"
            aria-label="Hero slide controls"
          >
            {slides.map((slide, idx) => (
              <button
                key={`${slide.badge}-${idx}`}
                type="button"
                onClick={() => goTo(idx)}
                aria-label={`Show slide ${idx + 1} of ${count}: ${slide.headline}`}
                aria-current={idx === safeIndex ? 'true' : 'false'}
                className="group flex h-8 min-w-7 items-center justify-center px-1.5 focus-visible:outline-none"
              >
                <span
                  aria-hidden="true"
                  className={`block h-2 rounded-full transition-all duration-300 group-focus-visible:ring-2 group-focus-visible:ring-[#F3D58A] group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-[#24110E] ${
                    idx === safeIndex
                      ? 'w-7 bg-[#E5C16C]'
                      : 'w-2 bg-[#FFF8EC]/35 group-hover:bg-[#FFF8EC]/70'
                  }`}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
