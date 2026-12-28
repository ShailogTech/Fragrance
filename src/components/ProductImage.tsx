'use client'

import Image from 'next/image'
import { useState, type SyntheticEvent } from 'react'
import photoVariants from '@/lib/product-variants.json'

type Variant = { width: number; url: string }
const variantsBySource: Record<string, Variant[]> = photoVariants

interface ProductImageProps {
  src: string
  alt: string
  sizes: string
  priority?: boolean
  fit?: 'cover' | 'contain'
  className?: string
}

/** Local product originals are preserved; static responsive WebP variants bypass
 * first-request server encoding and receive immutable, content-hashed URLs. */
export function ProductImage(props: ProductImageProps) {
  // Reset load/failure state when the gallery or product changes source.
  return <ProductImageSource key={props.src} {...props} />
}

function ProductImageSource({
  src, alt, sizes, priority = false, fit = 'cover', className = '',
}: ProductImageProps) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading')
  const [original, setOriginal] = useState(false)
  const clean = src?.trim() ?? ''
  const valid = /^\/(?![/\\])[^\s"'<>\\]+$/.test(clean)
    || /^https:\/\/[^\s"'<>\\]+$/i.test(clean)
    || /^data:image\/(?:jpeg|png|webp|avif);base64,[a-z0-9+/]+=*$/i.test(clean)
  const variants = variantsBySource[clean]
  const fitClass = fit === 'contain' ? 'object-contain object-center' : 'object-cover object-center'
  const imageClass = fitClass + ' ' + className
  const onLoad = (event: SyntheticEvent<HTMLImageElement>) => {
    if (event.currentTarget.naturalWidth > 0) setStatus('loaded')
  }
  const onError = () => {
    if (variants?.length && !original) {
      setOriginal(true)
      setStatus('loading')
    } else {
      setStatus('error')
    }
  }

  if (!valid || status === 'error') {
    return (
      <span className="absolute inset-0 grid place-items-center bg-[#F5EFE4] px-1 text-center text-[10px] text-[#6B4A35]" data-product-image-status="error" role={alt ? 'img' : undefined} aria-label={alt ? alt + ': image unavailable' : undefined} aria-hidden={!alt || undefined}>
        Image unavailable
      </span>
    )
  }

  const srcSet = variants?.map(v => v.url + ' ' + v.width + 'w').join(', ')
  const defaultVariant = variants?.find(v => v.width >= 480) ?? variants?.at(-1)

  return (
    <>
      {status === 'loading' && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center bg-[#F5EFE4]" data-product-image-status="loading" data-shri-image-placeholder="true">
          <span className="shri-image-spinner" />
        </span>
      )}
      {variants?.length ? (
        // Pre-generated static WebP srcset avoids server-side transcoding.
        <img
          key={original ? 'original' : 'variant'}
          src={original ? clean : defaultVariant!.url}
          srcSet={original ? undefined : srcSet}
          sizes={original ? undefined : sizes}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          onLoad={onLoad}
          onError={onError}
          ref={node => {
            // Cached successes and failures can arrive before React hydrates.
            if (node?.complete && node.currentSrc) {
              if (node.naturalWidth > 0) setStatus('loaded')
              else onError()
            }
          }}
          className={'absolute inset-0 h-full w-full ' + imageClass}
          data-product-image-status={status} data-shri-image-element="true"
        />
      ) : (
        <Image
          src={clean}
          alt={alt}
          fill
          sizes={sizes}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          // Admin-managed external hosts and data URIs are not optimizer URLs.
          unoptimized={!clean.startsWith('/')}
          onLoad={onLoad}
          onError={onError}
          className={imageClass}
          data-product-image-status={status} data-shri-image-element="true"
        />
      )}
    </>
  )
}
