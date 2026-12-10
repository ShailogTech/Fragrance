'use client'

import Image from 'next/image'

interface OptimizedImageProps {
  src: string
  alt: string
  width?: number
  height?: number
  priority?: boolean
  loading?: 'lazy' | 'eager'
  fill?: boolean
  sizes?: string
  className?: string
  style?: React.CSSProperties
  quality?: number
  placeholder?: 'blur' | 'empty'
  blurDataURL?: string
  onLoad?: () => void
  onError?: () => void
  fetchPriority?: 'high' | 'low' | 'auto'
}

export function OptimizedImage({
  src,
  alt,
  width,
  height,
  priority = false,
  loading = 'lazy',
  fill = false,
  sizes,
  className = '',
  style,
  quality = 85,
  placeholder = 'blur',
  blurDataURL,
  onLoad,
  onError,
  fetchPriority = priority ? 'high' : 'auto',
  ...rest
}: OptimizedImageProps) {
  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      fill={fill}
      priority={priority}
      loading={priority ? 'eager' : loading}
      sizes={fill ? sizes || '100vw' : sizes}
      style={{
        ...style,
        ...(fill ? { objectFit: style?.objectFit || 'cover' } : {}),
      }}
      className={className}
      quality={quality}
      placeholder={placeholder}
      blurDataURL={blurDataURL}
      fetchPriority={fetchPriority}
      onLoad={onLoad}
      onError={onError}
      {...rest}
    />
  )
}

// Hero image with high priority and preload
export function HeroImage({
  src,
  alt,
  width = 1920,
  height = 1080,
  className = '',
  style,
  ...rest
}: Omit<OptimizedImageProps, 'priority' | 'loading' | 'placeholder'>) {
  return (
    <OptimizedImage
      src={src}
      alt={alt}
      width={width}
      height={height}
      priority
      loading="eager"
      placeholder="blur"
      className={className}
      style={style}
      sizes="100vw"
      quality={90}
    />
  )
}

// Product card image - optimized for product grids
export function ProductImage({
  src,
  alt,
  width = 400,
  height = 400,
  className = '',
  style,
  priority = false,
  ...rest
}: Omit<OptimizedImageProps, 'loading' | 'placeholder'>) {
  return (
    <OptimizedImage
      src={src}
      alt={alt}
      width={width}
      height={height}
      priority={priority}
      loading={priority ? 'eager' : 'lazy'}
      placeholder="blur"
      className={className}
      style={style}
      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1536px) 33vw, 25vw"
      quality={85}
    />
  )
}

// Thumbnail image - small, optimized for thumbnails
export function ThumbnailImage({
  src,
  alt,
  width = 80,
  height = 80,
  className = '',
  style,
  ...rest
}: Omit<OptimizedImageProps, 'loading' | 'placeholder'>) {
  return (
    <OptimizedImage
      src={src}
      alt={alt}
      width={width}
      height={height}
      priority={false}
      loading="lazy"
      placeholder="blur"
      className={className}
      style={style}
      sizes={`${width}px`}
      quality={75}
    />
  )
}

// Logo image - high priority, small (no placeholder for small images)
export function LogoImage({
  src,
  alt,
  width = 40,
  height = 32,
  className = '',
  style,
  ...rest
}: Omit<OptimizedImageProps, 'loading' | 'placeholder'>) {
  return (
    <OptimizedImage
      src={src}
      alt={alt}
      width={width}
      height={height}
      priority
      loading="eager"
      className={className}
      style={style}
      sizes={`${width}px`}
      quality={90}
    />
  )
}

// Category image - medium priority
export function CategoryImage({
  src,
  alt,
  width = 120,
  height = 120,
  className = '',
  style,
  ...rest
}: Omit<OptimizedImageProps, 'loading' | 'placeholder'>) {
  return (
    <OptimizedImage
      src={src}
      alt={alt}
      width={width}
      height={height}
      priority={false}
      loading="lazy"
      placeholder="blur"
      className={className}
      style={style}
      sizes="(max-width: 640px) 120px, (max-width: 1024px) 100px, 120px"
      quality={80}
    />
  )
}

// Avatar/Profile image
export function AvatarImage({
  src,
  alt,
  width = 40,
  height = 40,
  className = '',
  style,
  ...rest
}: Omit<OptimizedImageProps, 'loading' | 'placeholder'>) {
  return (
    <OptimizedImage
      src={src}
      alt={alt}
      width={width}
      height={height}
      priority={false}
      loading="lazy"
      placeholder="blur"
      className={className}
      style={{ ...style, borderRadius: '50%', objectFit: 'cover' }}
      sizes={`${width}px`}
      quality={80}
    />
  )
}

export default OptimizedImage
