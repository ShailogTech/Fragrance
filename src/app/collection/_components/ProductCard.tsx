'use client'

import { useEffect, useRef } from 'react'
import Link from '@/components/ShopLink'
import { Heart, ShoppingBag } from 'lucide-react'
import { ProductImage } from '@/components/ProductImage'
import { useClientState } from '@/lib/client-state'
import { resolveUnitPrice, type ProductDetailsView } from '@/lib/catalog-data'
import { QuantityStepper } from './QuantityStepper'

interface ProductCardProps {
  product: ProductDetailsView
  priority?: boolean
  headingLevel?: 'h2' | 'h3'
}

export function ProductCard({ product: p, priority = false, headingLevel: Heading = 'h2' }: ProductCardProps) {
  const { cart, wishlist, addToCart, updateCartQuantity, removeFromCart, handleToggleWishlist } = useClientState()
  const actionsRef = useRef<HTMLDivElement>(null)
  const keepFocus = useRef(false)

  const inBag = cart.find((i) => i.id === p.id)?.quantity ?? 0
  const hasBag = inBag > 0
  const isWished = wishlist.includes(p.id)
  const saving = p.originalPrice - p.price
  const unitPrice = resolveUnitPrice(p)

  // The button and the stepper replace each other: keep keyboard focus here.
  useEffect(() => {
    if (!keepFocus.current) return
    keepFocus.current = false
    actionsRef.current?.querySelector<HTMLElement>(hasBag ? '[data-more]' : 'button')?.focus()
  }, [hasBag])

  const setQuantity = (next: number) => {
    if (next < 1) {
      keepFocus.current = true
      removeFromCart(p.id)
    } else {
      updateCartQuantity(p.id, next - inBag, p.stock)
    }
  }

  return (
    <article className="relative flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#E6DAC4] bg-[#FFFDF8]">
      <div className="relative aspect-square w-full bg-[#F5EFE4]">
        <ProductImage
          src={p.image}
          alt=""
          sizes="(max-width: 767px) 46vw, (max-width: 1023px) 31vw, 290px"
          fit="contain"
          priority={priority}
          className={p.inStock ? '' : 'opacity-60'}
        />
        {!p.inStock && (
          <span className="absolute left-2 top-2 rounded-md bg-[#3D0D14] px-2 py-1 text-xs font-semibold text-white">
            Sold out
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <Heading className="line-clamp-2 text-sm font-semibold leading-snug text-[#3D0D14] sm:text-[15px]">
          <Link
            href={`/products/${p.id}`}
            className="underline-offset-2 after:absolute after:inset-0 after:rounded-xl hover:underline focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-[#5E121B]"
          >
            {p.name}
          </Link>
        </Heading>
        {p.fragranceNotes && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#6B4A35]">{p.fragranceNotes}</p>
        )}

        <div className="mt-auto pt-3">
          <p className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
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
          {unitPrice && <p className="text-xs text-[#6B4A35]">{unitPrice}</p>}

          <div ref={actionsRef} className="relative z-10 mt-3">
            {hasBag ? (
              <QuantityStepper value={inBag} min={0} max={Math.min(99, p.stock)} label={p.name} onChange={setQuantity} />
            ) : (
              <button
                type="button"
                disabled={!p.inStock || p.price <= 0}
                onClick={() => {
                  // The stepper and the bag bar are the confirmation, so no toast.
                  keepFocus.current = addToCart({ id: p.id, name: p.name, price: p.price, image: p.image }, true)
                }}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#5E121B] px-2 text-sm font-semibold text-[#FAF6EE] transition-colors hover:bg-[#450B12] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#5E121B] disabled:cursor-not-allowed disabled:bg-[#E6DAC4] disabled:text-[#5A3A1E]"
              >
                {p.inStock && <ShoppingBag className="h-4 w-4" aria-hidden="true" />}
                {p.inStock ? 'Add to bag' : 'Sold out'}
                <span className="sr-only">: {p.name}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Last in the tab order so the product and its price come first. */}
      <button
        type="button"
        aria-pressed={isWished}
        aria-label={`Save ${p.name} to wishlist`}
        onClick={() =>
          handleToggleWishlist({
            id: p.id,
            name: p.name,
            category: p.parentCategory,
            price: p.price,
            originalPrice: p.originalPrice,
            image: p.image,
            inStock: p.inStock,
          })
        }
        className="absolute right-1 top-1 z-10 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full focus-visible:outline-3 focus-visible:-outline-offset-2 focus-visible:outline-[#5E121B]"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E6DAC4] bg-white text-[#5E121B]">
          <Heart className={`h-4 w-4 ${isWished ? 'fill-current' : ''}`} aria-hidden="true" />
        </span>
      </button>
    </article>
  )
}
