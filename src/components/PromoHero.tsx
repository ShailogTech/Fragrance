'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import Image from 'next/image'
import Link from '@/components/ShopLink'
import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react'
import {
  HERO_VIDEO_POSTER,
  HERO_VIDEO_SRC,
  type HeroConfig,
  type HeroTextAlign,
  type HeroTextPosition,
  type PromoHeroImage,
  type PromoHeroSlide,
} from '@/lib/hero-shared'

export type { PromoHeroImage, PromoHeroSlide } from '@/lib/hero-shared'
export type HeroViewportMode = 'auto' | 'desktop' | 'tablet' | 'mobile'

const SLIDE_INTERVAL_MS = 6000
const SLIDE_EXIT_CLEAR_MS = 720

type SlideDirection = 'next' | 'prev'
type ViewportMode = HeroViewportMode

interface PromoHeroProps {
  slides: PromoHeroSlide[]
  backLink?: { href: string; label: string }
  id?: string
  ariaLabel?: string
  /** Managed homepage configuration. Omit for the legacy fixed-video heroes. */
  hero?: HeroConfig | null
  /** Admin live preview: jump the carousel to the slide currently being edited. */
  focusSlideId?: string
  /** Admin live preview: force desktop/tablet/mobile layout inside a small frame. */
  viewportMode?: ViewportMode
  /** Admin live preview: disable CTA navigation so clicks stay inside the editor. */
  disableNavigation?: boolean
  /** Admin live preview: keep the carousel on the focused slide. */
  autoPlay?: boolean
}

interface OutgoingSlide {
  slide: PromoHeroSlide
  direction: SlideDirection
  id: number
}

// ====== LEGACY (non-managed pages) ======

const COPY_CLASS_NAME =
  'relative flex w-full max-w-[620px] flex-col items-start justify-center px-5 py-12 text-left sm:px-10 sm:py-14 lg:ml-10 lg:px-6 lg:py-16 xl:ml-14 xl:px-8'

