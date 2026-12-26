'use client'

import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { adminApi } from './admin-api'
import type { StoredOrder } from '@/lib/orders'
import { nextAdminStatuses } from '@/lib/order-status'

export interface TrackingInput {
  courierName?: string
  awbCode?: string
}

/** Things about an order that someone has to settle by hand. */
export function RefundDueBadge({ order }: { order: StoredOrder }) {
  const notes = [
    order.paymentInfo?.refundDue && (order.paymentInfo.refund ? `Refund due: ₹${Math.round((order.total - order.paymentInfo.refund.amount) * 100) / 100} left` : 'Refund due'),
    order.bookingFailed && 'Courier not booked: arrange it by hand',
    ...(order.paymentInfo?.reviewNotes ?? []).map((note) => `Check payment: ${note}`),
    order.courierCancelDue && `Cancel courier booking ${order.courierCancelDue}`,
  ].filter((note): note is string => Boolean(note))
  return notes.map((note) => (
    <span
      key={note}
      className="inline-flex items-center rounded-lg border border-red-300 bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-800"
    >
      {note}
    </span>
  ))
}

const SETTLE_BUTTON = 'h-8 border-[#E6DAC4] px-2 text-xs text-[#5E121B]'

/** Buttons to close what RefundDueBadge shows, once done outside the shop. */
export function SettleControl({ order, onChanged }: { order: StoredOrder; onChanged: () => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const remaining = Math.round((order.total - (order.paymentInfo?.refund?.amount ?? 0)) * 100) / 100
  const [amount, setAmount] = useState('')
  const [final, setFinal] = useState(false)
  const [reference, setReference] = useState('')
  const [error, setError] = useState('')

  const settle = async (body: Record<string, unknown>) => {
    setBusy(true)
    setError('')
    try {
      await adminApi(`/api/orders/${encodeURIComponent(order.id)}`, 'PATCH', body)
      setOpen(false)
    } catch (e) {
      setError((e as Error).message)
    }
    await onChanged()
    setBusy(false)
  }

  return (
    <>
      {order.paymentInfo?.refundDue && (
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => { setAmount(String(remaining)); setReference(''); setFinal(false); setOpen(true) }} className={SETTLE_BUTTON}>
          Record refund
        </Button>
      )}
      {(order.paymentInfo?.reviewNotes ?? []).map((note) => (
        <Button
          key={note}
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          title={note}
          onClick={() => void settle({ settle: 'payment', note })}
          className={SETTLE_BUTTON}
        >
          Payment settled
        </Button>
      ))}
      {order.courierCancelDue && (
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void settle({ settle: 'courier' })} className={SETTLE_BUTTON}>
          Booking cancelled
        </Button>
      )}
      {error && !open && <p role="alert" className="text-xs text-red-700">{error}</p>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-white border-[#E6DAC4] sm:max-w-md">
          <DialogTitle className="text-base font-bold text-[#5E121B]">Record a refund</DialogTitle>
          <DialogDescription className="text-xs text-[#7A5C38]">
            This does not send money. Refund the customer first, then note it here; they see it on their order.
          </DialogDescription>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void settle({ settle: 'refund', amount: Number(amount), reference, final })
            }}
            className="space-y-3"
          >
            <div>
              <label htmlFor="refund-amount" className="text-xs font-medium text-[#5E121B] block mb-1">Amount refunded (₹)</label>
              <Input id="refund-amount" type="number" min="0.01" max={remaining} step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} className="h-9 text-sm border-[#E6DAC4]" />
            </div>
            <div>
              <label htmlFor="refund-reference" className="text-xs font-medium text-[#5E121B] block mb-1">Refund reference</label>
              <Input id="refund-reference" required maxLength={80} value={reference} onChange={(e) => setReference(e.target.value)} className="h-9 text-sm border-[#E6DAC4]" />
            </div>
            {Number(amount) < remaining && (
              <label className="flex items-start gap-2 text-xs text-[#5E121B]">
                <input type="checkbox" checked={final} onChange={(e) => setFinal(e.target.checked)} className="mt-0.5" />
                <span>This is all the customer gets back. Otherwise the remaining ₹{Math.round((remaining - Number(amount)) * 100) / 100} stays due.</span>
              </label>
            )}
            {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>Go back</Button>
              <Button type="submit" size="sm" disabled={busy} className="bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE]">Record refund</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}

