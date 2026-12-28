'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import Link from '@/components/ShopLink'
import { Check, ChevronLeft, ChevronRight, Heart, MessageCircle, Share2, ShoppingBag, Star, ZoomIn, ZoomOut } from 'lucide-react'
import {
  BagProgress,
  BottomBarSpacer,
  useBottomBarSpace,
} from '@/app/collection/_components/BagProgress'
import { OrderFacts } from '@/app/collection/_components/OrderFacts'
import { ProductCard } from '@/app/collection/_components/ProductCard'
import { QuantityStepper } from '@/app/collection/_components/QuantityStepper'
import { Footer } from '@/components/Footer'
import { Navbar } from '@/components/Navbar'
import { ProductImage } from '@/components/ProductImage'
import { getProductGallery, type GalleryItem } from '@/lib/product-gallery'
import { trackAnalyticsEvent } from '@/lib/analytics-client'
import { useClientState } from '@/lib/client-state'
import {
  isProductVisible,
  resolveProductDetails,
  resolveUnitPrice,
  sortCatalogProducts,
  type AdminProduct,
  type ProductDetailsView as ProductDetails,
} from '@/lib/catalog-data'
import { buildWhatsAppClickToChatUrl } from '@/lib/whatsapp'

const focusRing = 'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#5E121B]'
const textLink = `font-semibold text-[#5E121B] underline underline-offset-4 hover:text-[#8A4B12] ${focusRing}`
const LOW_STOCK = 10

/** Products from other categories first: a cup beside sticks, a combo beside a cup. */
function suggest(catalog: AdminProduct[], product: ProductDetails) {
  const others = sortCatalogProducts(catalog)
    .filter((p) => p.id !== product.id && isProductVisible(p))
    .map((p) => resolveProductDetails(p))
    .filter((p) => p.inStock)
  const byCategory = new Map<string, ProductDetails[]>()
  for (const p of others) {
    if (p.parentCategory === product.parentCategory) continue
    byCategory.set(p.parentCategory, [...(byCategory.get(p.parentCategory) ?? []), p])
  }
  const lists = [...byCategory.values()]
  const pairs: ProductDetails[] = []
  for (let i = 0; pairs.length < 4 && lists.some((l) => l[i]); i++) {
    for (const list of lists) if (list[i] && pairs.length < 4) pairs.push(list[i])
  }
  const similar = others
    .filter((p) => p.parentCategory === product.parentCategory)
    .sort((a, b) => Number(b.subcategory === product.subcategory) - Number(a.subcategory === product.subcategory))
    .slice(0, 4)
  return { pairs, similar }
}

function GalleryArt({ item, name, priority = false, thumbnail = false }: { item: GalleryItem; name: string; priority?: boolean; thumbnail?: boolean }) {
  const sizes = thumbnail ? '64px' : '(max-width: 1023px) 94vw, 580px'
  const alt = thumbnail ? '' : `${name}: ${item.label}`
  if (item.kind === 'mood' && item.pack) return (
    <>
      <ProductImage src={item.src} alt={thumbnail ? '' : 'Illustrative scent-inspired atmosphere'} sizes={sizes} fit="cover" priority={priority} />
      <div className="absolute bottom-[9%] right-[8%] top-[12%] w-[49%] overflow-hidden rounded-lg border-2 border-[#f5e8d0] bg-[#f5e8d0] shadow-lg">
        <ProductImage src={item.pack} alt={thumbnail ? '' : `${name}: actual product photo`} sizes={thumbnail ? '32px' : '(max-width: 1023px) 47vw, 290px'} fit="cover" />
      </div>
    </>
  )
  return <ProductImage src={item.src} alt={alt} sizes={sizes} fit={item.kind === 'illustration' || item.kind === 'detail' ? 'cover' : 'contain'} priority={priority}
    className={item.kind === 'detail' ? 'scale-[1.3]' : ''} />
}

const clampZoom = (value: number) => Math.max(1, Math.min(3, value))