function LegacySlideCopy({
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

// ====== MANAGED HOMEPAGE HERO (admin-controlled) ======

function managedCopyLayout(align: HeroTextAlign, position: HeroTextPosition, viewport: ViewportMode) {
  const alignment =
    align === 'center' ? 'items-center text-center' : align === 'right' ? 'items-end text-right' : 'items-start text-left'
  let spacing: string
  if (viewport === 'mobile') {
    spacing =
      position === 'center'
        ? 'mx-auto px-5 py-12'
        : position === 'right'
          ? 'ml-auto mr-0 px-5 py-12'
          : 'mr-auto ml-0 px-5 py-12'
  } else if (viewport === 'tablet') {
    spacing =
      position === 'center'
        ? 'mx-auto px-10 py-14'
        : position === 'right'
          ? 'ml-auto mr-0 px-10 py-14'
          : 'mr-auto ml-0 px-10 py-14'
  } else if (viewport === 'desktop') {
    spacing =
      position === 'center'
        ? 'mx-auto px-8 pt-16 pb-2'
        : position === 'right'
          ? 'ml-auto mr-14 px-8 py-16'
          : 'mr-auto ml-14 px-8 py-16'
  } else {
    spacing =
      position === 'center'
        ? 'mx-auto px-5 pt-12 pb-2 sm:px-10 sm:pt-14 sm:pb-2 lg:px-6 lg:pt-16 lg:pb-2 xl:px-8'
        : position === 'right'
          ? 'ml-auto mr-0 px-5 py-12 sm:px-10 sm:py-14 lg:mr-10 lg:px-6 lg:py-16 xl:mr-14 xl:px-8'
          : 'mr-auto ml-0 px-5 py-12 sm:px-10 sm:py-14 lg:ml-10 lg:px-6 lg:py-16 xl:ml-14 xl:px-8'
  }
  return `${alignment} ${spacing}`
}

function managedHeadingSize(viewport: ViewportMode) {
  if (viewport === 'mobile') return 'text-[32px] leading-[1.12]'
  if (viewport === 'tablet') return 'text-[40px] leading-[1.08]'
  if (viewport === 'desktop') return 'text-[48px] leading-[1.08]'
  return 'text-[32px] leading-[1.12] sm:text-[40px] sm:leading-[1.08] lg:text-[44px] xl:text-[48px]'
}

function managedBodySize(viewport: ViewportMode) {
  if (viewport === 'mobile') return 'text-[14px]'
  if (viewport === 'tablet' || viewport === 'desktop') return 'text-[15px]'
  return 'text-[14px] sm:text-[15px]'
}

function managedDescriptionSize(viewport: ViewportMode) {
  if (viewport === 'mobile') return 'text-[12.5px]'
  if (viewport === 'tablet' || viewport === 'desktop') return 'text-[13.5px]'
  return 'text-[12.5px] sm:text-[13.5px]'
}

function managedHighlightedSize(viewport: ViewportMode) {
  if (viewport === 'mobile') return 'text-[16px]'
  if (viewport === 'tablet' || viewport === 'desktop') return 'text-[20px]'
  return 'text-[16px] sm:text-[20px]'
}

function managedButtonSize(viewport: ViewportMode) {
  if (viewport === 'mobile') return 'min-h-12 px-7 py-3 text-[13px]'
  if (viewport === 'tablet' || viewport === 'desktop') return 'min-h-12 px-8 py-3.5 text-[14px]'
  return 'min-h-12 px-7 py-3 text-[13px] sm:px-8 sm:py-3.5 sm:text-[14px]'
}

function managedStageWrapperClasses(
  viewport: ViewportMode,
  position: HeroTextPosition,
  placeholder: boolean,
) {
  if (viewport === 'desktop') {
    if (position === 'center') {
      // Centred copy sits above the visual so the image never overlaps text.
      return 'pointer-events-none relative z-0 flex justify-center px-10 pt-2 pb-14'
    }
    return `pointer-events-none absolute inset-y-0 z-0 flex w-[46%] items-center p-10 xl:p-14 ${
      position === 'right' ? 'left-0 justify-start' : 'right-0 justify-end'
    }`
  }
  if (viewport === 'tablet') return `pointer-events-none ${placeholder ? 'invisible' : ''} px-10 pb-12`
  if (viewport === 'mobile') return `pointer-events-none ${placeholder ? 'invisible' : ''} px-5 pb-10`
  if (position === 'center') {
    // Centred copy sits above the visual on every viewport so the image never
    // overlaps the text.
    return 'pointer-events-none relative z-0 flex justify-center px-5 pt-2 pb-10 sm:px-10 sm:pb-12 lg:px-10 lg:pb-14'
  }
  return `pointer-events-none px-5 pb-10 sm:px-10 sm:pb-12 lg:absolute lg:inset-y-0 lg:z-0 lg:flex lg:w-[46%] lg:items-center lg:p-10 xl:p-14 ${
    position === 'right' ? 'lg:left-0 lg:justify-start' : 'lg:right-0 lg:justify-end'
  } ${placeholder ? 'invisible lg:visible' : ''}`
}

function managedStageBoxClasses(viewport: ViewportMode) {
  if (viewport === 'desktop') return 'relative aspect-[4/3] w-full max-w-[440px]'
  if (viewport === 'tablet') return 'relative mx-auto aspect-[16/10] w-full max-w-[560px]'
  if (viewport === 'mobile') return 'relative mx-auto aspect-[16/10] w-full max-w-[360px]'
  return 'relative mx-auto aspect-[16/10] w-full max-w-[360px] sm:max-w-[560px] lg:aspect-[4/3] lg:max-w-[440px]'
}

function managedMinHeight(viewport: ViewportMode) {
  if (viewport === 'mobile') return 'min-h-[440px]'
  if (viewport === 'tablet') return 'min-h-[480px]'
  if (viewport === 'desktop') return 'min-h-[560px]'
  return 'min-h-[440px] sm:min-h-[480px] lg:min-h-[520px] xl:min-h-[560px]'
}

function managedDotsPosition(viewport: ViewportMode) {
  if (viewport === 'mobile') return 'absolute inset-x-0 bottom-2 z-30 flex items-center justify-center gap-0.5'
  if (viewport === 'tablet') return 'absolute inset-x-0 bottom-2 z-30 flex items-center justify-end gap-0.5 pr-8'
  if (viewport === 'desktop') return 'absolute inset-x-0 bottom-3 z-30 flex items-center justify-end gap-0.5 pr-12'
  return 'absolute inset-x-0 bottom-2 z-30 flex items-center justify-center gap-0.5 sm:justify-end sm:pr-8 lg:bottom-3 lg:pr-12'
}

function ManagedAction({
  href,
  className,
  interactive,
  children,
}: {
  href: string
  className: string
  interactive: boolean
  children: React.ReactNode
}) {
  if (!interactive) {
    return (
      <span className={`${className} cursor-default`} aria-disabled="true">
        {children}
      </span>
    )
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  )
}

function primaryImage(slide: PromoHeroSlide): PromoHeroImage | undefined {
  return slide.images?.find((image) => image && typeof image.src === 'string' && image.src.length > 0)
}

function SlideMediaStage({
  slide,
  viewport,
  position,
  placeholder,
  priority,
}: {
  slide: PromoHeroSlide
  viewport: ViewportMode
  position: HeroTextPosition
  placeholder: boolean
  priority: boolean
}) {
  const image = primaryImage(slide)
  // Remember which exact URL failed instead of a boolean, so replacing the
  // image recovers automatically without a state-resetting effect.
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const desktopSrc = image?.src ?? ''
  const mobileSrc = image?.mobileSrc && image.mobileSrc !== desktopSrc ? image.mobileSrc : ''
  const altFallback = slide.headline || 'Hero slide image'

  if (!image || !desktopSrc) return null

  const boxClasses = managedStageBoxClasses(viewport)
  const wrapperClasses = managedStageWrapperClasses(viewport, position, placeholder)
  const frameClasses =
    'overflow-hidden rounded-2xl border border-white/15 bg-black/30 p-2 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.75)] backdrop-blur-[2px]'

  if (placeholder) {
    return (
      <div aria-hidden="true" className={wrapperClasses}>
        <div className={`${boxClasses} ${frameClasses}`} />
      </div>
    )
  }

  const fit = 'object-contain object-center'
  const imgAlt = image.alt || altFallback
  const quality = 85
  const handleImageError = (src: string) => setFailedSrc(src)
  const desktopFailed = failedSrc === desktopSrc
  const mobileFailed = failedSrc === mobileSrc
  const selectedSrc = mobileSrc || desktopSrc
  const selectedFailed = mobileSrc ? mobileFailed : desktopFailed

  let media: ReactNode
  if (viewport === 'mobile') {
    if (selectedFailed) return null
    media = (
      <Image
        src={selectedSrc}
        alt={imgAlt}
        fill
        sizes="(max-width: 767px) 92vw, 360px"
        quality={quality}
        priority={priority}
        onError={() => handleImageError(selectedSrc)}
        className={fit}
      />
    )
  } else if (viewport === 'tablet' || viewport === 'desktop') {
    if (desktopFailed) return null
    media = (
      <Image
        src={desktopSrc}
        alt={imgAlt}
        fill
        sizes={viewport === 'desktop' ? '440px' : '(max-width: 1023px) 560px, 440px'}
        quality={quality}
        priority={priority}
        onError={() => handleImageError(desktopSrc)}
        className={fit}
      />
    )
  } else if (mobileSrc && mobileFailed) {
    media = null
  } else if (!mobileSrc && desktopFailed) {
    media = null
  } else if (mobileSrc) {
    media = (
      <>
        {!desktopFailed && (
          <Image
            src={desktopSrc}
            alt={imgAlt}
            fill
            sizes="(min-width: 1024px) 440px, (min-width: 768px) 560px, 1px"
            quality={quality}
            priority={priority}
            onError={() => handleImageError(desktopSrc)}
            className={`hidden md:block ${fit}`}
          />
        )}
        <Image
          src={mobileSrc}
          alt={imgAlt}
          fill
          sizes="(max-width: 767px) 92vw, 1px"
          quality={quality}
          priority={priority}
          onError={() => handleImageError(mobileSrc)}
          className={`block md:hidden ${fit}`}
        />
      </>
    )
  } else {
    media = (
      <Image
        src={desktopSrc}
        alt={imgAlt}
        fill
        sizes="(min-width: 1024px) 440px, (min-width: 640px) 560px, 92vw"
        quality={quality}
        priority={priority}
        onError={() => handleImageError(desktopSrc)}
        className={fit}
      />
    )
  }

  return (
    <div aria-hidden="true" className={wrapperClasses}>
      <div className={`${boxClasses} ${frameClasses}`}>{media}</div>
    </div>
  )
}

function ManagedSlideCopy({
  slide,
  hero,
  backLink,
  viewport,
  interactive,
  headingAsDiv = false,
}: {
  slide: PromoHeroSlide
  hero: HeroConfig
  backLink?: { href: string; label: string }
  viewport: ViewportMode
  interactive: boolean
  headingAsDiv?: boolean
}) {
  const align = hero.textAlign
  const position = hero.textPosition
  const HeadingTag = headingAsDiv ? 'div' : 'h1'
  const justify =
    align === 'center' ? 'justify-center' : align === 'right' ? 'justify-end' : 'justify-start'
  const subtitleBorder =
    align === 'center' ? 'border-t pt-3' : align === 'right' ? 'border-r pr-4' : 'border-l pl-4'
  const highlightsVisibility =
    viewport === 'mobile'
      ? 'hidden'
      : viewport === 'auto'
        ? 'hidden sm:flex'
        : 'flex'
  const highlightsSize =
    viewport === 'mobile' ? '' : viewport === 'auto' ? 'sm:text-xs' : 'text-xs'
  const buttonSize = managedButtonSize(viewport)
  // Left/right copy shares the row with the media stage on desktop, so cap its
  // width to leave room for the visual and avoid any text/image overlap.
  const widthClasses =
    viewport === 'desktop'
      ? position === 'center'
        ? 'max-w-[700px]'
        : 'max-w-[calc(52%_-_3.5rem)]'
      : viewport === 'auto' && position !== 'center'
        ? 'max-w-[700px] lg:max-w-[calc(52%_-_2.5rem)] xl:max-w-[calc(52%_-_3.5rem)] 2xl:max-w-[600px]'
        : position === 'center'
          ? 'max-w-[700px]'
          : 'max-w-[620px]'

  return (
    <div
      className={`relative z-10 flex w-full flex-col justify-center ${widthClasses} ${managedCopyLayout(
        align,
        position,
        viewport,
      )}`}
    >
      {backLink &&
        (interactive ? (
          <Link
            href={backLink.href}
            className={`mb-5 inline-flex items-center gap-2 text-xs font-semibold tracking-[0.08em] text-[#F3D58A] transition-colors hover:text-white sm:text-sm ${
              align === 'center' ? 'self-center' : align === 'right' ? 'self-end' : 'self-start'
            }`}
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{backLink.label}</span>
          </Link>
        ) : (
          <span
            className={`mb-5 inline-flex items-center gap-2 text-xs font-semibold tracking-[0.08em] text-[#F3D58A] sm:text-sm ${
              align === 'center' ? 'self-center' : align === 'right' ? 'self-end' : 'self-start'
            }`}
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{backLink.label}</span>
          </span>
        ))}

      {slide.badge && (
        <p className="mb-3 inline-flex max-w-full items-center rounded-full border border-[#E5C16C]/45 bg-black/35 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F3D58A] drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)] sm:text-[11px]">
          {slide.badge}
        </p>
      )}

      <HeadingTag
        className={`mt-0 max-w-[560px] text-balance font-semibold text-[#FFF8EC] drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] ${managedHeadingSize(
          viewport,
        )}`}
        style={{ fontFamily: 'var(--font-playfair), Georgia, "Times New Roman", serif' }}
      >
        {slide.headline}
      </HeadingTag>

      {slide.highlightedText && (
        <p
          className={`mt-3 max-w-[520px] text-pretty font-semibold italic text-[#F3D58A] drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)] ${managedHighlightedSize(
            viewport,
          )}`}
          style={{ fontFamily: 'var(--font-playfair), Georgia, "Times New Roman", serif' }}
        >
          {slide.highlightedText}
        </p>
      )}

      {slide.subtext && (
        <p
          className={`mt-4 max-w-[500px] text-pretty font-medium leading-[1.55] text-white/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)] ${subtitleBorder} ${managedBodySize(
            viewport,
          )}`}
        >
          {slide.subtext}
        </p>
      )}

      {slide.description && (
        <p
          className={`mt-3 max-w-[500px] text-pretty leading-[1.6] text-white/80 drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)] ${managedDescriptionSize(
            viewport,
          )}`}
        >
          {slide.description}
        </p>
      )}

      {slide.highlights && slide.highlights.length > 0 && (
        <div
          className={`mt-4 ${highlightsVisibility} flex-wrap items-center ${justify} gap-2 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#F3D58A] ${highlightsSize}`}
        >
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

      <div className={`mt-7 flex flex-wrap items-center ${justify} gap-3 sm:mt-8`}>
        <ManagedAction
          href={slide.ctaHref}
          interactive={interactive}
          className={`group inline-flex items-center justify-center rounded-lg border border-[#F3EAD8]/70 bg-[#F3EAD8] text-center font-bold uppercase tracking-[0.08em] text-[#2A2018] shadow-[0_12px_28px_-12px_rgba(0,0,0,0.75)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-white sm:text-[14px] ${buttonSize}`}
        >
          <span>{slide.ctaLabel}</span>
          <ArrowRight className="ml-3 h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
        </ManagedAction>
        {slide.secondaryCtaLabel && slide.secondaryCtaHref && (
          <ManagedAction
            href={slide.secondaryCtaHref}
            interactive={interactive}
            className={`group inline-flex items-center justify-center rounded-lg border border-[#F3EAD8]/70 bg-black/30 text-center font-bold uppercase tracking-[0.08em] text-[#FFF8EC] shadow-[0_12px_28px_-14px_rgba(0,0,0,0.8)] backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-white hover:bg-white/15 sm:text-[14px] ${buttonSize}`}
          >
            <span>{slide.secondaryCtaLabel}</span>
          </ManagedAction>
        )}
      </div>
    </div>
  )
}

function ManagedSlide({
  slide,
  hero,
  backLink,
  viewport,
  animationClassName = '',
  focusable = true,
  headingAsDiv = false,
  placeholder = false,
  priority = false,
}: {
  slide: PromoHeroSlide
  hero: HeroConfig
  backLink?: { href: string; label: string }
  viewport: ViewportMode
  animationClassName?: string
  focusable?: boolean
  headingAsDiv?: boolean
  placeholder?: boolean
  priority?: boolean
}) {
  const renderCopy = hero.contentVisible

  return (
    <div
      className={`relative flex w-full flex-col justify-center ${managedMinHeight(viewport)} ${animationClassName}`}
      aria-hidden={focusable && !headingAsDiv ? undefined : true}
    >
      {renderCopy && (
        <div className="relative z-10 flex w-full flex-col justify-center">
          <ManagedSlideCopy
            slide={slide}
            hero={hero}
            backLink={backLink}
            viewport={viewport}
            headingAsDiv={headingAsDiv}
            interactive={focusable && !headingAsDiv && !placeholder}
          />
        </div>
      )}
      <SlideMediaStage
        slide={slide}
        viewport={viewport}
        position={hero.textPosition}
        placeholder={placeholder}
        priority={priority}
      />
    </div>
  )
}

function HeroBackgroundImage({
  desktopSrc,
  mobileSrc,
  viewport,
  cover,
}: {
  desktopSrc: string
  mobileSrc: string
  viewport: ViewportMode
  cover: boolean
}) {
  // Track failures by exact URL so replacing an image retries automatically.
  const [failedSrcs, setFailedSrcs] = useState<string[]>([])
  const markFailed = (src: string) =>
    setFailedSrcs((previous) => (previous.includes(src) ? previous : [...previous, src]))

  if (!desktopSrc) return null
  const fit = cover ? 'object-cover object-center' : 'object-contain object-center'
  const hasMobile = Boolean(mobileSrc && mobileSrc !== desktopSrc)
  const desktopFailed = failedSrcs.includes(desktopSrc)
  const mobileFailed = hasMobile && failedSrcs.includes(mobileSrc)

  if (viewport === 'mobile') {
    const src = hasMobile ? mobileSrc : desktopSrc
    if (!src || (hasMobile ? mobileFailed : desktopFailed)) return null
    return (
      <Image
        src={src}
        alt=""
        fill
        priority
        sizes="100vw"
        quality={85}
        onError={() => markFailed(src)}
        className={fit}
      />
    )
  }

  if (viewport === 'tablet' || viewport === 'desktop') {
    if (desktopFailed) return null
    return (
      <Image
        src={desktopSrc}
        alt=""
        fill
        priority
        sizes="100vw"
        quality={85}
        onError={() => markFailed(desktopSrc)}
        className={fit}
      />
    )
  }

  return (
    <>
      {!desktopFailed && (
        <Image
          src={desktopSrc}
          alt=""
          fill
          priority
          sizes="100vw"
          quality={85}
          onError={() => markFailed(desktopSrc)}
          className={`${fit} ${hasMobile ? 'hidden md:block' : ''}`}
        />
      )}
      {hasMobile && !mobileFailed && (
        <Image
          src={mobileSrc}
          alt=""
          fill
          priority
          sizes="100vw"
          quality={85}
          onError={() => markFailed(mobileSrc)}
          className={`${fit} block md:hidden`}
        />
      )}
    </>
  )
}

/**
 * Full-bleed promotional hero shared by the homepage and the other editorial
 * pages. When `hero` is supplied (managed homepage), copy, media, visibility,
 * alignment, slide duration and background mode all come from the published
 * Hero Section Manager configuration. Legacy pages keep the original layout.
 */
export function PromoHero({
  slides,
  backLink,
  id,
  ariaLabel = 'Featured collection hero',
  hero = null,
  focusSlideId,
  viewportMode = 'auto',
  disableNavigation = false,
  autoPlay = true,
}: PromoHeroProps) {
  const managed = Boolean(hero)
  const count = slides.length
  const [activeIndex, setActiveIndex] = useState(0)
  const [direction, setDirection] = useState<SlideDirection>('next')
  const [transitionId, setTransitionId] = useState(0)
  const [outgoing, setOutgoing] = useState<OutgoingSlide | null>(null)
  const [held, setHeld] = useState(false)
  // A slide must not change under a keyboard user who is about to follow it.
  const [focused, setFocused] = useState(false)
  const [paused, setPaused] = useState(false)
  const touchStartX = useRef<number | null>(null)
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const transitionRef = useRef(0)
  const suppressClickUntilRef = useRef(0)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [videoReady, setVideoReady] = useState(false)
  // Store the exact URL that failed so a newly uploaded source retries on its own.
  const [failedVideoSrc, setFailedVideoSrc] = useState<string | null>(null)

  // Admin preview: follow the slide selected in the editor. When the selected
  // disabled slide is not part of the playable list, focusIndex stays -1 and
  // the preview keeps its current slide. Deriving the index during render
  // avoids an extra state-sync effect.
  const focusIndex = focusSlideId ? slides.findIndex((slide) => slide.id === focusSlideId) : -1
  const baseIndex = count > 0 ? ((activeIndex % count) + count) % count : 0
  const safeIndex = focusIndex >= 0 ? focusIndex : baseIndex
  const current = slides[safeIndex] ?? slides[0]

  const backgroundMode = hero ? hero.backgroundMode : 'video'
  const backgroundVideoSrc = hero ? hero.backgroundVideoSrc : HERO_VIDEO_SRC
  const backgroundPosterSrc = hero ? hero.backgroundPosterSrc : HERO_VIDEO_POSTER
  const backgroundPosterMobileSrc = hero ? hero.backgroundPosterMobileSrc : ''
  const showVideoLayer = backgroundMode === 'video' && Boolean(backgroundVideoSrc)
  const showVideoElement =
    showVideoLayer && videoReady && failedVideoSrc !== backgroundVideoSrc

  const showSlide = useCallback(
    (rawNextIndex: number, nextDirection: SlideDirection) => {
      if (count <= 1) return
      const currentIndex = safeIndex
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
    [count, safeIndex, slides],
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
    [safeIndex, showSlide],
  )

  // Auto-advance the text slideshow. Managed slides can each define their own
  // duration; legacy sliders keep the original 6 second cadence.
  const intervalMs = hero
    ? Math.min(
        60000,
        Math.max(
          2000,
          typeof current?.durationMs === 'number' && Number.isFinite(current.durationMs)
            ? current.durationMs
            : SLIDE_INTERVAL_MS,
        ),
      )
    : SLIDE_INTERVAL_MS

  useEffect(() => {
    if (count <= 1 || held || focused || paused || !autoPlay) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setTimeout(() => {
      showSlide(safeIndex + 1, 'next')
    }, intervalMs)
    return () => clearTimeout(timer)
  }, [count, held, focused, paused, safeIndex, showSlide, intervalMs, autoPlay])

  useEffect(() => {
    return () => {
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current)
    }
  }, [])

  // The film is decoration and by far the heaviest file on the page. The poster
  // stands in for it on phones, on slow or metered connections and for visitors
  // who prefer less motion; everyone else gets it once the page has loaded.
  useEffect(() => {
    if (!showVideoLayer) return
    if (!window.matchMedia('(min-width: 768px) and (prefers-reduced-motion: no-preference)').matches) return
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
    if (connection?.saveData || /2g|3g/.test(connection?.effectiveType ?? '')) return
    let timer: number | undefined
    const schedule = () => {
      timer = window.setTimeout(() => setVideoReady(true), 1500)
    }
    if (document.readyState === 'complete') schedule()
    else window.addEventListener('load', schedule, { once: true })
    return () => {
      window.removeEventListener('load', schedule)
      window.clearTimeout(timer)
    }
  }, [showVideoLayer])

  // The film has no audio track; keep it muted and start playback reliably on
  // every browser, while respecting reduced-motion preferences.
  useEffect(() => {
    if (!showVideoElement) return
    const video = videoRef.current
    if (!video) return
    if (paused) {
      video.pause()
      return
    }
    video.muted = true
    const playPromise = video.play()
    if (playPromise) playPromise.catch(() => {})
  }, [showVideoElement, backgroundVideoSrc, videoReady, paused])

  if (!current) return null

  const viewport: ViewportMode = viewportMode
  const gridMinHeight = hero ? managedMinHeight(viewport) : ''
  const dotsContainerClass = hero
    ? managedDotsPosition(viewport)
    : 'absolute inset-x-0 bottom-2 z-30 flex items-center justify-center gap-0.5 sm:justify-end sm:pr-8 lg:bottom-3 lg:pr-12'
  const backgroundCover = backgroundMode !== 'image'

  const renderSlide = (
    slide: PromoHeroSlide,
    options: {
      animationClassName?: string
      focusable?: boolean
      headingAsDiv?: boolean
      placeholder?: boolean
      priority?: boolean
    },
  ) => {
    if (hero) {
      return (
        <ManagedSlide
          slide={slide}
          hero={hero}
          backLink={backLink}
          viewport={viewport}
          animationClassName={options.animationClassName}
          focusable={options.focusable ?? !disableNavigation}
          headingAsDiv={options.headingAsDiv}
          placeholder={options.placeholder}
          priority={options.priority}
        />
      )
    }
    return (
      <LegacySlideCopy
        slide={slide}
        backLink={backLink}
        animationClassName={options.animationClassName}
        focusable={options.focusable ?? !disableNavigation}
        headingAsDiv={options.headingAsDiv}
      />
    )
  }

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
      onFocus={(event) => setFocused(event.target.matches(':focus-visible'))}
      onBlur={() => setFocused(false)}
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
      {/* Full-bleed brand media: shared video (legacy/default) or managed hero image */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden bg-[#24110E]">
        <HeroBackgroundImage
          desktopSrc={backgroundPosterSrc}
          mobileSrc={backgroundPosterMobileSrc}
          viewport={viewport}
          cover={backgroundCover}
        />
        {showVideoElement && (
          <video
            ref={videoRef}
            className="absolute inset-0 h-full w-full object-cover object-center"
            src={backgroundVideoSrc}
            poster={backgroundPosterSrc || undefined}
            muted
            loop
            playsInline
            preload="none"
            disablePictureInPicture
            tabIndex={-1}
            onError={() => setFailedVideoSrc(backgroundVideoSrc)}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#1C0908]/90 via-[#1C0908]/55 to-[#1C0908]/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/20" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_50%,transparent_25%,rgba(0,0,0,0.16)_100%)]" />
      </div>

      <div className="relative mx-auto w-full max-w-[1440px]">
        <div
          className={`relative grid grid-cols-1 overflow-hidden ${gridMinHeight} ${
            managed ? '' : 'min-h-[440px] sm:min-h-[480px] lg:min-h-[520px] xl:min-h-[560px]'
          }`}
        >
          {/* Invisible sizers keep the hero height stable across slides */}
          {slides.map((slide, idx) => (
            <div
              key={`promo-sizer-${idx}-${slide.headline}`}
              aria-hidden="true"
              className="invisible col-start-1 row-start-1 flex items-center"
            >
              {renderSlide(slide, {
                focusable: false,
                headingAsDiv: true,
                placeholder: true,
              })}
            </div>
          ))}

          {/* Outgoing copy slides out while the active copy slides in */}
          {outgoing && (
            <div
              key={`promo-copy-out-${outgoing.id}`}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 flex items-center overflow-hidden"
            >
              {renderSlide(outgoing.slide, {
                focusable: false,
                headingAsDiv: true,
                animationClassName: `promo-hero-exit-${outgoing.direction}`,
              })}
            </div>
          )}

          {/* The key restarts the enter animation on every change. */}
          <div key={`promo-copy-in-${transitionId}`} className="relative z-10 col-start-1 row-start-1 flex items-center">
            {renderSlide(current, {
              animationClassName: `promo-hero-enter-${direction}`,
              priority: safeIndex === 0 && transitionId === 0,
            })}
          </div>
        </div>
      </div>

      {count > 1 && (
        <>
          <div
            className={dotsContainerClass}
            role="group"
            aria-label="Hero slide controls"
          >
            <button
              type="button"
              onClick={() => setPaused((value) => !value)}
              aria-label={paused ? 'Play slideshow' : 'Pause slideshow'}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#FFF8EC]/80 hover:text-white focus-visible:outline-2 focus-visible:outline-[#F3D58A]"
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
            {slides.map((slide, idx) => (
              <button
                key={`${slide.id ?? slide.badge}-${idx}`}
                type="button"
                onClick={() => goTo(idx)}
                aria-label={`Show slide ${idx + 1} of ${count}: ${slide.headline || slide.badge || 'Hero slide'}`}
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
