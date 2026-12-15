'use client'

import { useEffect, useState, useCallback, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft, ShoppingBag, Trash2, Plus, Minus, ShieldCheck, Truck,
  RotateCcw, Sparkles, ChevronRight, Tag, Flame, Heart,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { useToast } from '@/hooks/use-toast'
import { loadCart, saveCart, addLine, fetchCart, type CartLine } from '@/lib/cart'
import { MIN_ORDER_VALUE } from '@/lib/constants'
import { Navbar } from '@/components/Navbar'
import { ClientStateProvider, useClientState } from '@/lib/client-state'

function CartContent() {
  const router = useRouter()
  const { toast } = useToast()
  const {
    cart,
    cartCount,
    updateCartQuantity,
    removeFromCart,
    handleToggleWishlist,
    wishlist,
  } = useClientState()
  const [hydrated, setHydrated] = useState(false)
  const [promo, setPromo] = useState('')
  const [promoApplied, setPromoApplied] = useState(false)

  // Sync local cart with context cart
  useEffect(() => {
    queueMicrotask(() => setHydrated(true))
  }, [])

  const items = cart

  const updateQty = useCallback(
    (id: number, delta: number) => updateCartQuantity(id, delta),
    [updateCartQuantity],
  )

  const removeItem = useCallback(
    (id: number) => removeFromCart(id),
    [removeFromCart],
  )

  const moveToWishlist = useCallback(
    (item: { id: number; name: string; price: number; image: string }) => {
      if (!wishlist.includes(item.id)) {
        handleToggleWishlist({
          id: item.id,
          name: item.name,
          price: item.price,
          originalPrice: item.price,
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

  const applyPromo = useCallback(() => {
    if (promo.trim().toUpperCase() === 'TEMPLE10') {
      setPromoApplied(true)
      toast({ title: 'Promo applied', description: '10% off your order!' })
    } else if (promo.trim() === '') {
      toast({ title: 'Enter a code first' })
    } else {
      toast({ title: 'Invalid code', description: 'Try TEMPLE10 for 10% off.' })
    }
  }, [promo, toast])

  const subtotal = useMemo(
    () => items.reduce((s, i) => s + i.price * i.quantity, 0),
    [items],
  )
  const shipping = subtotal === 0 ? 0 : subtotal >= 500 ? 0 : 49
  const promoDiscount = promoApplied ? Math.round(subtotal * 0.1) : 0
  const total = Math.max(0, subtotal + shipping - promoDiscount)
  const totalCount = cartCount

  // SSR/static-export guard so the cart count doesn't mismatch hydration.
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
                  {items.map(item => (
                    <li key={item.id} className="p-4 sm:p-6 flex flex-col sm:flex-row gap-4 group">
                      <div className="w-full sm:w-32 h-32 shrink-0 rounded-xl bg-gradient-to-b from-[#FAF6EE]/60 to-white p-3 border border-[#E6DAC4] flex items-center justify-center">
                        <img src={item.image} alt={item.name} className="max-h-full max-w-full object-contain" loading="lazy" />
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col sm:flex-row gap-4">
                        <div className="flex-1 min-w-0">
                          <h3 className="text-base font-bold text-[#2D1410] line-clamp-2">{item.name}</h3>
                          <p className="text-xs text-[#D4A853]/70 mt-0.5 flex items-center gap-1">
                            <Flame className="w-3 h-3" /> Temple Grade · In stock
                          </p>
                          <p className="text-lg font-bold text-[#5E121B] mt-3">₹{item.price}</p>

                          {/* Qty + Actions */}
                          <div className="mt-4 flex flex-wrap items-center gap-3">
                            <div className="inline-flex items-center rounded-full border border-[#E6DAC4] bg-white overflow-hidden">
                              <button
                                onClick={() => updateQty(item.id, -1)}
                                className="w-9 h-9 flex items-center justify-center text-[#5E121B] hover:bg-[#E6DAC4] transition-colors disabled:opacity-40"
                                disabled={item.quantity <= 1}
                                aria-label="Decrease quantity"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-10 text-center text-sm font-semibold text-[#5E121B]">{item.quantity}</span>
                              <button
                                onClick={() => updateQty(item.id, 1)}
                                className="w-9 h-9 flex items-center justify-center text-[#5E121B] hover:bg-[#E6DAC4] transition-colors"
                                aria-label="Increase quantity"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <button onClick={() => moveToWishlist(item)}
                              className="text-xs font-medium text-[#5E121B]/70 hover:text-[#D4A853] flex items-center gap-1 transition-colors">
                              <Heart className="w-3.5 h-3.5" /> Save for later
                            </button>
                            <button onClick={() => removeItem(item.id)}
                              className="text-xs font-medium text-red-500/80 hover:text-red-600 flex items-center gap-1 transition-colors">
                              <Trash2 className="w-3.5 h-3.5" /> Remove
                            </button>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-[10px] uppercase tracking-wider text-[#5E121B]/50">Total</p>
                          <p className="text-xl font-bold text-[#5E121B]">₹{item.price * item.quantity}</p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Reassurance row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { icon: Truck, title: 'Free Shipping', desc: 'On orders above ₹500' },
                  { icon: RotateCcw, title: '7-Day Returns', desc: 'Hassle-free returns' },
                  { icon: ShieldCheck, title: '100% Authentic', desc: 'Handcrafted in India' },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3 p-3.5 rounded-xl bg-white border border-[#E6DAC4]">
                    <span className="w-9 h-9 rounded-full bg-[#D4A853]/10 text-[#D4A853] flex items-center justify-center shrink-0">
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
            <aside className="lg:sticky lg:top-24 h-fit space-y-4">
              <div className="bg-white rounded-2xl border border-[#E6DAC4] shadow-sm p-5">
                <h2 className="text-base font-bold text-[#5E121B] mb-4">Order Summary</h2>

                {/* Promo */}
                <div className="mb-4">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#5E121B]/40" />
                      <Input
                        value={promo}
                        onChange={e => { setPromo(e.target.value); setPromoApplied(false) }}
                        placeholder="Promo code"
                        className="pl-8 h-10 border-[#E6DAC4] text-sm"
                      />
                    </div>
                    <Button variant="outline" onClick={applyPromo}
                      className="h-10 px-4 border-[#E6DAC4] text-[#5E121B] hover:bg-[#E6DAC4] text-sm font-semibold">
                      Apply
                    </Button>
                  </div>
                  {promoApplied && (
                    <p className="mt-2 text-[11px] text-emerald-600 font-medium">✓ TEMPLE10 applied — 10% off</p>
                  )}
                  {!promoApplied && (
                    <p className="mt-2 text-[10px] text-[#5E121B]/45">Try <code className="text-[#D4A853] font-semibold">TEMPLE10</code> for 10% off</p>
                  )}
                </div>

                <Separator className="bg-[#E6DAC4]" />

                <div className="space-y-2.5 py-4 text-sm">
                  <div className="flex justify-between text-[#5E121B]/75">
                    <span>Subtotal ({totalCount} {totalCount === 1 ? 'item' : 'items'})</span>
                    <span>₹{subtotal}</span>
                  </div>
                  <div className="flex justify-between text-[#5E121B]/75">
                    <span>Shipping</span>
                    <span>{shipping === 0 ? <span className="text-emerald-600 font-semibold">FREE</span> : `₹${shipping}`}</span>
                  </div>
                  {promoApplied && (
                    <div className="flex justify-between text-emerald-600 font-medium">
                      <span>Promo discount</span>
                      <span>− ₹{promoDiscount}</span>
                    </div>
                  )}
                </div>

                <Separator className="bg-[#E6DAC4]" />

                <div className="flex justify-between items-baseline py-4">
                  <span className="text-base font-bold text-[#5E121B]">Total</span>
                  <span className="text-2xl font-bold text-[#5E121B]">₹{total}</span>
                </div>

                <Button onClick={() => router.push('/checkout')} disabled={subtotal < MIN_ORDER_VALUE}
                  className="w-full bg-[#5E121B] text-[#FAF6EE] hover:bg-[#450B12] border border-[#B88A3B]/30 font-bold h-12 text-sm shadow-lg shadow-[#5E121B]/20 disabled:opacity-50 disabled:shadow-none">
                  Proceed to Checkout <ChevronRight className="w-4 h-4 ml-1" />
                </Button>

                {subtotal < MIN_ORDER_VALUE && (
                  <p className="mt-3 text-[11px] text-center text-[#D4A853]">
                    Add ₹{MIN_ORDER_VALUE - subtotal} more to reach the{' '}
                    <span className="font-bold">₹{MIN_ORDER_VALUE} minimum order</span> (free shipping included)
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