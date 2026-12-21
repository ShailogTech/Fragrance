import Image from 'next/image'

// Neutral inline blur placeholder used across product imagery while loading.
const BLUR_DATA_URL =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA/AB//Z'

interface ProductImageProps {
  src: string
  alt: string
  sizes: string
  priority?: boolean
  className?: string
}

/**
 * Full-bleed product image for every catalog container.
 * Images always fill their space edge-to-edge (`object-cover`) with no
 * letterboxing, padding, or blurred background copy.
 */
export function ProductImage({
  src,
  alt,
  sizes,
  priority = false,
  className = '',
}: ProductImageProps) {
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      loading={priority ? undefined : 'eager'}
      unoptimized={src.startsWith('data:')}
      placeholder="blur"
      blurDataURL={BLUR_DATA_URL}
      className={`object-cover object-center ${className}`}
    />
  )
}
