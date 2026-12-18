'use client'

import { useEffect, useState, useCallback, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ShoppingBag, Trash2, Plus, Minus, ShieldCheck, Truck,
  RotateCcw, Sparkles, ChevronRight, Flame, Heart,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { useToast } from '@/hooks/use-toast'
import { getSession, logout } from '@/lib/auth'
import { authHeaders } from '@/lib/client-auth'
import { MIN_ORDER_VALUE, SHIPPING_STANDARD } from '@/lib/constants'
import { Navbar } from '@/components/Navbar'
import { Footer } from '@/components/Footer'
import { ProductImage } from '@/components/ProductImage'
import {
  resolveProductDetails,
  resolveProductOriginalPrice,
} from '@/lib/catalog-data'
import { ClientStateProvider, useClientState } from '@/lib/client-state'

function CartContent() {
  const router = useRouter()
  const { toast } = useToast()
  const {
    session,
    cart,
    cartCount,
    catalogProducts,
    updateCartQuantity,
    removeFromCart,
    handleToggleWishlist,
    wishlist,
  } = useClientState()
  const [hydrated, setHydrated] = useState(false)
  const [checkingAuth, setCheckingAuth] = useState(false)

  useEffect(() => {
    queueMicrotask(() => setHydrated(true))
  }, [])

  const items = useMemo(() => {
    const byId = new Map(
      catalogProducts.map((p, idx) => [p.id, resolveProductDetails(p, idx)]),
    )
    return cart.map((item) => {
      const live = byId.get(item.id)
      const fallback = {
        id: item.id,
        name: item.name,
        price: item.price,
        originalPrice: resolveProductOriginalPrice({ price: String(item.price) }, item.price),
        stock: undefined,
      }
      const resolved = live
        ? {
            id: item.id,
            name: live.name || item.name,
            price: live.price || item.price,
            originalPrice: live.originalPrice,
            stock: live.stock,
          }
        : fallback
      return { ...item, ...resolved }
    })
  }, [cart, catalogProducts])

  const updateQty = useCallback(
    (id: number, delta: number, stockLimit?: number) => updateCartQuantity(id, delta, stockLimit),
    [updateCartQuantity],
  )

  const removeItem = useCallback(
    (id: number) => removeFromCart(id),
    [removeFromCart],
  )

  const moveToWishlist = useCallback(
    (item: { id: number; name: string; price: number; originalPrice?: number; image: string }) => {
      if (!wishlist.includes(item.id)) {
        handleToggleWishlist({
          id: item.id,
          name: item.name,
          price: item.price,
          originalPrice: item.originalPrice ?? item.price,
          image: item.image,
        })
      }
      removeFromCart(item.id)
      toast({
        title: 'Saved for later',
        description: `${item.name} moved to your wishlist.`,
      })
    },
    [handleToggleWishlist, removeFromCart, toast, wishlist],
  )

  const subtotal = useMemo(
    () => items.reduce((s, i) => s + Math.max(0, i.price) * Math.max(1, i.quantity), 0),
    [items],
  )
  const shipping = subtotal === 0 ? 0 : SHIPPING_STANDARD
  const total = Math.max(0, subtotal + shipping)
  const totalCount = cartCount

  const handleCheckout = useCallback(async () => {
    if (subtotal < MIN_ORDER_VALUE) {
      toast({
        title: `Minimum order is ₹${MIN_ORDER_VALUE}`,
        description: `Add ₹${MIN_ORDER_VALUE - subtotal} more to proceed to checkout.`,
        variant: 'destructive',
      })
      return
    }
    const activeSession = session ?? getSession()
    if (!activeSession) {
      toast({
        title: 'Sign in required',
        description: 'Please sign in or create an account to continue to checkout.',
      })
      router.push('/login?next=/checkout')
      return
    }
    setCheckingAuth(true)
    try {
      const res = await fetch('/api/auth/me', { headers: await authHeaders() })
      if (res.status === 401) {
        await logout()
        toast({
          title: 'Session expired',
          description: 'Please sign in again to complete your checkout.',
        })
        router.push('/login?next=/checkout')
        return
      }
    } catch {
      // Offline/network fallback: let /checkout verify once reachable
    } finally {
      setCheckingAuth(false)
    }
    router.push('/checkout')
  }, [router, session, subtotal, toast])

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF6EE]">
        <div className="w-10 h-10 rounded-full border-4 border-[#5E121B] border-t-transparent animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#FAF6EE]">
      <Navbar />

      {items.length === 0 ? (
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-20 text-center">
          <div className="w-24 h-24 rounded-full bg-[#D4A853]/10 flex items-center justify-center mx-auto mb-6">
            <ShoppingBag className="w-12 h-12 text-[#D4A853]/50" />
          </div>
          <h2 className="text-2xl font-bold text-[#5E121B] mb-2">Your cart is empty</h2>
          <p className="text-sm text-[#5E121B]/60 mb-6">
            Discover sacred fragrances handcrafted from temple traditions.
          </p>
          <Link href="/collection">
            <Button className="bg-[#5E121B] text-[#FAF6EE] hover:bg-[#450B12] border border-[#B88A3B]/30 font-semibold px-8 h-11">
              <Sparkles className="w-4 h-4 mr-2" /> Explore Collection
            </Button>
          </Link>
        </div>
      ) : (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8">
            {/* ITEMS */}
            <section className="space-y-4">
              <div className="bg-white rounded-2xl border border-[#E6DAC4] shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E6DAC4] flex items-center justify-between">
                  <h2 className="text-lg font-bold text-[#5E121B]">
                    Shopping Cart <span className="text-sm font-normal text-[#5E121B]/55">— {totalCount} {totalCount === 1 ? 'item' : 'items'}</span>
                  </h2>
                  <span className="text-xs text-[#5E121B]/55 hidden sm:block">Prices include all taxes</span>
                </div>

                <ul className="divide-y divide-[#E6DAC4]">
                  {items.map((item) => (
                    <li key={item.id} className="p-4 sm:p-6 flex flex-col sm:flex-row gap-4 group">
                      <div className="relative w-28 h-28 sm:w-32 sm:h-32 shrink-0 rounded-xl bg-white border border-[#E6DAC4] overflow-hidden">
                        <ProductImage
                          src={item.image}
                          alt={item.name}
                          sizes="(max-width: 640px) 112px, 128px"
                        />
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col sm:flex-row gap-4">
                        <div className="flex-1 min-w-0">
                          <h3 className="text-base font-semibold text-[#2D1410] line-clamp-2">{item.name}</h3>
                          <p className="text-xs text-[#7A5C38] mt-0.5 flex items-center gap-1">
                            <Flame className="w-3 h-3 text-[#B88A3B]" /> Temple Grade · In stock
                          </p>
                          <div className="flex items-baseline gap-2 mt-3">
                            <p className="text-lg font-bold text-[#5E121B] tabular-nums">₹{item.price}</p>
                            {item.originalPrice > item.price && (
                              <span className="text-xs text-[#7A5C38] line-through tabular-nums">₹{item.originalPrice}</span>
                            )}
                          </div>

                          {/* Qty + Actions */}
                          <div className="mt-4 flex flex-wrap items-center gap-3">
                            <div className="inline-flex items-center rounded-full border border-[#E6DAC4] bg-white overflow-hidden">
                              <button
                                type="button"
                                onClick={() => updateQty(item.id, -1, item.stock)}
                                className="w-9 h-9 flex items-center justify-center text-[#5E121B] hover:bg-[#E6DAC4] transition-colors disabled:opacity-40 cursor-pointer"
                                disabled={item.quantity <= 1}
                                title="Decrease quantity"
                                aria-label="Decrease quantity"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-10 text-center text-sm font-semibold text-[#5E121B] tabular-nums">{item.quantity}</span>
                              <button
                                type="button"
                                onClick={() => updateQty(item.id, 1, item.stock)}
                                className="w-9 h-9 flex items-center justify-center text-[#5E121B] hover:bg-[#E6DAC4] transition-colors cursor-pointer"
                                disabled={typeof item.stock === 'number' && item.quantity >= item.stock}
                                title="Increase quantity"
                                aria-label="Increase quantity"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => moveToWishlist(item)}
                              className="text-xs font-medium text-[#5E121B]/70 hover:text-[#B88A3B] flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Heart className="w-3.5 h-3.5" /> Save for later
                            </button>
                            <button
                              type="button"
                              onClick={() => removeItem(item.id)}
                              className="text-xs font-medium text-red-600/85 hover:text-red-700 flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Remove
                            </button>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-[10px] uppercase tracking-wider text-[#5E121B]/50">Total</p>
                          <p className="text-xl font-bold text-[#5E121B] tabular-nums">₹{item.price * item.quantity}</p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Reassurance row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { icon: Truck, title: 'Pan-India Delivery', desc: `Standard shipping ₹${SHIPPING_STANDARD}` },
                  { icon: RotateCcw, title: '7-Day Returns', desc: 'Hassle-free returns' },
                  { icon: ShieldCheck, title: '100% Authentic', desc: 'Handcrafted in India' },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3 p-3.5 rounded-xl bg-white border border-[#E6DAC4]">
                    <span className="w-9 h-9 rounded-full bg-[#D4A853]/10 text-[#B88A3B] flex items-center justify-center shrink-0">
                      <item.icon className="w-4 h-4" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-[#5E121B]">{item.title}</p>
                      <p className="text-[10px] text-[#5E121B]/55">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* SUMMARY */}
            <aside className="lg:sticky lg:top-[calc(var(--shri-nav-h)+20px)] h-fit space-y-4">
              <div className="bg-white rounded-2xl border border-[#E6DAC4] shadow-sm p-5">
                <h2 className="text-base font-bold text-[#5E121B] mb-4">Order Summary</h2>

                <Separator className="bg-[#E6DAC4]" />

                <div className="space-y-2.5 py-4 text-sm">
                  <div className="flex justify-between text-[#5E121B]/75">
                    <span>Subtotal ({totalCount} {totalCount === 1 ? 'item' : 'items'})</span>
                    <span className="tabular-nums">₹{subtotal}</span>
                  </div>
                  <div className="flex justify-between text-[#5E121B]/75">
                    <span>Standard Shipping</span>
                    <span className="tabular-nums">₹{shipping}</span>
                  </div>
                </div>

                <Separator className="bg-[#E6DAC4]" />

                <div className="flex justify-between items-baseline py-4">
                  <span className="text-base font-bold text-[#5E121B]">Total</span>
                  <span className="text-2xl font-bold text-[#5E121B] tabular-nums">₹{total}</span>
                </div>

                <Button
                  type="button"
                  onClick={() => void handleCheckout()}
                  disabled={subtotal < MIN_ORDER_VALUE || checkingAuth}
                  className="w-full bg-[#5E121B] text-[#FAF6EE] hover:bg-[#450B12] border border-[#B88A3B]/30 font-bold h-12 text-sm shadow-lg shadow-[#5E121B]/20 disabled:opacity-50 disabled:shadow-none cursor-pointer"
                >
                  {checkingAuth ? 'Checking session...' : 'Proceed to Checkout'}
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>

                {subtotal < MIN_ORDER_VALUE && (
                  <p className="mt-3 text-[11px] text-center text-[#9E6822]">
                    Add ₹{MIN_ORDER_VALUE - subtotal} more to reach the{' '}
                    <span className="font-bold">₹{MIN_ORDER_VALUE} minimum order</span>
                  </p>
                )}

                <div className="mt-4 flex items-center justify-center gap-1.5 text-[10px] text-[#5E121B]/45">
                  <ShieldCheck className="w-3 h-3" /> Safe & Secure Payment · 256-bit SSL
                </div>
              </div>
            </aside>
          </div>
        </div>
      )}

      <Footer />
    </div>
  )
}

export default function CartPage() {
  return (
    <ClientStateProvider>
      <CartContent />
    </ClientStateProvider>
  )
}
