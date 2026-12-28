'use client'

import { useEffect } from 'react'
import Link from '@/components/ShopLink'
import { useClientState } from '@/lib/client-state'
import { amountToFreeDelivery, qualifiesForFreeDelivery, FREE_DELIVERY_ABOVE } from '@/lib/delivery'

/** An optional saving, never a checkout gate. Before checkout coupons. */
export function BagProgress({ subtotal }: { subtotal: number }) {
  const missing = amountToFreeDelivery(subtotal)
  return (
    <div className="tabular-nums">
      <p className="text-sm leading-snug">
        <strong>₹{subtotal}</strong>{' '}
        {qualifiesForFreeDelivery(subtotal) ? 'in your bag. Free delivery before discounts.' : `in your bag. Add ₹${missing} for free delivery before discounts.`}
      </p>
      <div aria-hidden="true" className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-current/20">
        <div
          className="h-full rounded-full bg-[#B88A3B] transition-[width] duration-300 motion-reduce:transition-none"
          style={{ width: `${Math.min(100, (subtotal / (FREE_DELIVERY_ABOVE + 1)) * 100)}%` }}
        />
      </div>
    </div>
  )
}

/** Keeps focused controls from hiding behind a bar fixed to the bottom edge. */
export function useBottomBarSpace(active: boolean) {
  useEffect(() => {
    if (!active) return
    const root = document.documentElement
    root.style.scrollPaddingBottom = '96px'
    return () => {
      root.style.scrollPaddingBottom = ''
    }
  }, [active])
}

/** Fixed bar on browsing pages, shown once something is in the bag. */
export function BagBar() {
  const { cart } = useClientState()
  const count = cart.reduce((sum, i) => sum + i.quantity, 0)
  const subtotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0)
  useBottomBarSpace(count > 0)

  return (
    <>
      <p role="status" className="sr-only">
        {count > 0 ? `${count} ${count === 1 ? 'item' : 'items'} in your bag, ₹${subtotal}` : ''}
      </p>
      {count > 0 && (
        <section
          aria-label="Your bag"
          // The right gutter leaves room for the floating WhatsApp button.
          className="fixed inset-x-0 bottom-0 z-30 border-t border-[#B88A3B]/60 bg-[#3D0D14] pb-[env(safe-area-inset-bottom)] text-[#FAF6EE]"
        >
          <div className="mx-auto flex max-w-3xl items-center gap-3 py-3 pl-4 pr-22 sm:gap-6">
            <div className="min-w-0 flex-1">
              <BagProgress subtotal={subtotal} />
            </div>
            <Link
              href="/cart"
              className="flex h-11 shrink-0 items-center rounded-lg bg-[#FAF6EE] px-4 text-sm font-semibold text-[#5E121B] hover:bg-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#E5C16C]"
            >
              View bag
            </Link>
          </div>
        </section>
      )}
    </>
  )
}

/** Room under the footer so the fixed bar never covers its last line. */
export function BottomBarSpacer({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`h-20 bg-[#2E0810] ${className}`} />
}
