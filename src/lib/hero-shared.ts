// Shared hero content types, defaults, and validation.
//
// This module is intentionally free of server-only imports so it can be used
// by the homepage, the admin Hero Section Manager, and the API route handlers.
// All hero data stored in MongoDB is validated and rebuilt through
// `validateHeroConfig` before it is written or served.

export const HERO_SCHEMA_VERSION = 1

export const HERO_MAX_SLIDES = 12
export const HERO_MAX_IMAGES_PER_SLIDE = 8
export const HERO_MIN_DURATION_MS = 2000
export const HERO_MAX_DURATION_MS = 30000
export const HERO_DEFAULT_DURATION_MS = 6000
export const HERO_MAX_HIGHLIGHTS = 6
export const HERO_MAX_HIGHLIGHT_LENGTH = 28
export const HERO_UPLOAD_DIR_URL = '/uploads/hero'
export const HERO_MAX_IMAGE_BYTES = 10 * 1024 * 1024
export const HERO_MAX_VIDEO_BYTES = 30 * 1024 * 1024

export const HERO_VIDEO_SRC = '/videos/shri-hero.mp4'
export const HERO_VIDEO_POSTER = '/images/shri-hero-poster.jpg'

export const HERO_TEXT_ALIGNS = ['left', 'center', 'right'] as const
export type HeroTextAlign = (typeof HERO_TEXT_ALIGNS)[number]

export const HERO_TEXT_POSITIONS = ['left', 'center', 'right'] as const
export type HeroTextPosition = (typeof HERO_TEXT_POSITIONS)[number]

export const HERO_BACKGROUND_MODES = ['video', 'image'] as const
export type HeroBackgroundMode = (typeof HERO_BACKGROUND_MODES)[number]

export interface HeroImage {
  id: string
  src: string
  mobileSrc: string
  alt: string
  width?: number
  height?: number
  mobileWidth?: number
  mobileHeight?: number
}

export interface HeroSlide {
  id: string
  enabled: boolean
  durationMs: number
  badge: string
  headline: string
  highlightedText: string
  subtitle: string
  description: string
  highlights: string[]
  ctaLabel: string
  ctaHref: string
  secondaryCtaLabel: string
  secondaryCtaHref: string
  images: HeroImage[]
}

export interface HeroConfig {
  schemaVersion: number
  visible: boolean
  contentVisible: boolean
  textAlign: HeroTextAlign
  textPosition: HeroTextPosition
  backgroundMode: HeroBackgroundMode
  backgroundVideoSrc: string
  backgroundPosterSrc: string
  backgroundPosterMobileSrc: string
  slides: HeroSlide[]
}

export interface HeroAdminRecord {
  draft: HeroConfig
  published: HeroConfig
  hasUnpublishedChanges: boolean
  updatedAt: string | null
  publishedAt: string | null
  updatedBy: string | null
  publishedBy: string | null
}

// Legacy-compatible slide shape consumed by <PromoHero /> on every page that
// still passes its own hand-written slides (collection, gifts, our-story, etc.).
export interface PromoHeroImage {
  src: string
  alt: string
  mobileSrc?: string
  width?: number
  height?: number
  mobileWidth?: number
  mobileHeight?: number
}

export interface PromoHeroSlide {
  id?: string
  badge: string
  headline: string
  subtext: string
  highlights?: string[]
  ctaLabel: string
  ctaHref: string
  images: PromoHeroImage[]
  description?: string
  highlightedText?: string
  secondaryCtaLabel?: string
  secondaryCtaHref?: string
  enabled?: boolean
  durationMs?: number
}

