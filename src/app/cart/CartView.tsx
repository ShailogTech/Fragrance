'use client'

import { useMemo } from 'react'
import Link from '@/components/ShopLink'
import { ChevronRight, Heart, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import { Navbar } from '@/components/Navbar'
import { Footer } from '@/components/Footer'
import { ProductImage } from '@/components/ProductImage'
import { cartSubtotal, priceCart, type PricedLine } from '@/lib/cart-pricing'
import { isProductBestSeller, isProductVisible, resolveProductDetails } from '@/lib/catalog-data'
import { useClientState } from '@/lib/client-state'
import { useToast } from '@/hooks/use-toast'
import { addToWishlist } from '@/lib/wishlist'
import { SHIPPING_EXPRESS, SHIPPING_STANDARD } from '@/lib/constants'

const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`

const PRIMARY =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#5E121B] px-6 text-sm font-bold text-[#FAF6EE] transition-colors hover:bg-[#450B12] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B88A3B]'

export function CartView({ minOrderValue }: { minOrderValue: number }) {
  const { cart, catalogProducts, catalogReady, isHydrated, session, wishlist, ...actions } = useClientState()
  const { toast } = useToast()

  const lines = useMemo(() => priceCart(cart, catalogProducts, catalogReady), [cart, catalogProducts, catalogReady])
  const subtotal = cartSubtotal(lines)
  const count = lines.reduce((n, l) => n + l.quantity, 0)
  const missing = Math.max(0, minOrderValue - subtotal)
  const hasProblem = lines.some((l) => l.problem)

  const suggestions = useMemo(() => {
    const inCart = new Set(cart.map((l) => l.id))
    return catalogProducts
      .filter((p) => isProductVisible(p) && !inCart.has(p.id) && p.stock > 0 && p.status !== 'Out of Stock')
      .map((p, i) => ({ ...resolveProductDetails(p, i), best: isProductBestSeller(p) }))
      .filter((p) => p.price > 0)
      // While below the minimum, lead with single packs that close the gap.
      .sort((a, b) =>
        missing > 0
          ? Number(b.price >= missing) - Number(a.price >= missing) || a.price - b.price
          : Number(b.best) - Number(a.best),
      )
      .slice(0, 4)
  }, [cart, catalogProducts, missing])

  const saveForLater = async (line: PricedLine) => {
    const { id, name, price, originalPrice, image } = line
    const entry = { id, name, price, originalPrice, image, inStock: !line.problem }
    // A guest is sent to sign in first, so the item must stay in the cart.
    if (!session) return actions.handleToggleWishlist(entry, '/cart')
    // Only leave the cart once the wishlist really has it.
    if (wishlist.includes(line.id) || (await addToWishlist(entry))) {
      actions.removeFromCart(line.id)
      toast({ title: 'Saved to Wishlist', description: `${line.name} moved to your wishlist.` })
    } else {
      toast({ variant: 'destructive', title: 'Could not save this item', description: 'It is still in your cart. Please try again.' })
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF6EE]">
      <Navbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {!isHydrated ? (
          // Own key, so that the browser does not count the swap as a layout shift.
          <div key="loading" className="min-h-screen" aria-busy="true">
            <h1 className="text-xl font-bold text-[#5E121B]">Your cart</h1>
          </div>
        ) : lines.length === 0 ? (
          <div key="empty" className="mx-auto max-w-xl py-14 text-center">
            <ShoppingBag className="mx-auto mb-5 h-12 w-12 text-[#B88A3B]" aria-hidden="true" />
            <h1 className="text-2xl font-bold text-[#5E121B]">Your cart is empty</h1>
            <p className="mb-6 mt-2 text-sm text-[#6B4A32]">Find a fragrance for your daily pooja, or a combo to gift.</p>
            <Link href="/collection" className={PRIMARY}>Browse the collection</Link>
          </div>
        ) : (
          <>
            <h1 className="mb-4 text-xl font-bold text-[#5E121B] sm:text-2xl">
              Your cart <span className="text-sm font-normal text-[#6B4A32]">({count} {count === 1 ? 'item' : 'items'})</span>
            </h1>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px] lg:gap-8">
              <ul className="h-fit divide-y divide-[#E6DAC4] rounded-2xl border border-[#E6DAC4] bg-white">
                {lines.map((line) => (
                  <CartRow
                    key={line.id}
                    line={line}
                    onQuantity={(delta) => actions.updateCartQuantity(line.id, delta, line.stock)}
                    onRemove={() => actions.removeFromCart(line.id)}
                    onSave={() => void saveForLater(line)}
                  />
                ))}
              </ul>

              <aside aria-label="Order summary" className="h-fit rounded-2xl border border-[#E6DAC4] bg-white p-5 lg:sticky lg:top-[calc(var(--shri-nav-h)+20px)]">
                <h2 className="text-base font-bold text-[#5E121B]">Order summary</h2>
                <dl className="mt-4 space-y-2 text-sm text-[#4A2A1E]">
                  <Row label="Subtotal" value={rupees(subtotal)} />
                  <Row label="Standard delivery" value={rupees(SHIPPING_STANDARD)} />
                  <div className="flex items-baseline justify-between border-t border-[#E6DAC4] pt-3 text-[#5E121B]">
                    <dt className="font-bold">Total</dt>
                    <dd className="text-2xl font-bold tabular-nums">{rupees(subtotal + SHIPPING_STANDARD)}</dd>
                  </div>
                </dl>
                <p className="mt-1 text-xs text-[#6B4A32]">
                  Taxes included. Express delivery ({rupees(SHIPPING_EXPRESS)}) and coupons are at checkout.
                </p>

                {missing > 0 && (
                  <div className="mt-4 rounded-lg bg-[#FBF1DC] p-3 text-sm text-[#5E121B]" role="status">
                    <p>
                      <strong>{rupees(missing)} more</strong> to reach our {rupees(minOrderValue)} minimum order.
                    </p>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#E6DAC4]" aria-hidden="true">
                      <div
                        className="h-full rounded-full bg-[#B88A3B] transition-[width] duration-300"
                        style={{ width: `${Math.min(100, (subtotal / minOrderValue) * 100)}%` }}
                      />
                    </div>
                  </div>
                )}

                {missing > 0 ? (
                  <a href="#add-more" className={`${PRIMARY} mt-4 w-full`}>Add {rupees(missing)} more</a>
                ) : hasProblem ? (
                  <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
                    Please fix the highlighted items to continue.
                  </p>
                ) : (
                  <Link href={session ? '/checkout' : '/login?next=/checkout'} className={`${PRIMARY} mt-4 w-full`}>
                    {session ? 'Checkout' : 'Sign in to check out'} <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}
              </aside>
            </div>
          </>
        )}

        {isHydrated && suggestions.length > 0 && (
          <section id="add-more" className="mt-10 scroll-mt-[calc(var(--shri-nav-h)+16px)]">
            <h2 className="text-lg font-bold text-[#5E121B]">
              {lines.length > 0 && missing > 0 ? 'Add these to reach the minimum' : 'You may also like'}
            </h2>
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {suggestions.map((p) => (
                <li key={p.id} className="flex flex-col rounded-xl border border-[#E6DAC4] bg-white p-3">
                  <Link href={`/products/${p.id}`} className="flex-1">
                    <span className="relative block aspect-square overflow-hidden rounded-lg">
                      <ProductImage src={p.image} alt="" fit="contain" sizes="(max-width: 1023px) 45vw, 280px" />
                    </span>
                    <span className="mt-2 line-clamp-2 text-sm font-semibold text-[#2D1410]">{p.name}</span>
                    <span className="mt-1 block text-sm font-bold text-[#5E121B]">{rupees(p.price)}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => actions.addToCart(p, true)}
                    aria-label={`Add ${p.name} to cart`}
                    className="mt-3 min-h-11 rounded-lg border border-[#5E121B] text-sm font-semibold text-[#5E121B] transition-colors hover:bg-[#5E121B] hover:text-[#FAF6EE]"
                  >
                    Add
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <Footer />
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  )
}

const TEXT_BUTTON = 'inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-[#6B4A32] hover:text-[#5E121B] hover:underline'

function CartRow({ line, onQuantity, onRemove, onSave }: {
  line: PricedLine
  onQuantity: (delta: number) => void
  onRemove: () => void
  onSave: () => void
}) {
  const gone = line.problem === 'unavailable' || line.problem === 'sold-out'
  const step = 'flex h-11 w-11 items-center justify-center text-[#5E121B] hover:bg-[#F5EFE4] disabled:opacity-35'
  return (
    <li className="flex gap-4 p-4 sm:p-5">
      <Link href={`/products/${line.id}`} tabIndex={-1} aria-hidden="true" className={`relative h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-[#E6DAC4] sm:h-28 sm:w-28 ${gone ? 'opacity-50' : ''}`}>
        <ProductImage src={line.image} alt="" sizes="112px" fit="contain" />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <Link href={`/products/${line.id}`} className="text-base font-semibold text-[#2D1410] hover:text-[#5E121B]">{line.name}</Link>
          {!gone && <p className="shrink-0 text-base font-bold tabular-nums text-[#5E121B]">{rupees(line.price * line.quantity)}</p>}
        </div>
        {!gone && (
          <p className="mt-0.5 text-sm text-[#6B4A32]">
            {rupees(line.price)} each{' '}
            {line.originalPrice > line.price && <s className="text-xs">MRP {rupees(line.originalPrice)}</s>}
          </p>
        )}

        {line.problem && (
          <p className="mt-2 text-sm font-medium text-red-700">
            {line.problem === 'unavailable' && 'No longer sold. Please remove it to continue.'}
            {line.problem === 'sold-out' && 'Sold out right now. Save it for later or remove it to continue.'}
            {line.problem === 'too-many' && (
              <>
                Only {line.stock} left.{' '}
                <button type="button" className="min-h-11 underline" onClick={() => onQuantity((line.stock ?? 1) - line.quantity)}>
                  Change quantity to {line.stock}
                </button>
              </>
            )}
          </p>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
          {!gone && (
            <div role="group" aria-label={`Quantity of ${line.name}`} className="inline-flex items-center overflow-hidden rounded-full border border-[#D9C7A8]">
              <button type="button" className={step} disabled={line.quantity <= 1} onClick={() => onQuantity(-1)} aria-label="Decrease quantity">
                <Minus className="h-4 w-4" />
              </button>
              <span aria-live="polite" className="w-8 text-center text-sm font-semibold tabular-nums text-[#5E121B]">{line.quantity}</span>
              <button type="button" className={step} disabled={line.quantity >= Math.min(99, line.stock ?? 99)} onClick={() => onQuantity(1)} aria-label="Increase quantity">
                <Plus className="h-4 w-4" />
              </button>
            </div>
          )}
          {line.problem !== 'unavailable' && (
            <button type="button" onClick={onSave} className={TEXT_BUTTON} aria-label={`Save ${line.name} for later`}>
              <Heart className="h-4 w-4" aria-hidden="true" /> Save for later
            </button>
          )}
          <button type="button" onClick={onRemove} className={TEXT_BUTTON} aria-label={`Remove ${line.name}`}>
            <Trash2 className="h-4 w-4" aria-hidden="true" /> Remove
          </button>
        </div>
      </div>
    </li>
  )
}
