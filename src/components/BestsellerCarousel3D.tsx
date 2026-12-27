'use client'

import { useEffect, useRef, useState } from 'react'
import Link from '@/components/ShopLink'
import { Check, ChevronLeft, ChevronRight, Heart, ShoppingBag } from 'lucide-react'
import { ProductImage } from '@/components/ProductImage'

export interface CarouselProduct {
  id: number
  name: string
  category: string
  parentCategory: string
  subcategory: string
  price: number
  originalPrice: number
  image: string
  status: string
  stock: number
}

interface BestsellerCarousel3DProps<T extends CarouselProduct> {
  products: T[]
  wishlist: number[]
  justAdded: number | null
  onToggleWishlist: (product: T) => void
  onAddToCart: (product: T) => void
}

const focusRing = 'focus-visible:outline-3 focus-visible:outline-offset-2'

/** Products the shop marked in the admin panel, in a native scrolling row. */
export function BestsellerCarousel3D<T extends CarouselProduct>({
  products,
  wishlist,
  justAdded,
  onToggleWishlist,
  onAddToCart,
}: BestsellerCarousel3DProps<T>) {
  const rowRef = useRef<HTMLUListElement>(null)
  const [edges, setEdges] = useState({ start: true, end: false })

  useEffect(() => {
    const row = rowRef.current
    if (!row) return
    const update = () => {
      const start = row.scrollLeft < 8
      const end = row.scrollLeft + row.clientWidth > row.scrollWidth - 8
      setEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }))
    }
    const observer = new ResizeObserver(update)
    observer.observe(row)
    row.addEventListener('scroll', update, { passive: true })
    return () => {
      observer.disconnect()
      row.removeEventListener('scroll', update)
    }
  }, [products.length])

  if (products.length === 0) return null

  const scrollByPage = (direction: 1 | -1) => {
    const row = rowRef.current
    if (!row) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    row.scrollBy({ left: direction * row.clientWidth * 0.8, behavior: calm ? 'auto' : 'smooth' })
  }

  const arrow = `hidden h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#D4A853]/60 text-[#FAF6EE] transition-colors hover:bg-[#450B12] disabled:cursor-default disabled:opacity-40 sm:flex ${focusRing} focus-visible:outline-[#E5C16C]`

  return (
    <section
      id="best-sellers"
      aria-labelledby="our-picks-title"
      className="border-y-2 border-[#D4A853]/45 bg-[#5E121B] py-8 text-[#FAF6EE] sm:py-10"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-5 flex items-end justify-between gap-4">
          <h2 id="our-picks-title" className="text-2xl font-bold sm:text-3xl">
            Our picks
          </h2>
          <div className="flex items-center gap-2">
            <Link
              href="/collection?category=Best+Sellers"
              className={`inline-flex min-h-11 items-center px-2 text-sm font-semibold text-[#E5C16C] underline underline-offset-4 hover:text-white ${focusRing} focus-visible:outline-[#E5C16C]`}
            >
              See all our picks
            </Link>
            <button
              type="button"
              onClick={() => scrollByPage(-1)}
              disabled={edges.start}
              aria-label="Previous products"
              className={arrow}
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollByPage(1)}
              disabled={edges.end}
              aria-label="Next products"
              className={arrow}
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <ul
          ref={rowRef}
          className="-mx-4 flex snap-x snap-proximity gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 [scrollbar-width:thin] sm:mx-0 sm:scroll-px-0 sm:gap-5 sm:px-0"
        >
          {products.map((p) => {
            const isWished = wishlist.includes(p.id)
            const isAdded = justAdded === p.id
            const soldOut = p.status === 'Out of Stock' || p.stock <= 0
            const saving = p.originalPrice - p.price
            return (
              <li key={p.id} className="flex w-[62vw] max-w-[270px] shrink-0 snap-start sm:w-[260px] sm:max-w-none">
                <article className="relative flex w-full flex-col overflow-hidden rounded-xl bg-[#FFFDF8] text-[#2D1410]">
                  <div className="relative aspect-square w-full bg-[#F5EFE4]">
                    <ProductImage src={p.image} alt="" sizes="(max-width: 639px) 62vw, 260px" fit="contain" />
                  </div>
                  <div className="flex flex-1 flex-col p-3 sm:p-4">
                    <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-[#3D0D14]">
                      <Link
                        href={`/products/${p.id}`}
                        className="underline-offset-2 after:absolute after:inset-0 after:rounded-xl hover:underline focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-[#5E121B]"
                      >
                        {p.name}
                      </Link>
                    </h3>
                    <p className="mt-1 text-xs text-[#6B4A35]">{p.subcategory}</p>
                    <p className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-3 tabular-nums">
                      <span className="text-lg font-bold text-[#5E121B]">₹{p.price}</span>
                      {saving > 0 && (
                        <>
                          <s className="text-xs text-[#6B4A35]">
                            <span className="sr-only">MRP </span>₹{p.originalPrice}
                          </s>
                          <span className="text-xs font-semibold text-emerald-800">Save ₹{saving}</span>
                        </>
                      )}
                    </p>
                    <button
                      type="button"
                      disabled={soldOut}
                      onClick={() => onAddToCart(p)}
                      className={`relative z-10 mt-3 flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#5E121B] text-sm font-semibold text-[#FAF6EE] transition-colors hover:bg-[#450B12] disabled:cursor-not-allowed disabled:bg-[#E6DAC4] disabled:text-[#5A3A1E] ${focusRing} focus-visible:outline-[#5E121B]`}
                    >
                      {!soldOut &&
                        (isAdded ? (
                          <Check className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                        ))}
                      {soldOut ? 'Sold out' : isAdded ? 'Added' : 'Add to bag'}
                      <span className="sr-only">: {p.name}</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(p)}
                    aria-pressed={isWished}
                    aria-label={`Save ${p.name} to wishlist`}
                    className={`absolute right-1 top-1 z-10 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full ${focusRing} focus-visible:-outline-offset-2 focus-visible:outline-[#5E121B]`}
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E6DAC4] bg-white text-[#5E121B]">
                      <Heart className={`h-4 w-4 ${isWished ? 'fill-current' : ''}`} aria-hidden="true" />
                    </span>
                  </button>
                </article>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
