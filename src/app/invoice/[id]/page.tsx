'use client'

// Printable tax invoice for a single order. Fetched by order id with the
// signed-in session (cookie) — the API only returns the order to its owner
// or an admin. Print / save-as-PDF via the browser dialog.

import { Suspense, useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'
import { Printer, Download, ArrowLeft, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { BRAND_LOGO_URL } from '@/lib/catalog-data'

interface InvoiceOrder {
  id: string
  date?: string
  createdAt?: number
  status?: string
  payment?: string
  paymentInfo?: { status?: string; refundDue?: boolean; refund?: { amount: number } }
  total?: number
  subtotal?: number
  discountAmount?: number
  couponCode?: string
  items?: Array<{ id?: number; name?: string; quantity?: number; price?: number }>
  customer?: { name?: string; email?: string; phone?: string }
  shipment?: { address?: string; city?: string; state?: string; pincode?: string }
}

const STORE = {
  name: 'Shri Fragrance',
  tagline: 'Sacred South Indian Agarbathi & Pooja Essentials',
  address: 'Shri Fragrance, Tamil Nadu, India',
  phone: '+91 90803 21831',
  email: 'info@shrifragrance.com',
  // Set to the registered GSTIN. Until then this prints an order summary: a
  // document titled "Tax Invoice" must carry a real one.
  gstin: '',
}

const fmt = (n: number) => `₹${n.toLocaleString('en-IN')}`

function InvoiceContent() {
  const params = useParams<{ id: string }>()
  const searchParams = useSearchParams()
  const id = params?.id
  const autoDownload = searchParams.get('download') === '1'
  const printedRef = useRef(false)
  const [order, setOrder] = useState<InvoiceOrder | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    void (async () => {
      try {
        const res = await fetch(`/api/orders/${encodeURIComponent(id)}`)
        const data = (await res.json()) as { ok: boolean; order?: InvoiceOrder; error?: string }
        if (!res.ok || !data.ok || !data.order) {
          setError(
            res.status === 401
              ? 'Please sign in to view this invoice.'
              : data.error || 'Invoice not found.',
          )
          return
        }
        setOrder(data.order)
      } catch {
        setError('Could not load the invoice. Check your connection.')
      } finally {
        setLoading(false)
      }
    })()
  }, [id])

  const itemSubtotal = (order?.items ?? []).reduce((s, i) => s + (i.price ?? 0) * (i.quantity ?? 0), 0)
  const subtotal = typeof order?.subtotal === 'number' && order.subtotal > 0 ? order.subtotal : itemSubtotal
  const discountAmount = Math.max(0, Number(order?.discountAmount) || 0)
  const shipping = Math.max(0, (order?.total ?? 0) - Math.max(0, subtotal - discountAmount))
  const paid = order?.paymentInfo?.status === 'paid'
  const docTitle = STORE.gstin && paid ? 'Tax Invoice' : 'Order Summary'
  const invoiceNo = STORE.gstin && paid ? order?.id?.replace('ORD-', 'INV-') : order?.id
  // Orders from before payment tracking have no proof of payment.
  const paymentLabel = !order?.paymentInfo
    ? 'Not recorded'
    : order.paymentInfo.refundDue
      ? 'Paid, refund due'
      : order.paymentInfo.refund
        ? `Paid, ₹${order.paymentInfo.refund.amount.toLocaleString('en-IN')} refunded`
      : paid
        ? 'Paid online'
        : 'Not paid'

  useEffect(() => {
    if (!loading && order && autoDownload && !printedRef.current) {
      printedRef.current = true
      const timer = window.setTimeout(() => {
        window.print()
      }, 300)
      return () => window.clearTimeout(timer)
    }
  }, [loading, order, autoDownload])

  return (
    <div className="min-h-screen bg-temple-cream/60 py-8 px-4 print:bg-white print:py-0">
      <style>{`@media print { .no-print { display: none !important; } }`}</style>
      <div className="max-w-3xl mx-auto">
        <div className="no-print flex items-center justify-between mb-6">
          <Link href="/dashboard" className="text-sm text-temple-deep/70 hover:text-temple-deep inline-flex items-center gap-1.5">
            <ArrowLeft className="w-4 h-4" /> Back to dashboard
          </Link>
          {order && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => window.print()}
                className="border-temple-gold/35 text-temple-deep hover:bg-temple-gold/10 gap-2"
              >
                <Printer className="w-4 h-4" /> Print
              </Button>
              <Button
                onClick={() => window.print()}
                className="bg-temple-deep text-temple-gold hover:bg-temple-maroon gap-2"
              >
                <Download className="w-4 h-4" /> Download PDF
              </Button>
            </div>
          )}
        </div>

        {loading && (
          <div className="flex items-center justify-center py-24 text-temple-deep/80">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        )}

        {!loading && error && (
          <div className="bg-white border border-temple-gold/25 rounded-2xl p-8 text-center">
            <p className="text-temple-deep font-semibold">{error}</p>
            <Link href="/login?next=%2Fdashboard" className="text-temple-saffron font-semibold text-sm hover:underline">
              Sign in
            </Link>
          </div>
        )}

        {!loading && order && (
          <div className="bg-white border border-temple-gold/25 rounded-2xl shadow-sm p-5 sm:p-8 print:rounded-none print:border-0 print:shadow-none">
            {/* Header */}
            <div className="flex flex-col gap-5 border-b border-temple-gold/20 pb-6 sm:flex-row sm:justify-between print:flex-row print:justify-between">
              <div className="flex items-center gap-3">
                <span className="w-12 h-12 shrink-0 rounded-full border border-temple-gold/25 bg-white p-0.5 flex items-center justify-center shadow-md print:shadow-none">
                  <Image
                    src={BRAND_LOGO_URL}
                    alt="Shri Fragrance official logo"
                    width={48}
                    height={48}
                    priority
                    className="w-full h-full object-contain"
                  />
                </span>
                <div>
                  <h1 className="text-xl font-bold text-temple-deep tracking-wide">{STORE.name}</h1>
                  <p className="text-xs text-temple-deep/80">{STORE.tagline}</p>
                  <p className="text-xs text-temple-deep/80 mt-1">{STORE.address} · {STORE.phone} · {STORE.email}</p>
                  {STORE.gstin && <p className="text-xs text-temple-deep/75">GSTIN: {STORE.gstin}</p>}
                </div>
              </div>
              <div className="sm:text-right print:text-right">
                <p className="text-xs uppercase tracking-widest text-temple-deep/80">{docTitle}</p>
                <p className="break-all text-base font-bold text-temple-deep">{invoiceNo}</p>
                <p className="text-xs text-temple-deep/80 mt-1">
                  Date: {order.date || (order.createdAt ? new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—')}
                </p>
                {invoiceNo !== order.id && <p className="text-xs text-temple-deep/80">Order: {order.id}</p>}
                <p className="text-xs text-temple-deep/80">
                  Payment: {paymentLabel}
                </p>
              </div>
            </div>

            {/* Parties */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6 border-b border-temple-gold/20">
              <div>
                <p className="text-xs uppercase tracking-widest text-temple-deep/80 mb-1.5">Billed To</p>
                <p className="text-sm font-bold text-temple-deep">{order.customer?.name || '—'}</p>
                <p className="text-xs text-temple-deep/80 mt-0.5">{order.customer?.email}</p>
                <p className="text-xs text-temple-deep/80">{order.customer?.phone}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-widest text-temple-deep/80 mb-1.5">Shipping Address</p>
                <p className="text-xs text-temple-deep/75 leading-relaxed">
                  {[order.shipment?.address, order.shipment?.city, order.shipment?.state, order.shipment?.pincode]
                    .filter(Boolean)
                    .map((line, i) => (
                      <span key={i}>
                        {line}
                        <br />
                      </span>
                    ))}
                </p>
              </div>
            </div>

            {/* Items */}
            <table className="w-full text-sm mt-6">
              <thead>
                <tr className="text-left text-xs uppercase tracking-widest text-temple-deep/80 border-b border-temple-gold/20">
                  <th className="py-2 font-semibold">#</th>
                  <th className="py-2 font-semibold">Item</th>
                  <th className="py-2 font-semibold text-center">Qty</th>
                  <th className="py-2 font-semibold text-right">Rate</th>
                  <th className="py-2 font-semibold text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {(order.items ?? []).map((it, idx) => (
                  <tr key={it.id ?? idx} className="border-b border-temple-gold/10">
                    <td className="py-2.5 text-temple-deep/80">{idx + 1}</td>
                    <td className="py-2.5 text-temple-deep font-medium">{it.name}</td>
                    <td className="py-2.5 text-center text-temple-deep/75">{it.quantity}</td>
                    <td className="py-2.5 text-right text-temple-deep/75">{fmt(it.price ?? 0)}</td>
                    <td className="py-2.5 text-right text-temple-deep font-semibold">{fmt((it.price ?? 0) * (it.quantity ?? 0))}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Totals */}
            <div className="flex justify-end mt-6">
              <div className="w-full sm:w-72 space-y-1.5 text-sm">
                <div className="flex justify-between text-temple-deep/75">
                  <span>Subtotal</span>
                  <span>{fmt(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</span>
                    <span>-{fmt(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-temple-deep/75">
                  <span>Shipping</span>
                  <span>{fmt(shipping)}</span>
                </div>
                <div className="flex justify-between border-t border-temple-gold/25 pt-2 text-base font-bold text-temple-deep">
                  <span>Total</span>
                  <span>{fmt(order.total ?? 0)}</span>
                </div>
              </div>
            </div>

            <p className="text-xs text-temple-deep/80 text-center mt-8 pt-4 border-t border-temple-gold/20">
              Thank you for your order. This is a computer-generated document. · Status: {order.status || '—'}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default function InvoicePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-temple-cream/60 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-temple-deep/80" />
        </div>
      }
    >
      <InvoiceContent />
    </Suspense>
  )
}
