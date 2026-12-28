'use client'

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import Link from '@/components/ShopLink'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { Navbar } from '@/components/Navbar'
import { ProductImage } from '@/components/ProductImage'
import { trackAnalyticsEvent } from '@/lib/analytics-client'
import { expireSession, getSession } from '@/lib/auth'
import { cartSubtotal, priceCart } from '@/lib/cart-pricing'
import { useClientState } from '@/lib/client-state'
import { checkoutTotal, deliveryFee, DELIVERY_NOTE } from '@/lib/delivery'
import {
  cancelOrder,
  completeMockPayment,
  fetchMyOrdersResult,
  resumePayment,
  submitOrder,
  type CreatedOrder,
  type StoredOrder,
} from '@/lib/orders'
import { AddressForm, EMPTY_FORM, validateForm, type CheckoutForm, type FormErrors, type SavedAddress } from './AddressForm'

const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`

export const PRIMARY =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#5E121B] px-6 text-sm font-bold text-[#FAF6EE] transition-colors hover:bg-[#450B12] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B88A3B] disabled:opacity-55'
const SECONDARY =
  'inline-flex min-h-12 items-center justify-center rounded-lg border border-[#5E121B] px-6 text-sm font-semibold text-[#5E121B] hover:bg-[#F5EFE4] disabled:opacity-55'

type Step = 'address' | 'review' | 'pay' | 'done'

interface Coupon {
  code: string
  discountType: 'percentage' | 'fixed'
  discountValue: number
  minOrderValue: number
}

const clock = (at: number) => new Date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })

function newKey(): string {
  // randomUUID exists only on secure origins; this also works on a LAN preview.
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
}

function discountFor(coupon: Coupon | null, subtotal: number): number {
  if (!coupon || subtotal < coupon.minOrderValue) return 0
  const raw = coupon.discountType === 'percentage' ? (subtotal * Math.min(100, coupon.discountValue)) / 100 : coupon.discountValue
  return Math.min(subtotal, Math.max(0, Math.round(raw)))
}

export function CheckoutView({ paymentLabel }: { paymentLabel: string | null }) {
  const router = useRouter()
  const { cart, catalogProducts, catalogReady, refreshCatalog, removeFromCart, isHydrated } = useClientState()

  const [step, setStep] = useState<Step>('address')
  const [accountReady, setAccountReady] = useState(false)
  const [addresses, setAddresses] = useState<SavedAddress[]>([])
  const [form, setForm] = useState<CheckoutForm>(EMPTY_FORM)
  const [errors, setErrors] = useState<FormErrors>({})
  const [coupon, setCoupon] = useState<Coupon | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState<CreatedOrder | null>(null)
  /** An earlier order that still holds its stock and only needs paying. */
  const [unpaid, setUnpaid] = useState<StoredOrder | null>(null)
  const [resumed, setResumed] = useState<StoredOrder | null>(null)
  // Reused when a request may have reached the server but the reply was lost,
  // and only for exactly the same order.
  const attempt = useRef<{ key: string; details: string } | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const tracked = useRef(false)

  const lines = useMemo(() => priceCart(cart, catalogProducts, catalogReady), [cart, catalogProducts, catalogReady])
  const subtotal = cartSubtotal(lines)
  const discount = discountFor(coupon, subtotal)
  const shippingFee = deliveryFee(form.state, subtotal, discount)
  const total = shippingFee === null ? null : checkoutTotal(subtotal, discount, shippingFee)
  // While paying for an earlier order, the summary shows that order, not the cart.
  const summary = resumed
    ? {
        items: resumed.items,
        subtotal: resumed.subtotal ?? resumed.total,
        discount: resumed.discountAmount ?? 0,
        couponCode: resumed.couponCode,
        shippingFee: resumed.shippingFee ?? 0,
        express: resumed.shipment?.method === 'express',
        total: resumed.total,
      }
    : {
        items: lines,
        subtotal,
        discount,
        couponCode: coupon?.code,
        shippingFee,
        express: form.method === 'express',
        total: created?.order.total ?? total,
      }
  const cartBlocked = lines.length === 0 || lines.some((l) => l.problem)

  // Loads saved details and, at the same time, proves the session is valid.
  useEffect(() => {
    let active = true
    void (async () => {
      const session = getSession()
      if (!session) return router.replace('/login?next=/checkout')
      try {
        const res = await fetch('/api/account', { cache: 'no-store' })
        if (res.status === 401) {
          // Keeps the cart: it may hold items added since the session ended.
          expireSession()
          return router.replace('/login?next=/checkout')
        }
        const { profile } = await res.json()
        if (!active || !profile) return
        const saved: SavedAddress[] = profile.addresses ?? []
        const preferred = saved.find((a) => a.isDefault) ?? saved[0]
        setAddresses(saved)
        setForm((f) => ({
          ...f,
          name: f.name || profile.name || session.name,
          email: f.email || profile.email || session.email,
          phone: f.phone || profile.phone || '',
          ...(preferred && !f.address ? fromSaved(preferred) : {}),
        }))
      } catch {
        // The form still works; the server checks the session when ordering.
        if (active) setForm((f) => ({ ...f, name: f.name || session.name, email: f.email || session.email }))
      } finally {
        if (active) setAccountReady(true)
      }
    })()
    return () => {
      active = false
    }
  }, [router])

  useEffect(() => {
    if (!getSession()) return
    let active = true
    void fetchMyOrdersResult().then(({ orders }) => {
      if (active) {
        setUnpaid(
          orders.find((o) => o.status === 'Pending Payment' && (o.paymentInfo?.expiresAt ?? 0) > Date.now()) ?? null,
        )
      }
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (tracked.current || !accountReady || subtotal === 0) return
    tracked.current = true
    trackAnalyticsEvent({ type: 'checkout_start', quantity: lines.reduce((n, l) => n + l.quantity, 0), value: subtotal })
  }, [accountReady, lines, subtotal])

  const goTo = (next: Step) => {
    setMessage(null)
    setStep(next)
    window.scrollTo({ top: 0 })
    requestAnimationFrame(() => headingRef.current?.focus())
  }

  const submitAddress = (e: FormEvent) => {
    e.preventDefault()
    const found = validateForm(form)
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) return document.getElementById(`checkout-${first}`)?.focus()
    goTo('review')
  }

  const placeOrder = async () => {
    if (busy || cartBlocked || total === null || Object.keys(validateForm(form)).length > 0) return
    setBusy(true)
    setMessage(null)
    const order = {
      items: lines,
      total,
      customer: { name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim() },
      shipment: {
        address: form.address.trim(),
        city: form.city.trim(),
        state: form.state,
        pincode: form.pincode.trim(),
        notes: form.notes.trim() || undefined,
        method: 'standard' as const,
      },
      couponCode: discount > 0 ? coupon?.code : undefined,
    }
    const details = JSON.stringify(order)
    if (attempt.current?.details !== details) attempt.current = { key: newKey(), details }
    const result = await submitOrder({ ...order, idempotencyKey: attempt.current.key })
    if (!result.ok) {
      if (result.code !== 'NETWORK') attempt.current = null
      if (result.code === 'COUPON_INVALID') setCoupon(null)
      if (['TOTAL_CHANGED', 'OUT_OF_STOCK', 'ITEM_UNAVAILABLE'].includes(result.code ?? '')) await refreshCatalog()
      setMessage(result.error)
      setBusy(false)
      return
    }
    setBusy(false)
    openPayment(result)
  }

  const openPayment = (result: CreatedOrder, order: StoredOrder | null = null) => {
    const { action } = result.payment
    if (action?.type === 'redirect' && action.url) {
      window.location.assign(action.url)
      return
    }
    // The only page of our own is the simulated one. A gateway that opens its
    // own window needs its code here; never show the test buttons for it.
    if (action?.type !== 'mock') {
      setMessage('The payment page could not be opened. Nothing was charged. Please contact us to finish your order.')
      return
    }
    setResumed(order)
    setCreated(result)
    goTo('pay')
  }

  const resume = async (order: StoredOrder) => {
    if (busy) return
    setBusy(true)
    const result = await resumePayment(order.id)
    setBusy(false)
    if (result.ok) return openPayment(result, order)
    if (result.code === 'ORDER_CLOSED') setUnpaid(null)
    setMessage(result.error)
  }

  const discardUnpaid = async (order: StoredOrder) => {
    if (busy) return
    setBusy(true)
    const result = await cancelOrder(order.id)
    if (result.ok) {
      setUnpaid(null)
      setMessage(null)
      await refreshCatalog()
    } else setMessage(result.error ?? 'Could not cancel the order. Please try again.')
    setBusy(false)
  }

  const finishTestPayment = async (outcome: 'paid' | 'failed') => {
    if (!created || busy) return
    setBusy(true)
    const result = await completeMockPayment(created.order.id, outcome)
    setBusy(false)
    if (!result.ok) return setMessage(result.error)
    if (result.result === 'failed') return setMessage('The payment did not go through and nothing was charged. You can try again.')
    if (result.result !== 'paid' && result.result !== 'duplicate') {
      return setMessage('This order expired before the payment arrived. Please start again from your cart.')
    }
    trackAnalyticsEvent({
      type: 'purchase',
      orderId: created.order.id,
      value: created.order.total,
      quantity: summary.items.reduce((n, l) => n + l.quantity, 0),
      dedupeKey: `purchase:${created.order.id}`,
    })
    for (const item of summary.items) removeFromCart(item.id)
    goTo('done')
  }

  const changeOrder = async () => {
    if (!created || busy) return
    setBusy(true)
    const result = await cancelOrder(created.order.id)
    setBusy(false)
    if (!result.ok) return setMessage(result.error ?? 'Could not cancel the order. Please try again.')
    attempt.current = null
    setCreated(null)
    setUnpaid(null)
    await refreshCatalog()
    goTo(resumed ? 'address' : 'review')
    setResumed(null)
  }

  const title = { address: 'Delivery details', review: 'Review your order', pay: 'Payment', done: 'Order confirmed' }[step]

  let body
  if (!isHydrated || !accountReady) {
    body = (
      <p role="status" className="flex min-h-screen items-start pt-24 justify-center gap-2 text-sm text-[#6B4A32]">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Loading checkout…
      </p>
    )
  } else if (step === 'done' && created) {
    body = (
      <div className="mx-auto max-w-xl py-12 text-center">
        <CheckCircle2 className="mx-auto mb-4 h-14 w-14 text-emerald-700" aria-hidden="true" />
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-[#5E121B] outline-none">Order confirmed</h1>
        <p className="mt-2 text-sm text-[#4A2A1E]">
          We received your payment of {rupees(created.order.total)} for order <strong>{created.order.id}</strong>.
          You can follow it in My Orders.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/dashboard?tab=orders" className={PRIMARY}>View my orders</Link>
          <Link href="/collection" className={SECONDARY}>Continue shopping</Link>
        </div>
      </div>
    )
  } else if (cart.length === 0 && step !== 'pay') {
    body = (
      <Notice title="Your cart is empty" action={<Link href="/collection" className={PRIMARY}>Browse the collection</Link>}>
        Add a few fragrances and come back to check out.
      </Notice>
    )
  } else if (!paymentLabel && step !== 'pay') {
    body = (
      <Notice title="Online payment is not available yet" action={<Link href="/cart" className={PRIMARY}>Back to cart</Link>}>
        We are still setting up payments, so we can&apos;t take orders right now. Your cart is saved to your account.
      </Notice>
    )
  } else if (cartBlocked && step !== 'pay') {
    body = (
      <Notice title="Your cart needs a quick look" action={<Link href="/cart" className={PRIMARY}>Go to cart</Link>}>
        An item is sold out or has fewer packs left than you chose.
      </Notice>
    )
  } else {
    body = (
      <>
        <ol className="mb-5 flex gap-2 text-xs font-semibold sm:text-sm" aria-label="Checkout steps">
          {(['address', 'review', 'pay'] as const).map((key, i) => (
            <li
              key={key}
              aria-current={step === key ? 'step' : undefined}
              className={`flex-1 border-t-4 pt-2 ${step === key ? 'border-[#5E121B] text-[#5E121B]' : 'border-[#E0D0B4] text-[#6B4A32]'}`}
            >
              {i + 1}. {{ address: 'Delivery', review: 'Review', pay: 'Pay' }[key]}
            </li>
          ))}
        </ol>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px] lg:gap-8">
          <section className="rounded-2xl border border-[#E6DAC4] bg-white p-5 sm:p-6">
            <h1 ref={headingRef} tabIndex={-1} className="mb-4 text-xl font-bold text-[#5E121B] outline-none">{title}</h1>
            {message && (
              <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{message}</p>
            )}

            {step === 'address' && (
              <form onSubmit={submitAddress} noValidate>
                <AddressForm
                  form={form}
                  errors={errors}
                  addresses={addresses}
                  onUse={(a) => {
                    setErrors({})
                    setForm((f) => ({ ...f, ...fromSaved(a) }))
                  }}
                  onChange={(patch) => {
                    setForm((f) => ({ ...f, ...patch }))
                    setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => !(k in patch))))
                  }}
                />
                <button type="submit" className={`${PRIMARY} mt-6 w-full sm:w-auto`}>Continue to review</button>
              </form>
            )}

            {step === 'review' && (
              <>
                <div className="rounded-xl bg-[#FAF6EE] p-4 text-sm leading-relaxed text-[#4A2A1E]">
                  <p className="font-semibold text-[#2D1410]">{form.name} · {form.phone}</p>
                  <p>{form.address}, {form.city}, {form.state} {form.pincode}</p>
                  <p>Standard delivery · updates to {form.email}</p>
                  <button type="button" onClick={() => goTo('address')} className="min-h-11 font-semibold text-[#5E121B] underline">
                    Edit delivery details
                  </button>
                </div>
                <CouponBox applied={discount > 0 ? coupon : null} subtotal={subtotal} onChange={setCoupon} />
                <button type="button" onClick={() => void placeOrder()} disabled={busy || total === null} className={`${PRIMARY} mt-6 w-full`}>
                  {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {busy ? 'Starting payment…' : total === null ? 'Choose delivery state' : `Continue to pay ${rupees(total)}`}
                </button>
                <p className="mt-2 text-center text-xs text-[#6B4A32]">
                  Prepaid orders only. Your order is confirmed once the payment succeeds.
                </p>
              </>
            )}

            {step === 'pay' && created && (
              <div>
                <p className="text-sm text-[#4A2A1E]">
                  Order <strong>{created.order.id}</strong> is reserved{created.order.expiresAt ? ` until ${clock(created.order.expiresAt)}` : ''}. Amount due: <strong>{rupees(created.order.total)}</strong>.
                </p>
                <div className="mt-4 rounded-xl border-2 border-dashed border-amber-600 bg-amber-50 p-4">
                  <p className="font-bold text-amber-950">{paymentLabel}</p>
                  <p className="mt-1 text-sm text-amber-950">Local preview only. No money moves and nothing is shipped.</p>
                  <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                    <button type="button" disabled={busy} onClick={() => void finishTestPayment('paid')} className={PRIMARY}>Simulate success</button>
                    <button type="button" disabled={busy} onClick={() => void finishTestPayment('failed')} className={SECONDARY}>Simulate failure</button>
                  </div>
                </div>
                <button type="button" disabled={busy} onClick={() => void changeOrder()} className="mt-4 min-h-11 text-sm font-semibold text-[#5E121B] underline">
                  Cancel and change my order
                </button>
              </div>
            )}
          </section>

          <aside aria-label="Order summary" className="h-fit rounded-2xl border border-[#E6DAC4] bg-white p-5 lg:sticky lg:top-[calc(var(--shri-nav-h)+20px)]">
            <h2 className="text-base font-bold text-[#5E121B]">Order summary</h2>
            <ul className="mt-3 space-y-3">
              {summary.items.map((l) => (
                <li key={l.id} className="flex items-center gap-3 text-sm">
                  <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[#E6DAC4]">
                    <ProductImage src={l.image} alt="" sizes="48px" fit="contain" />
                  </span>
                  <span className="min-w-0 flex-1 text-[#2D1410]">{l.name} <span className="text-[#6B4A32]">× {l.quantity}</span></span>
                  <span className="tabular-nums text-[#2D1410]">{rupees(l.price * l.quantity)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-2 border-t border-[#E6DAC4] pt-3 text-sm text-[#4A2A1E]">
              <SummaryRow label="Subtotal" value={rupees(summary.subtotal)} />
              {summary.discount > 0 && <SummaryRow label={`Coupon ${summary.couponCode}`} value={`−${rupees(summary.discount)}`} />}
              <SummaryRow label={summary.express ? 'Express delivery' : 'Standard delivery'} value={summary.shippingFee === null ? 'Select state' : summary.shippingFee === 0 ? 'Free' : rupees(summary.shippingFee)} />
              <div className="flex items-baseline justify-between border-t border-[#E6DAC4] pt-3 text-[#5E121B]">
                <dt className="font-bold">Total</dt>
                <dd className="text-2xl font-bold tabular-nums">{summary.total === null ? 'After state selection' : rupees(summary.total)}</dd>
              </div>
            </dl>
            <p className="mt-2 text-xs text-[#6B4A32]">{DELIVERY_NOTE} Taxes included.</p>
          </aside>
        </div>
      </>
    )
  }

  return (
    <div className="min-h-screen bg-[#FAF6EE]">
      <Navbar />
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {unpaid && accountReady && (step === 'address' || step === 'review') && (
          <section aria-label="Unpaid order" className="mb-5 rounded-2xl border border-[#D4A853] bg-white p-4 sm:flex sm:items-center sm:justify-between sm:gap-6 sm:p-5">
            <p className="text-sm leading-relaxed text-[#4A2A1E]">
              Order <strong>{unpaid.id}</strong> for {rupees(unpaid.total)} is waiting for payment
              {unpaid.paymentInfo?.expiresAt ? ` until ${clock(unpaid.paymentInfo.expiresAt)}` : ''}. Its items are held for you.
            </p>
            <div className="mt-3 flex shrink-0 flex-wrap gap-3 sm:mt-0">
              <button type="button" disabled={busy} onClick={() => void resume(unpaid)} className={PRIMARY}>Pay for this order</button>
              <button type="button" disabled={busy} onClick={() => void discardUnpaid(unpaid)} className={SECONDARY}>Cancel it</button>
            </div>
            {message && cart.length === 0 && <p role="alert" className="mt-3 text-sm text-red-800">{message}</p>}
          </section>
        )}
        {body}
      </main>
    </div>
  )
}

function fromSaved(a: SavedAddress): Partial<CheckoutForm> {
  // Older addresses keep "City, State" in line2 only.
  const [city = '', state = ''] = (a.line2 ?? '').split(',').map((s) => s.trim())
  return {
    name: a.name,
    phone: a.phone.replace(/\D/g, '').slice(-10),
    address: a.line1,
    city: a.city ?? city,
    state: a.state ?? state,
    pincode: a.pincode,
  }
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  )
}

function Notice({ title, children, action }: { title: string; children: React.ReactNode; action: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-xl py-14 text-center">
      <h1 className="text-2xl font-bold text-[#5E121B]">{title}</h1>
      <p className="mb-6 mt-2 text-sm text-[#4A2A1E]">{children}</p>
      {action}
    </div>
  )
}

function CouponBox({ applied, subtotal, onChange }: { applied: Coupon | null; subtotal: number; onChange: (c: Coupon | null) => void }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const apply = async (e: FormEvent) => {
    e.preventDefault()
    if (!code.trim()) return setError('Enter a coupon code.')
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotal }),
      })
      const data = await res.json()
      if (data.ok) onChange(data.coupon)
      else setError(data.error || 'This coupon is not valid.')
    } catch {
      setError('Could not check the coupon. You can continue without it.')
    } finally {
      setBusy(false)
    }
  }

  if (applied) {
    return (
      <p className="mt-4 flex items-center justify-between rounded-lg bg-emerald-50 px-4 py-1 text-sm text-emerald-900" role="status">
        <span>Coupon <strong>{applied.code}</strong> applied</span>
        <button type="button" onClick={() => onChange(null)} className="min-h-11 font-semibold underline">Remove</button>
      </p>
    )
  }
  return (
    <details className="mt-4 text-sm">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold text-[#5E121B]">Have a coupon?</summary>
      <form onSubmit={apply} className="flex gap-2">
        <input
          aria-label="Coupon code"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'coupon-error' : undefined}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          autoComplete="off"
          maxLength={40}
          className="h-12 min-w-0 flex-1 rounded-lg border border-[#B9A587] px-3 text-base uppercase"
        />
        <button type="submit" disabled={busy} className={SECONDARY}>{busy ? 'Checking…' : 'Apply'}</button>
      </form>
      {error && <p id="coupon-error" role="alert" className="mt-2 text-red-700">{error}</p>}
    </details>
  )
}
