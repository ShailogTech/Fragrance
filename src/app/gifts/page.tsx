'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ProductImage } from '@/components/ProductImage'
import {
  Gift,
  Check,
  Minus,
  Plus,
  Sparkles,
  MessageCircle,
  ExternalLink,
  AlertCircle,
  ArrowLeft,
} from 'lucide-react'
import { Navbar } from '@/components/Navbar'
import { Footer } from '@/components/Footer'
import { ClientStateProvider, useClientState } from '@/lib/client-state'
import {
  isProductVisible,
  parseProductPrice,
  resolveProductDetails,
  resolveProductImage,
  sortCatalogProducts,
} from '@/lib/catalog-data'
import {
  GIFT_OCCASIONS,
  buildGiftHamperWhatsAppMessage,
  buildWhatsAppClickToChatUrl,
  formatWhatsAppDisplayNumber,
  getActiveWhatsAppNumber,
  type GiftOccasion,
} from '@/lib/whatsapp'

const GIFT_HAMPER_SHOWCASE_IMAGE = '/assets/aistudio/image_236a1368.png'

interface FormErrors {
  recipientName?: string
  senderName?: string
  personalMessage?: string
  selectedProducts?: string
  quantity?: string
}

function GiftsPageInner() {
  const { catalogProducts } = useClientState()

  const availableProducts = useMemo(() => {
    return sortCatalogProducts(catalogProducts)
      .filter(isProductVisible)
      .map((product, idx) => ({
        id: product.id,
        name: product.name,
        category: product.category || 'Agarbathis',
        price: parseProductPrice(product.price),
        originalPrice: resolveProductDetails(product, idx).originalPrice,
        image: resolveProductImage(product, idx),
        stock: product.stock ?? 0,
      }))
  }, [catalogProducts])

  const [recipientName, setRecipientName] = useState('')
  const [senderName, setSenderName] = useState('')
  const [occasion, setOccasion] = useState<GiftOccasion>('Festival')
  const [personalMessage, setPersonalMessage] = useState('')
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [quantity, setQuantity] = useState<number>(1)
  const [errors, setErrors] = useState<FormErrors>({})
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const selectedProducts = useMemo(
    () => availableProducts.filter((p) => selectedIds.includes(p.id)),
    [availableProducts, selectedIds],
  )

  const perHamperProductTotal = useMemo(
    () => selectedProducts.reduce((sum, item) => sum + item.price, 0),
    [selectedProducts],
  )

  const estimatedTotal = perHamperProductTotal * quantity

  const toggleProduct = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
    setErrors((prev) => ({ ...prev, selectedProducts: undefined }))
    setWhatsappUrl(null)
  }

  const updateQuantity = (next: number) => {
    const clamped = Math.max(1, Math.min(50, Number.isFinite(next) ? Math.floor(next) : 1))
    setQuantity(clamped)
    setErrors((prev) => ({ ...prev, quantity: undefined }))
    setWhatsappUrl(null)
  }

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {}
    if (!recipientName.trim()) {
      nextErrors.recipientName = 'Please enter the recipient name.'
    }
    if (!senderName.trim()) {
      nextErrors.senderName = 'Please enter the sender name.'
    }
    if (!personalMessage.trim()) {
      nextErrors.personalMessage = 'Please write a personal gift message.'
    }
    if (selectedProducts.length === 0) {
      nextErrors.selectedProducts = 'Please select at least one product or fragrance for your hamper.'
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      nextErrors.quantity = 'Please choose a quantity between 1 and 50.'
    }
    return nextErrors
  }

  const handlePlaceOrder = () => {
    setSubmitError(null)
    const validationErrors = validate()
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) {
      return
    }

    try {
      const formattedMessage = buildGiftHamperWhatsAppMessage({
        recipientName,
        senderName,
        occasion,
        personalMessage,
        selectedProducts: selectedProducts.map((p) => `${p.name} (₹${p.price})`),
        quantity,
      })
      const targetUrl = buildWhatsAppClickToChatUrl(formattedMessage)
      setWhatsappUrl(targetUrl)
      window.open(targetUrl, '_blank', 'noopener,noreferrer')
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to open WhatsApp order destination. Please try again.',
      )
    }
  }

  let activeDisplayNumber = '+91 90922 44100'
  try {
    activeDisplayNumber = formatWhatsAppDisplayNumber(getActiveWhatsAppNumber())
  } catch {
    // Fallback display handled above
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6EE] text-[#2D1410]">
      <Navbar />

      <main className="flex-1">
        {/* Top Heritage Banner */}
        <section className="bg-gradient-to-b from-[#4B0F1A] to-[#5E121B] text-[#FAF6EE] border-b border-[#D4A853]/35">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E5C16C] hover:text-[#FAF6EE] transition-colors mb-5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Home</span>
            </Link>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-4">
                <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#E5C16C]">
                  <Sparkles className="w-4 h-4 text-[#D4A853]" />
                  <span>Bespoke Festive &amp; Temple Gifting</span>
                </p>
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#FAF6EE]">
                  Customize Your Divine Gift Hamper
                </h1>
                <p className="text-sm sm:text-base text-[#FAF6EE]/85 max-w-2xl leading-relaxed">
                  Curate a thoughtful South Indian fragrance hamper with your choice of handcrafted
                  agarbathis, sambrani cups, and sacred pooja combos, accompanied by a personal note
                  for your loved ones.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-[#E5C16C]">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#2E0810]/70 border border-[#D4A853]/35">
                    <Gift className="w-3.5 h-3.5" />
                    <span>Tailored to Every Occasion</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#2E0810]/70 border border-[#D4A853]/35">
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Direct WhatsApp Ordering ({activeDisplayNumber})</span>
                  </span>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-2xl bg-[#FAF6EE] border border-[#D4A853]/50 shadow-xl max-w-md mx-auto lg:ml-auto overflow-hidden">
                  <div className="relative aspect-square w-full overflow-hidden bg-[#2E0810]">
                    <ProductImage
                      src={GIFT_HAMPER_SHOWCASE_IMAGE}
                      alt="Sri Fragrance Divine Gift Hamper"
                      sizes="(max-width: 1024px) 100vw, 448px"
                      priority
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Customization Form & Summary */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Form */}
            <div className="lg:col-span-7 space-y-6">
              {/* Step 1: Recipient, Sender, Occasion & Message */}
              <div className="rounded-2xl bg-white border border-[#E6DAC4] shadow-sm p-5 sm:p-7 space-y-5">
                <div className="border-b border-[#E6DAC4] pb-3">
                  <h2 className="text-lg sm:text-xl font-bold text-[#5E121B]">
                    1. Gift Details &amp; Personal Note
                  </h2>
                  <p className="text-xs sm:text-sm text-[#6B4A35] mt-1">
                    Tell us who this gift is for and the occasion you are celebrating.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="gift-recipient-name"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#5E121B] mb-1.5"
                    >
                      Recipient Name *
                    </label>
                    <input
                      id="gift-recipient-name"
                      type="text"
                      value={recipientName}
                      onChange={(e) => {
                        setRecipientName(e.target.value)
                        setErrors((prev) => ({ ...prev, recipientName: undefined }))
                        setWhatsappUrl(null)
                      }}
                      placeholder="e.g., Lakshmi Narayanan"
                      className="w-full h-11 rounded-lg border border-[#C9B391] bg-[#FAF6EE]/50 px-3.5 text-sm text-[#2D1410] placeholder:text-[#7A5C38]/60 focus:outline-none focus:border-[#5E121B]"
                    />
                    {errors.recipientName && (
                      <p className="mt-1 text-xs text-red-700 font-medium">{errors.recipientName}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="gift-sender-name"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#5E121B] mb-1.5"
                    >
                      Sender Name *
                    </label>
                    <input
                      id="gift-sender-name"
                      type="text"
                      value={senderName}
                      onChange={(e) => {
                        setSenderName(e.target.value)
                        setErrors((prev) => ({ ...prev, senderName: undefined }))
                        setWhatsappUrl(null)
                      }}
                      placeholder="e.g., Karthik Subramanian"
                      className="w-full h-11 rounded-lg border border-[#C9B391] bg-[#FAF6EE]/50 px-3.5 text-sm text-[#2D1410] placeholder:text-[#7A5C38]/60 focus:outline-none focus:border-[#5E121B]"
                    />
                    {errors.senderName && (
                      <p className="mt-1 text-xs text-red-700 font-medium">{errors.senderName}</p>
                    )}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold uppercase tracking-wider text-[#5E121B] mb-2">
                    Occasion *
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {GIFT_OCCASIONS.map((item) => {
                      const active = occasion === item
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => {
                            setOccasion(item)
                            setWhatsappUrl(null)
                          }}
                          className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#5E121B] text-[#FAF6EE] border-[#5E121B]'
                              : 'bg-[#FAF6EE] text-[#3D1D17] border-[#D9C7A8] hover:border-[#5E121B]'
                          }`}
                        >
                          {item}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="gift-personal-message"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#5E121B] mb-1.5"
                  >
                    Personal Gift Message *
                  </label>
                  <textarea
                    id="gift-personal-message"
                    rows={3}
                    value={personalMessage}
                    onChange={(e) => {
                      setPersonalMessage(e.target.value)
                      setErrors((prev) => ({ ...prev, personalMessage: undefined }))
                      setWhatsappUrl(null)
                    }}
                    placeholder="Write your heartfelt wishes for the recipient..."
                    className="w-full rounded-lg border border-[#C9B391] bg-[#FAF6EE]/50 px-3.5 py-2.5 text-sm text-[#2D1410] placeholder:text-[#7A5C38]/60 focus:outline-none focus:border-[#5E121B]"
                  />
                  {errors.personalMessage && (
                    <p className="mt-1 text-xs text-red-700 font-medium">{errors.personalMessage}</p>
                  )}
                </div>
              </div>

              {/* Step 2: Select Products / Fragrances */}
              <div className="rounded-2xl bg-white border border-[#E6DAC4] shadow-sm p-5 sm:p-7 space-y-4">
                <div className="border-b border-[#E6DAC4] pb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold text-[#5E121B]">
                      2. Select Fragrances &amp; Products *
                    </h2>
                    <p className="text-xs sm:text-sm text-[#6B4A35] mt-1">
                      Choose one or more products from our collection to include in your hamper.
                    </p>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#FAF6EE] border border-[#D4A853]/50 text-[#5E121B]">
                    {selectedProducts.length} selected
                  </span>
                </div>

                {errors.selectedProducts && (
                  <p className="text-xs text-red-700 font-medium">{errors.selectedProducts}</p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {availableProducts.map((product) => {
                    const selected = selectedIds.includes(product.id)
                    return (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => toggleProduct(product.id)}
                        aria-pressed={selected}
                        className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          selected
                            ? 'bg-[#FAF6EE] border-[#5E121B] ring-1 ring-[#5E121B]/30'
                            : 'bg-white border-[#E6DAC4] hover:border-[#B88A3B]'
                        }`}
                      >
                        <div className="relative w-14 h-14 rounded-lg bg-[#FAF6EE] border border-[#E6DAC4] shrink-0 overflow-hidden">
                          <ProductImage
                            src={product.image}
                            alt={product.name}
                            sizes="56px"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs sm:text-sm font-semibold text-[#2D1410] line-clamp-2">
                            {product.name}
                          </p>
                          <p className="text-[11px] text-[#7A5C38] mt-0.5 flex flex-wrap items-baseline gap-1.5">
                            <span>{product.category} ·</span>
                            <span className="font-bold text-[#5E121B] tabular-nums">₹{product.price}</span>
                            {product.originalPrice > product.price && (
                              <span className="text-[10px] text-[#7A5C38] line-through tabular-nums">₹{product.originalPrice}</span>
                            )}
                          </p>
                        </div>
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                            selected
                              ? 'bg-[#5E121B] border-[#5E121B] text-[#FAF6EE]'
                              : 'bg-white border-[#C9B391] text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Step 3: Quantity */}
              <div className="rounded-2xl bg-white border border-[#E6DAC4] shadow-sm p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-[#5E121B]">3. Hamper Quantity *</h2>
                  <p className="text-xs sm:text-sm text-[#6B4A35] mt-0.5">
                    Select how many customized hampers you would like to order.
                  </p>
                  {errors.quantity && (
                    <p className="mt-1 text-xs text-red-700 font-medium">{errors.quantity}</p>
                  )}
                </div>

                <div className="inline-flex items-center rounded-xl border border-[#C9B391] bg-[#FAF6EE] p-1 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => updateQuantity(quantity - 1)}
                    aria-label="Decrease quantity"
                    className="w-10 h-10 rounded-lg flex items-center justify-center text-[#5E121B] hover:bg-white transition-colors cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={quantity}
                    onChange={(e) => updateQuantity(Number(e.target.value))}
                    aria-label="Hamper quantity"
                    className="w-14 text-center bg-transparent text-sm font-bold text-[#2D1410] focus:outline-none tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => updateQuantity(quantity + 1)}
                    aria-label="Increase quantity"
                    className="w-10 h-10 rounded-lg flex items-center justify-center text-[#5E121B] hover:bg-white transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Customization Summary & Place Your Order */}
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <div className="rounded-2xl bg-white border border-[#D4A853]/60 shadow-md overflow-hidden">
                <div className="bg-[#5E121B] text-[#FAF6EE] px-5 py-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Gift className="w-5 h-5 text-[#E5C16C]" />
                    <h2 className="text-base sm:text-lg font-bold">Customization Summary</h2>
                  </div>
                  <span className="text-xs font-medium text-[#E5C16C]">WhatsApp Order</span>
                </div>

                <div className="p-5 sm:p-6 space-y-4 text-sm">
                  <dl className="space-y-2.5 text-xs sm:text-sm">
                    <div className="flex justify-between gap-4 border-b border-[#E6DAC4]/60 pb-2">
                      <dt className="text-[#7A5C38] font-medium">Recipient Name</dt>
                      <dd className="font-semibold text-[#2D1410] text-right">
                        {recipientName.trim() || '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4 border-b border-[#E6DAC4]/60 pb-2">
                      <dt className="text-[#7A5C38] font-medium">Sender Name</dt>
                      <dd className="font-semibold text-[#2D1410] text-right">
                        {senderName.trim() || '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4 border-b border-[#E6DAC4]/60 pb-2">
                      <dt className="text-[#7A5C38] font-medium">Occasion</dt>
                      <dd className="font-semibold text-[#5E121B] text-right">{occasion}</dd>
                    </div>
                    <div className="border-b border-[#E6DAC4]/60 pb-2">
                      <dt className="text-[#7A5C38] font-medium mb-1">Personal Message</dt>
                      <dd className="text-xs text-[#2D1410] bg-[#FAF6EE] rounded-lg p-2.5 border border-[#E6DAC4] whitespace-pre-wrap">
                        {personalMessage.trim() || 'Your personal gift note will appear here.'}
                      </dd>
                    </div>
                    <div className="border-b border-[#E6DAC4]/60 pb-2">
                      <dt className="text-[#7A5C38] font-medium mb-1.5">
                        Selected Products ({selectedProducts.length})
                      </dt>
                      {selectedProducts.length === 0 ? (
                        <dd className="text-xs text-[#7A5C38] italic">
                          No products selected yet.
                        </dd>
                      ) : (
                        <dd className="space-y-1.5">
                          {selectedProducts.map((p) => (
                            <div
                              key={p.id}
                              className="flex items-center justify-between gap-2 text-xs text-[#2D1410]"
                            >
                              <span className="truncate">{p.name}</span>
                              <span className="font-semibold text-[#5E121B] tabular-nums shrink-0">
                                ₹{p.price}
                              </span>
                            </div>
                          ))}
                        </dd>
                      )}
                    </div>
                    <div className="flex justify-between gap-4 border-b border-[#E6DAC4]/60 pb-2">
                      <dt className="text-[#7A5C38] font-medium">Quantity</dt>
                      <dd className="font-bold text-[#2D1410] tabular-nums">{quantity}</dd>
                    </div>
                    <div className="flex justify-between gap-4 pt-1">
                      <dt className="text-sm font-bold text-[#5E121B]">Estimated Product Total</dt>
                      <dd className="text-base font-bold text-[#5E121B] tabular-nums">
                        ₹{estimatedTotal}
                      </dd>
                    </div>
                  </dl>

                  {submitError && (
                    <div className="rounded-lg bg-red-50 border border-red-200 p-3 flex items-start gap-2 text-xs text-red-800">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handlePlaceOrder}
                    className="w-full h-12 rounded-xl bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] font-bold text-sm tracking-wide uppercase flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>PLACE YOUR ORDER</span>
                  </button>

                  {whatsappUrl && (
                    <div className="rounded-xl bg-[#FAF6EE] border border-[#D4A853] p-3.5 space-y-2 text-xs text-[#2D1410]">
                      <p className="font-semibold text-[#5E121B]">
                        WhatsApp opened with your prefilled Gift Hamper details.
                      </p>
                      <p className="text-[#6B4A35]">
                        Please send the message in WhatsApp so our team can confirm availability,
                        gift packaging, and payment. Your order is not confirmed until we reply.
                      </p>
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-[#5E121B] underline underline-offset-4 hover:text-[#9E6822]"
                      >
                        <span>Open WhatsApp Again</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}

                  <p className="text-[11px] text-[#7A5C38] leading-relaxed">
                    Clicking &ldquo;PLACE YOUR ORDER&rdquo; opens WhatsApp with your customization
                    details prefilled for {activeDisplayNumber}. Order confirmation and payment are
                    completed directly with our team.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}

export default function GiftsPage() {
  return (
    <ClientStateProvider>
      <GiftsPageInner />
    </ClientStateProvider>
  )
}