const DEFAULT_SLIDES: ReadonlyArray<Omit<HeroSlide, 'id'>> = [
  {
    enabled: true,
    durationMs: HERO_DEFAULT_DURATION_MS,
    badge: '',
    headline: 'Divine fragrance for every moment',
    highlightedText: '',
    subtitle: 'Handcrafted from temple-blessed flowers · Charcoal-free',
    description: '',
    highlights: ['CHAMPA', 'JASMINE', 'LAVENDER', 'ROSE'],
    ctaLabel: 'Shop Sacred Agarbathis',
    ctaHref: '/collection?category=Agarbathis',
    secondaryCtaLabel: '',
    secondaryCtaHref: '',
    images: [],
  },
  {
    enabled: true,
    durationMs: HERO_DEFAULT_DURATION_MS,
    badge: '',
    headline: 'Buy any 4 packs at just ₹300',
    highlightedText: '',
    subtitle: 'Offer auto applied at checkout · Sacred gifting packs',
    description: '',
    highlights: ['Agarbathis', 'Sambrani Cups', 'Pooja Combos'],
    ctaLabel: 'Shop Combos',
    ctaHref: '/collection?category=Combos',
    secondaryCtaLabel: '',
    secondaryCtaHref: '',
    images: [],
  },
  {
    enabled: true,
    durationMs: HERO_DEFAULT_DURATION_MS,
    badge: '',
    headline: 'Pure temple sambrani ritual',
    highlightedText: '',
    subtitle: 'Natural resins · Charcoal-free sacred aroma',
    description: '',
    highlights: ['Chandan', 'Turmeric', 'Sambrani'],
    ctaLabel: 'Explore Sambrani Cups',
    ctaHref: '/collection?category=Sambrani+Cups',
    secondaryCtaLabel: '',
    secondaryCtaHref: '',
    images: [],
  },
  {
    enabled: true,
    durationMs: HERO_DEFAULT_DURATION_MS,
    badge: '',
    headline: 'Mukthi · Bhakthi · Sakthi',
    highlightedText: '',
    subtitle: 'Sacred temple fragrances crafted since 2025',
    description: '',
    highlights: ['Mukthi', 'Bhakthi', 'Sakthi'],
    ctaLabel: 'View Best Sellers',
    ctaHref: '/collection?category=Best+Sellers',
    secondaryCtaLabel: '',
    secondaryCtaHref: '',
    images: [],
  },
]

/** A fresh copy of the current live homepage hero defaults. */
export function createDefaultHeroConfig(): HeroConfig {
  return {
    schemaVersion: HERO_SCHEMA_VERSION,
    visible: true,
    contentVisible: true,
    textAlign: 'left',
    textPosition: 'left',
    backgroundMode: 'video',
    backgroundVideoSrc: HERO_VIDEO_SRC,
    backgroundPosterSrc: HERO_VIDEO_POSTER,
    backgroundPosterMobileSrc: '',
    slides: DEFAULT_SLIDES.map((slide, index) => ({
      ...slide,
      id: `home-slide-${index + 1}`,
      highlights: [...slide.highlights],
      images: [],
    })),
  }
}

export function cloneHeroConfig(config: HeroConfig): HeroConfig {
  return JSON.parse(JSON.stringify(config)) as HeroConfig
}

export function createHeroUploadId(prefix = 'slide'): string {
  const random = Math.random().toString(36).slice(2, 8)
  return `${prefix}-${Date.now().toString(36)}-${random}`.slice(0, 64)
}

export function createEmptyHeroSlide(): HeroSlide {
  return {
    id: createHeroUploadId('slide'),
    enabled: true,
    durationMs: HERO_DEFAULT_DURATION_MS,
    badge: '',
    headline: 'New hero slide',
    highlightedText: '',
    subtitle: '',
    description: '',
    highlights: [],
    ctaLabel: 'Shop Now',
    ctaHref: '/collection',
    secondaryCtaLabel: '',
    secondaryCtaHref: '',
    images: [],
  }
}

/**
 * Storefront-facing view of a hero config: disabled slides are managed in the
 * admin draft/published record but are never sent to the public API or embedded
 * in the homepage payload.
 */
export function toPublicHeroConfig(config: HeroConfig): HeroConfig {
  const copy = cloneHeroConfig(config)
  copy.slides = copy.slides.filter((slide) => slide.enabled)
  return copy
}

