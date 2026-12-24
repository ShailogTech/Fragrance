import Image from 'next/image'

// Neutral inline blur placeholder used across product imagery while loading.
const BLUR_DATA_URL =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA/AB//Z'

interface ProductImageProps {
  src: string
  alt: string
  sizes: string
  priority?: boolean
  fit?: 'cover' | 'contain'
  className?: string
}

/**
 * Product image component for catalog containers.
 * Defaults to `object-cover`, and supports `fit="contain"` so product cards
 * never stretch, crop, or blur product packaging.
 */
export function ProductImage({
  src,
  alt,
  sizes,
  priority = false,
  fit = 'cover',
  className = '',
}: ProductImageProps) {
  const fitClass = fit === 'contain' ? 'object-contain object-center' : 'object-cover object-center'
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      loading={priority ? undefined : 'lazy'}
      unoptimized={src.startsWith('data:')}
      placeholder="blur"
      blurDataURL={BLUR_DATA_URL}
      className={`${fitClass} ${className}`}
    />
  )
}
