'use client'

import { useMemo, useState, type FormEvent } from 'react'
import { Check, MessageCircle } from 'lucide-react'
import { QuantityStepper } from '@/app/collection/_components/QuantityStepper'
import { ProductImage } from '@/components/ProductImage'
import { isProductVisible, resolveProductDetails, sortCatalogProducts } from '@/lib/catalog-data'
import { useClientState } from '@/lib/client-state'
import {
  GIFT_OCCASIONS,
  buildGiftHamperWhatsAppMessage,
  buildWhatsAppClickToChatUrl,
  type GiftOccasion,
} from '@/lib/whatsapp'

const MAX_HAMPERS = 50
const card = 'rounded-xl border border-[#E6DAC4] bg-white p-4 sm:p-6'
const heading = 'text-lg font-semibold text-[#5E121B] sm:text-xl'
const label = 'mb-1.5 block text-sm font-semibold text-[#3D0D14]'
const field =
  'w-full rounded-lg border border-[#8A6A3B] bg-white px-3.5 text-base text-[#2D1410] focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-[#5E121B] aria-invalid:border-red-700 sm:text-sm'

interface Errors {
  products?: string
  recipient?: string
  sender?: string
}

export function GiftBuilder() {
  const { catalogProducts } = useClientState()
  const products = useMemo(
    () =>
      sortCatalogProducts(catalogProducts)
        .filter(isProductVisible)
        .map((p) => resolveProductDetails(p))
        .filter((p) => p.inStock && p.price > 0),
    [catalogProducts],
  )

  const [picked, setPicked] = useState<number[]>([])
  const [hampers, setHampers] = useState(1)
  const [recipient, setRecipient] = useState('')
  const [sender, setSender] = useState('')
  const [occasion, setOccasion] = useState<GiftOccasion>('Festival')
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [sentUrl, setSentUrl] = useState<string | null>(null)

  const selected = products.filter((p) => picked.includes(p.id))
  const total = selected.reduce((sum, p) => sum + p.price, 0) * hampers

  const edited = (key?: keyof Errors) => {
    setSentUrl(null)
    if (key) setErrors((prev) => ({ ...prev, [key]: undefined }))
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const next: Errors = {}
    if (selected.length === 0) next.products = 'Choose at least one product.'
    if (!recipient.trim()) next.recipient = 'Enter the name of the person receiving the gift.'
    if (!sender.trim()) next.sender = 'Enter your name.'
    setErrors(next)
    const first = next.products ? 'gift-products' : next.recipient ? 'gift-recipient' : next.sender ? 'gift-sender' : ''
    if (first) {
      document.getElementById(first)?.focus()
      return
    }
    const url = buildWhatsAppClickToChatUrl(
      buildGiftHamperWhatsAppMessage({
        recipientName: recipient,
        senderName: sender,
        occasion,
        personalMessage: note,
        selectedProducts: selected.map((p) => `${p.name} (₹${p.price})`),
        quantity: hampers,
      }),
    )
    setSentUrl(url)
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <form
      id="gift-builder"
      noValidate
      onSubmit={submit}
      className="mx-auto grid max-w-7xl scroll-mt-24 grid-cols-1 items-start gap-6 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-12 lg:gap-8 lg:px-8"
    >
      <div className="min-w-0 space-y-6 lg:col-span-7">
        <fieldset
          id="gift-products"
          tabIndex={-1}
          aria-describedby={errors.products ? 'gift-products-error' : undefined}
          className={`${card} min-w-0 scroll-mt-28 focus:outline-none`}
        >
          <legend className={`${heading} float-left w-full`}>1. Choose products</legend>
          <p className="clear-both pt-1 text-sm text-[#5A3A1E]">One of each goes into every hamper.</p>
          {errors.products && (
            <p id="gift-products-error" role="alert" className="mt-2 text-sm font-medium text-red-800">
              {errors.products}
            </p>
          )}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {products.map((p) => {
              const on = picked.includes(p.id)
              return (
                <label
                  key={p.id}
                  className={`relative flex cursor-pointer items-center gap-3 rounded-lg border p-3 has-focus-visible:outline-3 has-focus-visible:outline-offset-1 has-focus-visible:outline-[#5E121B] ${
                    on ? 'border-[#5E121B] bg-[#FAF6EE]' : 'border-[#D9C7A8] hover:border-[#8A6A3B]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => {
                      setPicked((prev) => (on ? prev.filter((id) => id !== p.id) : [...prev, p.id]))
                      edited('products')
                    }}
                    className="sr-only"
                  />
                  <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md bg-[#F5EFE4]">
                    <ProductImage src={p.image} alt="" sizes="64px" fit="contain" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-sm font-semibold text-[#2D1410]">{p.name}</span>
                    <span className="text-sm font-bold tabular-nums text-[#5E121B]">₹{p.price}</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded border ${
                      on ? 'border-[#5E121B] bg-[#5E121B] text-[#FAF6EE]' : 'border-[#8A6A3B] text-transparent'
                    }`}
                  >
                    <Check className="h-4 w-4" />
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        <section aria-labelledby="gift-details" className={`${card} space-y-4`}>
          <h2 id="gift-details" className={heading}>
            2. Who is it for?
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="gift-recipient" className={label}>
                Recipient name
              </label>
              <input
                id="gift-recipient"
                type="text"
                required
                maxLength={80}
                value={recipient}
                onChange={(e) => {
                  setRecipient(e.target.value)
                  edited('recipient')
                }}
                aria-invalid={!!errors.recipient}
                aria-describedby={errors.recipient ? 'gift-recipient-error' : undefined}
                className={`${field} h-11`}
              />
              {errors.recipient && (
                <p id="gift-recipient-error" className="mt-1 text-sm font-medium text-red-800">
                  {errors.recipient}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="gift-sender" className={label}>
                Your name
              </label>
              <input
                id="gift-sender"
                type="text"
                required
                maxLength={80}
                autoComplete="name"
                value={sender}
                onChange={(e) => {
                  setSender(e.target.value)
                  edited('sender')
                }}
                aria-invalid={!!errors.sender}
                aria-describedby={errors.sender ? 'gift-sender-error' : undefined}
                className={`${field} h-11`}
              />
              {errors.sender && (
                <p id="gift-sender-error" className="mt-1 text-sm font-medium text-red-800">
                  {errors.sender}
                </p>
              )}
            </div>
          </div>

          <fieldset>
            <legend className={label}>Occasion</legend>
            <div className="flex flex-wrap gap-2">
              {GIFT_OCCASIONS.map((o) => (
                <label
                  key={o}
                  className={`flex min-h-11 cursor-pointer items-center rounded-lg border px-4 text-sm font-medium has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#5E121B] ${
                    occasion === o
                      ? 'border-[#5E121B] bg-[#5E121B] text-[#FAF6EE]'
                      : 'border-[#8A6A3B] bg-white text-[#3D1D17] hover:border-[#5E121B]'
                  }`}
                >
                  <input
                    type="radio"
                    name="occasion"
                    value={o}
                    checked={occasion === o}
                    onChange={() => {
                      setOccasion(o)
                      edited()
                    }}
                    className="sr-only"
                  />
                  {o}
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="gift-note" className={label}>
              Note for the recipient (optional)
            </label>
            <textarea
              id="gift-note"
              rows={3}
              maxLength={500}
              value={note}
              onChange={(e) => {
                setNote(e.target.value)
                edited()
              }}
              className={`${field} py-2.5`}
            />
          </div>
        </section>

        <section aria-labelledby="gift-count" className={`${card} flex flex-wrap items-center justify-between gap-4`}>
          <h2 id="gift-count" className={heading}>
            3. How many hampers?
          </h2>
          <QuantityStepper
            value={hampers}
            max={MAX_HAMPERS}
            label="hampers"
            onChange={(n) => {
              setHampers(n)
              edited()
            }}
            className="w-40"
          />
        </section>
      </div>

      <section
        aria-labelledby="gift-summary"
        className={`${card} space-y-4 border-[#B88A3B] lg:sticky lg:top-[calc(var(--shri-nav-h)+20px)] lg:col-span-5`}
      >
        <h2 id="gift-summary" className={heading}>
          Your hamper
        </h2>
        {selected.length === 0 ? (
          <p className="text-sm text-[#5A3A1E]">Nothing chosen yet.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {selected.map((p) => (
              <li key={p.id} className="flex justify-between gap-3">
                <span className="min-w-0">{p.name}</span>
                <span className="font-semibold tabular-nums">₹{p.price}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="border-t border-[#E6DAC4] pt-4">
          <p role="status" className="flex items-baseline justify-between gap-3 text-[#5E121B]">
            <span className="text-sm font-semibold">
              Products, {hampers} {hampers === 1 ? 'hamper' : 'hampers'}
            </span>
            <span className="text-xl font-bold tabular-nums">₹{total}</span>
          </p>
          <p className="mt-1 text-sm leading-relaxed text-[#5A3A1E]">
            Packing and delivery are not included. We confirm the full price on WhatsApp.
          </p>
        </div>
        <button
          type="submit"
          className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#5E121B] text-[15px] font-semibold text-[#FAF6EE] transition-colors hover:bg-[#450B12] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#5E121B]"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          Continue on WhatsApp
        </button>
        <p role="status" className="text-sm leading-relaxed text-[#3D1D17]">
          {sentUrl ? (
            <>
              Your request is ready in WhatsApp. Press send there; it is not an order until we reply.{' '}
              <a
                href={sentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#5E121B] underline underline-offset-4"
              >
                Open WhatsApp again
              </a>
            </>
          ) : (
            'This opens WhatsApp with your choices filled in. You send the message yourself.'
          )}
        </p>
      </section>
    </form>
  )
}
