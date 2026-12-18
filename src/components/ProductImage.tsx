import Image from 'next/image'

// Neutral inline blur placeholder used across product imagery.
const BLUR_DATA_URL =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA/AB//Z'

// Products 1-7 use official 3:4 promotional posters from /assets/aistudio,
// while products 8-31 use square product photographs. Posters must never be
// cropped (they carry the product title and packaging), whereas square photos
// should fill the frame edge to edge.
const PORTRAIT_POSTER_RE =
  /^(?:\/assets\/aistudio\/image_[^/]+|\/images\/drive\/(?:champa|jasmine|lavender|sambrani-2|thalampoo)\.[a-z0-9]+)$/i

export function isPortraitProductImage(src?: string | null): boolean {
  return typeof src === 'string' && PORTRAIT_POSTER_RE.test(src.trim())
}

interface ProductImageProps {
  src: string
  alt: string
  sizes: string
  priority?: boolean
  className?: string
}

/**
 * Full-bleed square product image.
 * - Square photos fill the entire container (`object-cover`), no padding.
 * - Portrait posters are shown in full (`object-contain`) over a blurred copy
 *   of themselves so packaging/text are never cropped and no white bars appear.
 */
export function ProductImage({
  src,
  alt,
  sizes,
  priority = false,
  className = '',
}: ProductImageProps) {
  const isPoster = isPortraitProductImage(src)

  return (
    <>
      {isPoster && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 scale-110 bg-cover bg-center opacity-75 blur-xl"
          style={{ backgroundImage: `url("${src.replace(/"/g, '%22')}")` }}
        />
      )}
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        priority={priority}
        placeholder="blur"
        blurDataURL={BLUR_DATA_URL}
        className={`${
          isPoster ? 'relative z-[1] object-contain object-center' : 'object-cover object-center'
        } ${className}`}
      />
    </>
  )
}