/** Convert managed hero slides to the legacy-compatible PromoHero shape. */
export function heroSlidesToPromo(slides: HeroSlide[]): PromoHeroSlide[] {
  return slides
    .filter((slide) => slide.enabled)
    .map((slide) => ({
      id: slide.id,
      badge: slide.badge,
      headline: slide.headline,
      subtext: slide.subtitle,
      description: slide.description,
      highlightedText: slide.highlightedText,
      highlights: slide.highlights,
      ctaLabel: slide.ctaLabel,
      ctaHref: slide.ctaHref,
      secondaryCtaLabel: slide.secondaryCtaLabel,
      secondaryCtaHref: slide.secondaryCtaHref,
      images: slide.images.map((image) => ({
        src: image.src,
        alt: image.alt,
        mobileSrc: image.mobileSrc || undefined,
        width: image.width,
        height: image.height,
        mobileWidth: image.mobileWidth,
        mobileHeight: image.mobileHeight,
      })),
      enabled: true,
      durationMs: slide.durationMs,
    }))
}

// ====== VALIDATION ======

export type HeroValidationMode = 'draft' | 'publish'
export type HeroValidationResult =
  | { ok: true; config: HeroConfig }
  | { ok: false; error: string; errors: string[] }

const IMAGE_PATH_PREFIXES = ['/images/', '/assets/', '/uploads/hero/']
const VIDEO_PATH_PREFIXES = ['/videos/', '/uploads/hero/']
const SAFE_MEDIA_PATH_RE = /^\/[A-Za-z0-9][A-Za-z0-9/_.-]*$/
const SAFE_ID_RE = /^[A-Za-z0-9_-]{1,64}$/
const SAFE_UPLOAD_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isSafeMediaPath(value: unknown, kind: 'image' | 'video'): value is string {
  if (typeof value !== 'string') return false
  if (value.length === 0 || value.length > 300) return false
  if (value.includes('..') || value.includes('\\') || value.includes('//')) return false
  if (/[\s\u0000-\u001f\u007f?#]/.test(value)) return false
  if (!SAFE_MEDIA_PATH_RE.test(value)) return false
  const prefixes = kind === 'video' ? VIDEO_PATH_PREFIXES : IMAGE_PATH_PREFIXES
  if (!prefixes.some((prefix) => value.startsWith(prefix))) return false
  const extRe = kind === 'video' ? /\.(mp4|webm)$/i : /\.(jpe?g|png|webp|avif)$/i
  return extRe.test(value)
}

export function isSafeCtaHref(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const href = value.trim()
  if (!href || href.length > 500) return false
  if (/[\s\u0000-\u001f\u007f\\]/.test(href)) return false
  if (href.startsWith('#')) return href.length > 1
  if (href.startsWith('/')) return !href.startsWith('//') && !href.includes('..')
  if (!/^https?:\/\//i.test(href)) return false
  try {
    const url = new URL(href)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

/** File-name safety check for files written under public/uploads/hero. */
export function isSafeHeroUploadFileName(name: string): boolean {
  return SAFE_UPLOAD_NAME_RE.test(name) && !name.includes('..') && !name.includes('/') && !name.includes('\\')
}

function readString(
  obj: Record<string, unknown>,
  key: string,
  label: string,
  max: number,
  errors: string[],
  fallback = '',
): string {
  const raw = obj[key]
  if (raw === undefined || raw === null) return fallback
  if (typeof raw !== 'string') {
    errors.push(`${label} must be text.`)
    return fallback
  }
  const value = raw.trim()
  if (value.length > max) {
    errors.push(`${label} must be ${max} characters or fewer.`)
    return value.slice(0, max)
  }
  return value
}

function readBoolean(
  obj: Record<string, unknown>,
  key: string,
  label: string,
  fallback: boolean,
  errors: string[],
): boolean {
  const raw = obj[key]
  if (raw === undefined || raw === null) return fallback
  if (typeof raw !== 'boolean') {
    errors.push(`${label} must be true or false.`)
    return fallback
  }
  return raw
}

function readEnum<T extends string>(
  obj: Record<string, unknown>,
  key: string,
  label: string,
  allowed: readonly T[],
  fallback: T,
  errors: string[],
): T {
  const raw = obj[key]
  if (raw === undefined || raw === null || raw === '') return fallback
  if (typeof raw !== 'string' || !allowed.includes(raw as T)) {
    errors.push(`${label} must be one of: ${allowed.join(', ')}.`)
    return fallback
  }
  return raw as T
}

function readMediaPath(
  obj: Record<string, unknown>,
  key: string,
  label: string,
  kind: 'image' | 'video',
  errors: string[],
  fallback = '',
): string {
  const value = readString(obj, key, label, 300, errors, fallback)
  if (value === '') return ''
  if (!isSafeMediaPath(value, kind)) {
    errors.push(`${label} must be a local ${kind} asset (${(kind === 'video' ? VIDEO_PATH_PREFIXES : IMAGE_PATH_PREFIXES).join(', ')}).`)
    return ''
  }
  return value
}

function readOptionalDimension(
  obj: Record<string, unknown>,
  key: string,
  label: string,
  errors: string[],
): number | undefined {
  const raw = obj[key]
  if (raw === undefined || raw === null || raw === '') return undefined
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0 || raw > 20000) {
    errors.push(`${label} must be a valid pixel dimension.`)
    return undefined
  }
  return Math.round(raw)
}

function validateSlide(
  raw: unknown,
  index: number,
  errors: string[],
  seenIds: Set<string>,
): HeroSlide | null {
  if (!isRecord(raw)) {
    errors.push(`Slide ${index + 1} is invalid.`)
    return null
  }
  const label = `Slide ${index + 1}`
  let id = typeof raw.id === 'string' ? raw.id.trim() : ''
  if (!id) id = `slide-auto-${index + 1}`
  if (!SAFE_ID_RE.test(id)) {
    errors.push(`${label}: id must use letters, numbers, dashes, or underscores (max 64 chars).`)
    id = `slide-auto-${index + 1}`
  }
  if (seenIds.has(id)) {
    errors.push(`${label}: duplicate slide id.`)
  }
  seenIds.add(id)

  const enabled = readBoolean(raw, 'enabled', `${label}: Enabled`, true, errors)
  const durationRaw = raw.durationMs
  let durationMs = HERO_DEFAULT_DURATION_MS
  if (durationRaw !== undefined && durationRaw !== null) {
    if (
      typeof durationRaw !== 'number' ||
      !Number.isFinite(durationRaw) ||
      durationRaw < HERO_MIN_DURATION_MS ||
      durationRaw > HERO_MAX_DURATION_MS
    ) {
      errors.push(
        `${label}: Slide duration must be between ${HERO_MIN_DURATION_MS / 1000} and ${HERO_MAX_DURATION_MS / 1000} seconds.`,
      )
    } else {
      durationMs = Math.round(durationRaw / 100) * 100
    }
  }

  const badge = readString(raw, 'badge', `${label}: Badge`, 60, errors)
  const headline = readString(raw, 'headline', `${label}: Headline`, 120, errors)
  const highlightedText = readString(raw, 'highlightedText', `${label}: Highlighted text`, 80, errors)
  const subtitle = readString(
    raw,
    'subtitle',
    `${label}: Subtitle`,
    240,
    errors,
    typeof raw.subtext === 'string' ? raw.subtext.trim().slice(0, 240) : '',
  )
  const description = readString(raw, 'description', `${label}: Description`, 500, errors)
  const ctaLabel = readString(raw, 'ctaLabel', `${label}: Primary button label`, 60, errors)
  const ctaHref = readString(raw, 'ctaHref', `${label}: Primary button link`, 500, errors)
  const secondaryCtaLabel = readString(
    raw,
    'secondaryCtaLabel',
    `${label}: Secondary button label`,
    60,
    errors,
  )
  const secondaryCtaHref = readString(
    raw,
    'secondaryCtaHref',
    `${label}: Secondary button link`,
    500,
    errors,
  )

  if (ctaHref && !isSafeCtaHref(ctaHref)) {
    errors.push(`${label}: Primary button link must be a local path, #anchor, or http(s) URL.`)
  }
  if (secondaryCtaHref && !isSafeCtaHref(secondaryCtaHref)) {
    errors.push(`${label}: Secondary button link must be a local path, #anchor, or http(s) URL.`)
  }

  let highlights: string[] = []
  const rawHighlights = raw.highlights
  if (rawHighlights !== undefined && rawHighlights !== null) {
    if (!Array.isArray(rawHighlights)) {
      errors.push(`${label}: Highlights must be a list.`)
    } else {
      for (const item of rawHighlights) {
        if (typeof item !== 'string') {
          errors.push(`${label}: Each highlight must be text.`)
          continue
        }
        const text = item.trim()
        if (!text) continue
        if (text.length > HERO_MAX_HIGHLIGHT_LENGTH) {
          errors.push(`${label}: Each highlight must be ${HERO_MAX_HIGHLIGHT_LENGTH} characters or fewer.`)
          continue
        }
        if (!highlights.includes(text)) highlights.push(text)
      }
      if (highlights.length > HERO_MAX_HIGHLIGHTS) {
        errors.push(`${label}: Add at most ${HERO_MAX_HIGHLIGHTS} highlights.`)
        highlights = highlights.slice(0, HERO_MAX_HIGHLIGHTS)
      }
    }
  }

  const images: HeroImage[] = []
  const rawImages = raw.images
  if (rawImages !== undefined && rawImages !== null) {
    if (!Array.isArray(rawImages)) {
      errors.push(`${label}: Images must be a list.`)
    } else {
      if (rawImages.length > HERO_MAX_IMAGES_PER_SLIDE) {
        errors.push(`${label}: Add at most ${HERO_MAX_IMAGES_PER_SLIDE} images per slide.`)
      }
      const seenImageIds = new Set<string>()
      rawImages.slice(0, HERO_MAX_IMAGES_PER_SLIDE).forEach((rawImage, imageIndex) => {
        const iLabel = `${label}, image ${imageIndex + 1}`
        if (!isRecord(rawImage)) {
          errors.push(`${iLabel} is invalid.`)
          return
        }
        let imageId = typeof rawImage.id === 'string' ? rawImage.id.trim() : ''
        if (!imageId) imageId = `${id}-image-${imageIndex + 1}`
        if (!SAFE_ID_RE.test(imageId)) {
          errors.push(`${iLabel}: id is invalid.`)
          imageId = `${id}-image-${imageIndex + 1}`
        }
        if (seenImageIds.has(imageId)) {
          errors.push(`${iLabel}: duplicate image id.`)
        }
        seenImageIds.add(imageId)

        const src = readMediaPath(rawImage, 'src', `${iLabel}: Image`, 'image', errors)
        let mobileSrc = readMediaPath(rawImage, 'mobileSrc', `${iLabel}: Mobile image`, 'image', errors)
        if (mobileSrc && mobileSrc === src) mobileSrc = ''
        const alt = readString(rawImage, 'alt', `${iLabel}: Alt text`, 160, errors)
        const width = readOptionalDimension(rawImage, 'width', `${iLabel}: Width`, errors)
        const height = readOptionalDimension(rawImage, 'height', `${iLabel}: Height`, errors)
        const mobileWidth = readOptionalDimension(rawImage, 'mobileWidth', `${iLabel}: Mobile width`, errors)
        const mobileHeight = readOptionalDimension(rawImage, 'mobileHeight', `${iLabel}: Mobile height`, errors)
        if (src) {
          const image: HeroImage = { id: imageId, src, mobileSrc, alt }
          if (width !== undefined) image.width = width
          if (height !== undefined) image.height = height
          if (mobileSrc && mobileWidth !== undefined) image.mobileWidth = mobileWidth
          if (mobileSrc && mobileHeight !== undefined) image.mobileHeight = mobileHeight
          images.push(image)
        }
      })
    }
  }

  return {
    id,
    enabled,
    durationMs,
    badge,
    headline,
    highlightedText,
    subtitle,
    description,
    highlights,
    ctaLabel,
    ctaHref,
    secondaryCtaLabel,
    secondaryCtaHref,
    images,
  }
}

/**
 * Validate and rebuild a hero configuration.
 * - `draft`: structural/bounds/URL safety only (incomplete copy is allowed).
 * - `publish`: also enforces complete, safe live content.
 */
export function validateHeroConfig(input: unknown, mode: HeroValidationMode): HeroValidationResult {
  const errors: string[] = []
  if (!isRecord(input)) {
    return { ok: false, error: 'Hero configuration must be an object.', errors: ['Hero configuration must be an object.'] }
  }

  const visible = readBoolean(input, 'visible', 'Hero section visibility', true, errors)
  const contentVisible = readBoolean(input, 'contentVisible', 'Content visibility', true, errors)
  const textAlign = readEnum(input, 'textAlign', 'Text alignment', HERO_TEXT_ALIGNS, 'left', errors)
  const textPosition = readEnum(input, 'textPosition', 'Text position', HERO_TEXT_POSITIONS, 'left', errors)
  const backgroundMode = readEnum(
    input,
    'backgroundMode',
    'Background mode',
    HERO_BACKGROUND_MODES,
    'video',
    errors,
  )
  const backgroundVideoSrc = readMediaPath(
    input,
    'backgroundVideoSrc',
    'Background video',
    'video',
    errors,
  )
  const backgroundPosterSrc = readMediaPath(
    input,
    'backgroundPosterSrc',
    'Hero image',
    'image',
    errors,
  )
  const backgroundPosterMobileSrc = readMediaPath(
    input,
    'backgroundPosterMobileSrc',
    'Mobile hero image',
    'image',
    errors,
  )

  const slides: HeroSlide[] = []
  const rawSlides = input.slides
  if (rawSlides !== undefined && rawSlides !== null) {
    if (!Array.isArray(rawSlides)) {
      errors.push('Slides must be a list.')
    } else {
      if (rawSlides.length > HERO_MAX_SLIDES) {
        errors.push(`Add at most ${HERO_MAX_SLIDES} slides.`)
      }
      const seenSlideIds = new Set<string>()
      rawSlides.slice(0, HERO_MAX_SLIDES).forEach((rawSlide, index) => {
        const slide = validateSlide(rawSlide, index, errors, seenSlideIds)
        if (slide) slides.push(slide)
      })
    }
  } else if (mode === 'publish') {
    errors.push('Add at least one hero slide before publishing.')
  }

  if (mode === 'publish') {
    if (slides.length === 0) {
      errors.push('Add at least one hero slide before publishing.')
    } else if (!slides.some((slide) => slide.enabled)) {
      errors.push('Enable at least one slide before publishing.')
    }
    if (!backgroundPosterSrc) {
      errors.push('Upload a desktop hero image before publishing.')
    }
    slides.forEach((slide, index) => {
      if (!slide.enabled) return
      const label = `Slide ${index + 1}`
      if (!slide.headline) errors.push(`${label}: Headline is required before publishing.`)
      if (!slide.ctaLabel) errors.push(`${label}: Primary button label is required before publishing.`)
      if (!slide.ctaHref) errors.push(`${label}: Primary button link is required before publishing.`)
      const hasSecondaryLabel = Boolean(slide.secondaryCtaLabel)
      const hasSecondaryHref = Boolean(slide.secondaryCtaHref)
      if (hasSecondaryLabel !== hasSecondaryHref) {
        errors.push(`${label}: Secondary button needs both a label and a link.`)
      }
    })
  }

  if (errors.length > 0) {
    return { ok: false, error: errors[0], errors }
  }

  return {
    ok: true,
    config: {
      schemaVersion: HERO_SCHEMA_VERSION,
      visible,
      contentVisible,
      textAlign,
      textPosition,
      backgroundMode,
      backgroundVideoSrc,
      backgroundPosterSrc,
      backgroundPosterMobileSrc,
      slides,
    },
  }
}

export function heroConfigsEqual(a: HeroConfig, b: HeroConfig): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}