function Gallery({ product }: { product: ProductDetails }) {
  const [index, setIndex] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [hovered, setHovered] = useState(false)
  const [origin, setOrigin] = useState({ x: 50, y: 50 })
  const touches = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ distance: number; scale: number } | null>(null)
  const drag = useRef<{ x: number; y: number; origin: { x: number; y: number } } | null>(null)
  const { name } = product
  const items = getProductGallery(product)
  const current = Math.min(index, items.length - 1)
  const item = items[current]
  const many = items.length > 1
  const zoomed = zoom > 1
  const scale = zoomed ? zoom : hovered ? 1.7 : 1
  const show = (next: number) => {
    setZoom(1); setHovered(false); setOrigin({ x: 50, y: 50 })
    touches.current.clear(); pinch.current = null; drag.current = null
    setIndex((next + items.length) % items.length)
  }
  const zoomToggle = () => { setHovered(false); setOrigin({ x: 50, y: 50 }); setZoom(z => z > 1 ? 1 : 1.8) }
  const pointerPosition = (e: ReactPointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    return { x: Math.max(0, Math.min(100, (e.clientX - box.left) / box.width * 100)), y: Math.max(0, Math.min(100, (e.clientY - box.top) / box.height * 100)) }
  }
  const distance = () => {
    const [a,b] = [...touches.current.values()]
    return a && b ? Math.hypot(a.x-b.x, a.y-b.y) : 0
  }
  const pointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch') return
    touches.current.set(e.pointerId,{ x:e.clientX, y:e.clientY })
    if (touches.current.size === 2) { pinch.current = { distance: Math.max(1, distance()), scale: zoom }; drag.current = null }
    else if (zoomed) drag.current = { x:e.clientX, y:e.clientY, origin }
    if (zoomed || touches.current.size === 2) e.currentTarget.setPointerCapture(e.pointerId)
  }
  const pointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') { setHovered(true); setOrigin(pointerPosition(e)); return }
    if (!touches.current.has(e.pointerId)) return
    touches.current.set(e.pointerId,{ x:e.clientX, y:e.clientY })
    if (pinch.current && touches.current.size >= 2) {
      setZoom(clampZoom(pinch.current.scale * distance()/pinch.current.distance)); return
    }
    if (drag.current && zoomed) {
      const box=e.currentTarget.getBoundingClientRect(), a=drag.current
      setOrigin({ x: Math.max(0,Math.min(100,a.origin.x - (e.clientX-a.x)/box.width*100)), y: Math.max(0,Math.min(100,a.origin.y - (e.clientY-a.y)/box.height*100)) })
    }
  }
  const pointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    touches.current.delete(e.pointerId); pinch.current = null; drag.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
  }
  const round = `absolute z-10 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#D9C7A8] bg-white text-[#5E121B] hover:border-[#5E121B] ${focusRing}`

  return (
    <div role="group" aria-label="Product images" onKeyDown={(e) => {
      if (e.key === 'Escape') { setZoom(1); setHovered(false); setOrigin({x:50,y:50}); return }
      if (!many) return
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(current - 1) }
      else if (e.key === 'ArrowRight') { e.preventDefault(); show(current + 1) }
    }}>
      <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-[#E6DAC4] bg-[#F5EFE4]">
        <div className="absolute inset-0 overflow-hidden" style={{touchAction: zoomed ? 'none' : 'pan-y'}}
          onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}
          onPointerLeave={e=> { if(e.pointerType==='mouse')setHovered(false) }}>
          <div data-gallery-scale={scale.toFixed(2)} className="absolute inset-0 motion-safe:transition-transform motion-safe:duration-150" style={{transform:`scale(${scale})`,transformOrigin:`${origin.x}% ${origin.y}%`}}>
            <GalleryArt key={item.key} item={item} name={name} priority={current===0} />
          </div>
        </div>
        <button type="button" onClick={zoomToggle} aria-pressed={zoomed} aria-label={zoomed?'Reset image zoom':'Zoom image'} className={`${round} right-3 top-3`}>
          {zoomed ? <ZoomOut className="h-5 w-5" aria-hidden="true" /> : <ZoomIn className="h-5 w-5" aria-hidden="true" />}
        </button>
        {zoomed && <div className="absolute right-3 top-16 z-10 flex flex-col gap-2"><button aria-label="Increase image zoom" type="button" onClick={()=>setZoom(z=>clampZoom(z+.4))} className={`grid h-11 w-11 place-items-center rounded-full border bg-white text-xl ${focusRing}`}>+</button><button aria-label="Decrease image zoom" type="button" onClick={()=>setZoom(z=>clampZoom(z-.4))} className={`grid h-11 w-11 place-items-center rounded-full border bg-white text-xl ${focusRing}`}>−</button></div>}
        {many && <>
          <button type="button" onClick={() => show(current - 1)} aria-label="Previous image" className={`${round} left-3 top-1/2 -translate-y-1/2`}><ChevronLeft className="h-5 w-5" aria-hidden="true" /></button>
          <button type="button" onClick={() => show(current + 1)} aria-label="Next image" className={`${round} right-3 top-1/2 -translate-y-1/2`}><ChevronRight className="h-5 w-5" aria-hidden="true" /></button>
        </>}
      </div>
      <p className="mt-2 text-xs font-semibold leading-relaxed text-[#6B4A32]" aria-live="polite">{current+1}/{items.length} · {item.label}</p>
      <p className="mt-1 text-xs text-[#6B4A32]">Hover to magnify, or tap the zoom button. Pinch/drag the image on touchscreens.</p>
      {many && <div className="mt-3 flex gap-2 overflow-x-auto p-1">
        {items.map((entry,i) => <button key={entry.key} type="button" onClick={()=>show(i)} aria-label={`Show image ${i+1}: ${entry.label}`} aria-current={i===current?'true':undefined}
          className={`relative h-16 w-16 shrink-0 cursor-pointer overflow-hidden rounded-lg border-2 bg-[#F5EFE4] ${focusRing} ${i===current?'border-[#5E121B]':'border-[#E6DAC4] hover:border-[#8A6A3B]'}`}>
          <GalleryArt item={entry} name={name} thumbnail />
        </button>)}
      </div>}
    </div>
  )
}

