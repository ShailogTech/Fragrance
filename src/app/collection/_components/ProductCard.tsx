'use client'

import { useEffect, useRef } from 'react'
import Link from '@/components/ShopLink'
import { Heart, ShoppingBag } from 'lucide-react'
import { ProductImage } from '@/components/ProductImage'
import { useClientState } from '@/lib/client-state'
import { BRAND_LOGO_URL, resolveUnitPrice, type ProductDetailsView } from '@/lib/catalog-data'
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
    <article className="shri-curved-card">
      <div className="shri-curved-image">
        <ProductImage
          src={p.image}
          alt=""
          sizes="(max-width: 767px) 46vw, (max-width: 1023px) 31vw, 290px"
          fit={p.image === BRAND_LOGO_URL ? "contain" : "cover"}
          priority={priority}
          className={p.inStock ? '' : 'opacity-60'}
        />
        <span className="shri-card-tag">{p.subcategory || p.parentCategory}</span>
        {!p.inStock && (
          <span className="shri-card-sold">
            Sold out
          </span>
        )}
      </div>

      <div className="shri-curved-content">
        <div className="shri-curved-head">
          <Heading>{p.name}</Heading>
          <div className="shri-curved-price">₹{p.price}</div>
        </div>
        {saving > 0 && <p className="shri-curved-savings"><s><span className="sr-only">MRP </span>₹{p.originalPrice}</s><span>Save ₹{saving}</span></p>}
        {p.fragranceNotes && <p className="shri-curved-notes">{p.fragranceNotes}</p>}
        {unitPrice && <p className="shri-curved-unit">{unitPrice}</p>}
        <div className="shri-curved-actions">
          <Link href={`/products/${p.id}`} aria-label={`View product: ${p.name}`} className="shri-curved-view">View product <b aria-hidden="true">→</b></Link>
          <div ref={actionsRef} className="shri-curved-buy">
            {hasBag ? (
              <QuantityStepper value={inBag} min={0} max={Math.min(99, p.stock)} label={p.name} onChange={setQuantity} />
            ) : (
              <button
                type="button"
                aria-label={p.inStock ? `Add to bag: ${p.name}` : `Sold out: ${p.name}`}
                disabled={!p.inStock || p.price <= 0}
                onClick={() => {
                  // The stepper and the bag bar are the confirmation, so no toast.
                  keepFocus.current = addToCart({ id: p.id, name: p.name, price: p.price, image: p.image }, true)
                }}
                className="shri-curved-add"
              >
                {p.inStock && <ShoppingBag className="h-4 w-4" aria-hidden="true" />}
                {p.inStock ? '+ Bag' : 'Sold out'}
                <span className="sr-only">{p.inStock ? ` Add to bag: ${p.name}` : `: ${p.name}`}</span>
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
        className="shri-curved-fav"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E6DAC4] bg-white text-[#5E121B]">
          <Heart className={`h-4 w-4 ${isWished ? 'fill-current' : ''}`} aria-hidden="true" />
        </span>
      </button>
    </article>
  )
}