/**
 * Offers exactly the next steps the server allows. The shown status always
 * comes from `order`, so a refused change simply leaves it as it was.
 */
export default function OrderStatusControl({
  order,
  busy,
  onUpdate,
}: {
  order: StoredOrder
  busy: boolean
  onUpdate: (status: string, tracking?: TrackingInput) => Promise<boolean>
}) {
  const [pending, setPending] = useState<string | null>(null)
  const [courierName, setCourierName] = useState('')
  const [awbCode, setAwbCode] = useState('')
  const next = nextAdminStatuses(order.status)

  const choose = (status: string) => {
    // Shipping takes tracking details; cancelling cannot be undone.
    if (status === 'Shipped' || status === 'Cancelled' || status === 'Returned') setPending(status)
    else void onUpdate(status)
  }

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pending) return
    const tracking =
      pending === 'Shipped' && (courierName.trim() || awbCode.trim())
        ? { courierName: courierName.trim(), awbCode: awbCode.trim() }
        : undefined
    await onUpdate(pending, tracking)
    setPending(null)
  }

  if (next.length === 0) return null
  const paid = order.paymentInfo?.status === 'paid'

  return (
    <>
      <select
        value=""
        disabled={busy}
        onChange={(e) => choose(e.target.value)}
        aria-label={`Change status of order ${order.id}, now ${order.status}`}
        className="h-8 rounded-lg border border-[#E6DAC4] bg-white px-2 text-xs font-medium text-[#3D0D14]"
      >
        <option value="">{busy ? 'Updating…' : 'Change to…'}</option>
        {next.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>

      <Dialog open={pending !== null} onOpenChange={(open) => { if (!open) setPending(null) }}>
        <DialogContent className="bg-white border-[#E6DAC4] sm:max-w-md">
          <DialogTitle className="text-base font-bold text-[#5E121B]">
            {pending === 'Shipped' ? 'Mark as shipped' : pending === 'Returned' ? 'Parcel came back?' : 'Cancel this order?'}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#7A5C38]">
            {pending === 'Shipped'
              ? `Order ${order.id}. Add the courier details if you have them; the customer sees them on their order.`
              : pending === 'Returned'
                ? `Order ${order.id} will be marked as returned.${paid ? ' A refund becomes due.' : ''} Its items are not put on sale again: add them in Inventory if they are still good. This cannot be undone.`
                : `Order ${order.id} will be cancelled and its items go back to stock. This cannot be undone.${
                  paid ? ' The customer has paid, so you will need to refund them.' : ''
                }`}
          </DialogDescription>
          <form onSubmit={(e) => void confirm(e)} className="space-y-3">
            {pending === 'Shipped' && (
              <>
                <div>
                  <label htmlFor="ship-courier" className="text-xs font-medium text-[#5E121B] block mb-1">
                    Courier (optional)
                  </label>
                  <Input
                    id="ship-courier"
                    maxLength={60}
                    value={courierName}
                    onChange={(e) => setCourierName(e.target.value)}
                    className="h-9 text-sm border-[#E6DAC4]"
                  />
                </div>
                <div>
                  <label htmlFor="ship-awb" className="text-xs font-medium text-[#5E121B] block mb-1">
                    Tracking number (optional)
                  </label>
                  <Input
                    id="ship-awb"
                    maxLength={40}
                    pattern="[A-Za-z0-9_\-]*"
                    title="Letters, numbers and dashes only"
                    value={awbCode}
                    onChange={(e) => setAwbCode(e.target.value)}
                    className="h-9 text-sm border-[#E6DAC4]"
                  />
                </div>
              </>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" size="sm" onClick={() => setPending(null)}>
                Go back
              </Button>
              <Button type="submit" size="sm" disabled={busy} className="bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE]">
                {pending === 'Shipped' ? 'Mark as shipped' : pending === 'Returned' ? 'Mark as returned' : 'Cancel order'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