interface RatingState {
  rating: number | null
  ratingCount: number
  userRating: number | null
  canRate: boolean
}

/** Ratings from delivered orders. Nothing is shown until there is one. */
function Ratings({ product }: { product: ProductDetails }) {
  const { session } = useClientState()
  const [state, setState] = useState<RatingState | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    fetch(`/api/products/${product.id}/rating`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: (RatingState & { ok: boolean }) | null) => {
        if (active && data?.ok) setState(data)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [product.id, session?.email])

  const rate = async (rating: number) => {
    setBusy(true)
    setMessage('')
    try {
      const res = await fetch(`/api/products/${product.id}/rating`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating }),
      })
      const data = (await res.json().catch(() => null)) as (RatingState & { ok: boolean; error?: string }) | null
      if (res.ok && data?.ok) {
        setState(data)
        setMessage(`You rated this ${rating} out of 5.`)
      } else {
        setMessage(data?.error || 'Your rating was not saved. Please try again.')
      }
    } catch {
      setMessage('You seem to be offline. Your rating was not saved.')
    } finally {
      setBusy(false)
    }
  }

  const count = state?.ratingCount ?? 0
  return (
    <div className="border-t border-[#E6DAC4] pt-5">
      <h2 className="text-base font-semibold text-[#5E121B]">Customer ratings</h2>
      {state?.rating && count > 0 ? (
        <p className="mt-1 flex items-center gap-1.5 text-sm text-[#3D1D17]">
          <Star className="h-4 w-4 fill-[#B88A3B] text-[#8A6A3B]" aria-hidden="true" />
          {state.rating.toFixed(1)} out of 5, from {count} {count === 1 ? 'customer' : 'customers'}
        </p>
      ) : (
        <p className="mt-1 text-sm text-[#5A3A1E]">No ratings yet. Customers can rate this once it is delivered.</p>
      )}
      {state?.canRate && (
        <div role="group" aria-label={`Rate ${product.name}`} className="-ml-2 mt-1 flex">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              disabled={busy}
              onClick={() => void rate(star)}
              aria-label={`${star} out of 5`}
              aria-pressed={state.userRating === star}
              className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg disabled:opacity-50 ${focusRing}`}
            >
              <Star
                className={`h-6 w-6 text-[#8A6A3B] ${star <= (state.userRating ?? 0) ? 'fill-[#B88A3B]' : ''}`}
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      )}
      <p role="status" className="text-sm text-[#5A3A1E]">
        {message}
      </p>
    </div>
  )
}

function ShareButton({ name }: { name: string }) {
  const [note, setNote] = useState('')
  const share = async () => {
    const url = window.location.href
    try {
      if (navigator.share) {
        await navigator.share({ title: name, url })
      } else {
        await navigator.clipboard.writeText(url)
        setNote('Link copied')
        setTimeout(() => setNote(''), 2500)
      }
    } catch (e) {
      // Closing the share sheet is not an error.
      if ((e as Error).name !== 'AbortError') setNote('Copy the link from the address bar')
    }
  }
  return (
    <span className="inline-flex items-center">
      <button
        type="button"
        onClick={() => void share()}
        className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm font-semibold text-[#5E121B] hover:bg-[#F4EBDC] ${focusRing}`}
      >
        <Share2 className="h-4 w-4" aria-hidden="true" /> Share
      </button>
      <span role="status" className="text-sm text-[#5A3A1E]">
        {note}
      </span>
    </span>
  )
}

export function ProductDetailsView({ productId }: { productId: number }) {
  const { cart, wishlist, catalogProducts, addToCart, handleToggleWishlist } = useClientState()
  const product = useMemo(() => {
    const match = catalogProducts.find((p) => p.id === productId && isProductVisible(p))
    return match ? resolveProductDetails(match) : null
  }, [catalogProducts, productId])

  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#2D0F13]">
      <Navbar />
      {product ? (
        <ProductPage
          product={product}
          catalog={catalogProducts}
          inBag={cart.find((i) => i.id === product.id)?.quantity ?? 0}
          subtotal={cart.reduce((sum, i) => sum + i.price * i.quantity, 0)}
          isWished={wishlist.includes(product.id)}
          onAdd={(quantity) =>
            addToCart(
              { id: product.id, name: product.name, price: product.price, image: product.image },
              true,
              quantity,
            )
          }
          onWish={() =>
            handleToggleWishlist({ ...product, category: product.parentCategory }, `/products/${product.id}`)
          }
        />
      ) : (
        <>
        <main className="mx-auto max-w-xl px-4 py-20 text-center">
          <h1 className="text-2xl font-semibold text-[#5E121B]">This product is no longer available</h1>
          <p className="mt-3">
            <Link href="/collection" className={textLink}>
              See all fragrances
            </Link>
          </p>
        </main>
        <Footer />
        </>
      )}
    </div>
  )
}

interface ProductPageProps {
  product: ProductDetails
  catalog: AdminProduct[]
  inBag: number
  subtotal: number
  isWished: boolean
  onAdd: (quantity: number) => boolean
  onWish: () => void
}

function ProductPage({ product, catalog, inBag, subtotal, isWished, onAdd, onWish }: ProductPageProps) {
  const [quantity, setQuantity] = useState(1)
  const [status, setStatus] = useState('')
  const [buyBoxVisible, setBuyBoxVisible] = useState(true)
  const buyBoxRef = useRef<HTMLDivElement>(null)
  const { pairs, similar } = useMemo(() => suggest(catalog, product), [catalog, product])

  const canAdd = Math.max(0, Math.min(99, product.stock) - inBag)
  const packs = Math.min(quantity, Math.max(1, canAdd))
  const total = product.price * packs
  const saving = product.originalPrice - product.price
  const unitPrice = resolveUnitPrice(product)
  const purchasable = product.inStock && product.price > 0
  const words = `${product.weight} ${product.fragranceNotes} ${product.subcategory}`
  const mixable = /choose any|customi[sz]able/i.test(words)
  const mentionsCharcoal = /charcoal/i.test([product.description, ...product.benefits].join(' '))
  const whatsapp = (text: string) => buildWhatsAppClickToChatUrl(`Hello Shri Fragrance! ${text}`)

  useEffect(() => {
    trackAnalyticsEvent({
      type: 'product_view',
      productId: product.id,
      productName: product.name,
      value: product.price,
    })
    // One view per visit, not one per catalog refresh.
  }, [product.id])

  // The bar at the bottom of phones stands in while the buy box is off screen.
  useEffect(() => {
    const box = buyBoxRef.current
    if (!box) return
    const observer = new IntersectionObserver(([entry]) => setBuyBoxVisible(entry.isIntersecting))
    observer.observe(box)
    return () => observer.disconnect()
  }, [])
  const showBar = purchasable && !buyBoxVisible
  useBottomBarSpace(showBar)

  const add = useCallback(() => {
    if (!onAdd(packs)) return
    setStatus(`Added ${packs} ${packs === 1 ? 'pack' : 'packs'} to your bag.`)
    setQuantity(1)
  }, [onAdd, packs])

  const specs = [
    { label: 'Fragrance', value: product.fragranceNotes },
    { label: 'Burn time', value: product.burnTime },
    { label: 'Pack', value: /^standard pack$/i.test(product.weight) ? '' : product.weight },
    { label: 'Sticks', value: product.numberOfSticks ? String(product.numberOfSticks) : '' },
  ].filter((s) => s.value)

  const primary = `flex h-12 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#5E121B] px-4 text-[15px] font-semibold text-[#FAF6EE] transition-colors hover:bg-[#450B12] disabled:cursor-not-allowed disabled:bg-[#E6DAC4] disabled:text-[#5A3A1E] ${focusRing}`

  return (
    <>
      <main className="mx-auto max-w-7xl px-4 pb-12 pt-3 sm:px-6 sm:pt-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-3 text-[13px] text-[#6B4A35] sm:mb-5">
          <ol className="flex items-center gap-x-2 whitespace-nowrap">
            <li>
              <Link href="/collection" className={`inline-flex min-h-6 items-center hover:underline ${focusRing}`}>
                Shop
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link
                href={`/collection?category=${encodeURIComponent(product.parentCategory)}`}
                className={`inline-flex min-h-6 items-center hover:underline ${focusRing}`}
              >
                {product.parentCategory}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="min-w-0 truncate">
              {product.name}
            </li>
          </ol>
        </nav>

        <div className="grid gap-6 lg:grid-cols-2 lg:gap-12">
          <div className="min-w-0 lg:sticky lg:top-[calc(var(--shri-nav-h)+16px)] lg:self-start">
            <Gallery product={product} />
          </div>

          <div className="min-w-0 space-y-6">
            <div>
              <h1 className="text-balance text-2xl font-semibold leading-tight text-[#3D0D14] sm:text-3xl lg:text-[34px]">
                {product.name}
              </h1>
              {product.fragranceNotes && (
                <p className="mt-2 text-[15px] leading-relaxed text-[#5A3A1E]">{product.fragranceNotes}</p>
              )}
              <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 tabular-nums">
                <span className="text-3xl font-bold text-[#5E121B]">₹{product.price}</span>
                {saving > 0 && (
                  <>
                    <s className="text-base text-[#6B4A35]">
                      <span className="sr-only">MRP </span>₹{product.originalPrice}
                    </s>
                    <span className="text-sm font-semibold text-emerald-800">Save ₹{saving}</span>
                  </>
                )}
                {unitPrice && <span className="text-sm text-[#6B4A35]">{unitPrice}</span>}
              </p>
              <p className="mt-1 text-sm text-[#5A3A1E]">
                <span className={`font-semibold ${product.inStock ? 'text-emerald-800' : 'text-red-800'}`}>
                  {!product.inStock
                    ? 'Sold out'
                    : product.stock <= LOW_STOCK
                      ? `Only ${product.stock} left in stock`
                      : 'In stock'}
                </span>
              </p>
            </div>

            {mixable && (
              <p className="border-l-2 border-[#B88A3B] pl-3 text-sm leading-relaxed text-[#3D1D17]">
                You choose the fragrances in this pack.{' '}
                <a
                  href={whatsapp(`I would like to choose the fragrances for ${product.name}.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={textLink}
                >
                  Tell us your choice on WhatsApp
                </a>{' '}
                before you order.
              </p>
            )}

            <div ref={buyBoxRef} className="space-y-4 rounded-xl border border-[#D9C7A8] bg-white p-4 sm:p-5">
              {purchasable ? (
                <>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-sm font-semibold text-[#3D0D14]">Packs</span>
                    <QuantityStepper
                      value={packs}
                      max={Math.max(1, canAdd)}
                      label={product.name}
                      onChange={setQuantity}
                      className="w-36"
                    />
                    <div className="flex gap-2">
                      {[5, 10].filter((n) => n <= canAdd).map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setQuantity(n)}
                          aria-pressed={packs === n}
                          aria-label={`${n} packs`}
                          className={`h-11 min-w-11 cursor-pointer rounded-lg border px-3 text-sm font-semibold tabular-nums ${focusRing} ${
                            packs === n
                              ? 'border-[#5E121B] bg-[#5E121B] text-[#FAF6EE]'
                              : 'border-[#8A6A3B] bg-white text-[#5E121B] hover:border-[#5E121B]'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <button type="button" onClick={add} disabled={canAdd === 0} className={`${primary} sm:flex-1`}>
                      <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                      {canAdd === 0 ? 'All available packs are in your bag' : `Add to bag: ₹${total}`}
                    </button>
                    {subtotal > 0 && (
                      <Link
                        href="/cart"
                        className={`flex h-12 items-center justify-center rounded-lg border border-[#5E121B] px-5 text-[15px] font-semibold text-[#5E121B] hover:bg-[#FAF6EE] ${focusRing}`}
                      >
                        View bag
                      </Link>
                    )}
                  </div>
                  <p role="status" className="flex items-center gap-1.5 text-sm font-medium text-emerald-800 empty:hidden">
                    {status && <Check className="h-4 w-4" aria-hidden="true" />}
                    {status}
                  </p>
                  {subtotal > 0 && (
                    <div className="text-[#3D0D14]">
                      <BagProgress subtotal={subtotal} />
                    </div>
                  )}
                </>
              ) : (
                <p className="text-sm leading-relaxed text-[#3D1D17]">
                  {product.inStock ? 'This product has no price yet.' : 'This is sold out right now.'}{' '}
                  <a
                    href={whatsapp(`Please tell me when ${product.name} is available.`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={textLink}
                  >
                    Ask us on WhatsApp
                  </a>{' '}
                  when it will be back.
                </p>
              )}
              <OrderFacts />
            </div>

            <div className="-ml-2 -mt-3 flex flex-wrap items-center">
              <button
                type="button"
                onClick={onWish}
                aria-pressed={isWished}
                className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm font-semibold text-[#5E121B] hover:bg-[#F4EBDC] ${focusRing}`}
              >
                <Heart className={`h-4 w-4 ${isWished ? 'fill-current' : ''}`} aria-hidden="true" />
                {isWished ? 'Saved' : 'Save'}<span className="sr-only"> to wishlist</span>
              </button>
              <ShareButton name={product.name} />
              <a
                href={whatsapp(`I have a question about ${product.name}.`)}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-[#5E121B] hover:bg-[#F4EBDC] ${focusRing}`}
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" /> Ask us
              </a>
            </div>

            {(product.description || product.benefits.length > 0) && (
              <div className="border-t border-[#E6DAC4] pt-5">
                <h2 className="text-base font-semibold text-[#5E121B]">About this product</h2>
                {product.description && (
                  <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-[#3D1D17]">{product.description}</p>
                )}
                {product.benefits.length > 0 && (
                  <ul className="mt-3 max-w-prose list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-[#3D1D17] marker:text-[#B88A3B]">
                    {product.benefits.map((benefit) => (
                      <li key={benefit}>{benefit}</li>
                    ))}
                  </ul>
                )}
                {mentionsCharcoal && (
                  <p className="mt-3 text-sm">
                    <Link href="/carbon-free" className={textLink}>
                      What charcoal-free means
                    </Link>
                  </p>
                )}
              </div>
            )}

            {specs.length > 0 && (
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t border-[#E6DAC4] pt-5 text-[15px]">
                {specs.map((s) => (
                  <div key={s.label} className="contents">
                    <dt className="text-[#6B4A35]">{s.label}</dt>
                    <dd className="text-[#3D0D14]">{s.value}</dd>
                  </div>
                ))}
              </dl>
            )}

            <Ratings product={product} />

            <p className="border-t border-[#E6DAC4] pt-5 text-sm leading-relaxed text-[#3D1D17]">
              Questions about delivery, a damaged pack or a return?{' '}
              <a href={whatsapp(`I have a question about ${product.name}.`)} target="_blank" rel="noopener noreferrer" className={textLink}>
                Message us on WhatsApp
              </a>{' '}
              or call{' '}
              <a href="tel:+919080321831" className={`whitespace-nowrap ${textLink}`}>
                +91 90803 21831
              </a>
              .
            </p>
          </div>
        </div>

        {[
          { title: 'Pair it with', products: pairs },
          { title: `More ${product.parentCategory.toLowerCase()}`, products: similar },
        ].map(
          (row) =>
            row.products.length > 0 && (
              <section key={row.title} aria-label={row.title} className="mt-12">
                <h2 className="mb-4 text-xl font-semibold text-[#5E121B] sm:text-2xl">{row.title}</h2>
                <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
                  {row.products.map((p) => (
                    <ProductCard key={p.id} product={p} headingLevel="h3" />
                  ))}
                </div>
              </section>
            ),
        )}
      </main>

      <Footer />
      {purchasable && <BottomBarSpacer className="lg:hidden" />}

      {showBar && (
        <section
          aria-label="Buy this product"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-[#B88A3B]/60 bg-[#3D0D14] pb-[env(safe-area-inset-bottom)] text-[#FAF6EE] lg:hidden"
        >
          <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              {subtotal > 0 ? (
                <BagProgress subtotal={subtotal} />
              ) : (
                <>
                  <p className="text-lg font-bold leading-tight tabular-nums">₹{total}</p>
                  <p className="truncate text-xs text-[#EBDEC7]">{packs === 1 ? product.name : `${packs} packs`}</p>
                </>
              )}
            </div>
            {inBag > 0 ? (
              <Link
                href="/cart"
                className="flex h-11 shrink-0 items-center rounded-lg bg-[#FAF6EE] px-4 text-sm font-semibold text-[#5E121B] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#E5C16C]"
              >
                View bag
              </Link>
            ) : (
              <button
                type="button"
                onClick={add}
                className="flex h-11 shrink-0 cursor-pointer items-center rounded-lg bg-[#FAF6EE] px-4 text-sm font-semibold text-[#5E121B] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#E5C16C]"
              >
                Add to bag
              </button>
            )}
          </div>
        </section>
      )}
    </>
  )
}
