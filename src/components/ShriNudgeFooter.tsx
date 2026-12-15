'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useToast } from '@/hooks/use-toast'

/**
 * Single wide static champagne-gold South Indian temple gopuram & courtyard panorama
 * spanning edge-to-edge across left, middle, and right.
 */
function TemplePanoramicLineArt() {
  return (
    <div className="w-full overflow-hidden select-none pointer-events-none" aria-hidden="true">
      <img
        src="/images/temple-panorama.png?v=5"
        alt=""
        width={3200}
        height={720}
        loading="lazy"
        draggable={false}
        className="w-full h-[175px] sm:h-auto object-cover object-center sm:object-contain opacity-95 drop-shadow-[0_4px_14px_rgba(0,0,0,0.3)]"
      />
    </div>
  )
}

export default function SiteFooter() {
  const { toast } = useToast()
  const [email, setEmail] = useState('')

  const handleNewsletterSubmit = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = email.trim()
    if (!trimmed) return
    toast({
      title: 'Subscribed!',
      description: 'You will receive sacred fragrance updates and offers.',
    })
    setEmail('')
  }

  return (
    <footer
      id="contact"
      className="relative overflow-x-clip bg-gradient-to-b from-[#4A1215] via-[#340B0D] to-[#200507] text-[#F7F1E5]"
    >
      {/* Delicate gold rule */}
      <div className="h-[2px] w-full gold-gradient-h" />

      <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-14 pb-2">
        {/* Top Editorial Brand Signature + Integrated Newsletter Subscription */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start pb-12 border-b border-temple-gold/15">
          {/* Left: Brand Signature */}
          <div className="lg:col-span-6 space-y-3.5">
            <div className="flex items-center gap-3.5">
              <img
                src="/assets/aistudio/WhatsApp_Image_2026-09-09_at_11.48.19_AM_02f77946.png"
                alt="Shri Fragrance"
                width={42}
                height={42}
                className="object-contain"
              />
              <span className="text-[11px] font-medium tracking-[0.28em] text-[#E5C16C] uppercase">
                Established 1948 · South India
              </span>
            </div>
            <h2
              className="text-3xl sm:text-4xl font-normal tracking-tight text-[#FFF8E7]"
              style={{ fontFamily: 'var(--font-tiro), Georgia, serif' }}
            >
              Shri Fragrance
            </h2>
            <p className="text-xs sm:text-sm text-white/60 leading-relaxed max-w-md">
              Handcrafted in small batches with Mysore sandalwood, Madurai jasmine, and sacred
              temple resins — bringing timeless devotion into every home.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] tracking-[0.14em] text-[#E5C16C]/75 uppercase">
              <span>100% Natural</span>
              <span className="text-temple-gold/30">·</span>
              <span>500+ Temples</span>
              <span className="text-temple-gold/30">·</span>
              <span>Free Delivery Above ₹500</span>
            </div>
          </div>

          {/* Right: Attached Sacred Updates Newsletter */}
          <div className="lg:col-span-6 lg:pl-6">
            <div className="rounded-xl border border-temple-gold/20 bg-white/[0.03] p-6 sm:p-7 space-y-4">
              <div className="space-y-1.5">
                <span className="text-[10px] font-semibold tracking-[0.24em] text-[#E5C16C] uppercase">
                  Sacred Dispatch
                </span>
                <h3
                  className="text-xl sm:text-2xl font-normal text-[#FFF8E7]"
                  style={{ fontFamily: 'var(--font-tiro), Georgia, serif' }}
                >
                  Stay Blessed with Sacred Updates
                </h3>
                <p className="text-xs sm:text-[13px] text-white/60 leading-relaxed">
                  Subscribe to receive exclusive offers, new fragrance launches, and sacred festival
                  reminders.
                </p>
              </div>

              <form onSubmit={handleNewsletterSubmit} className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  aria-label="Enter your email"
                  className="h-11 flex-1 rounded-lg border border-temple-gold/25 bg-black/20 px-4 text-sm text-[#FFF8E7] placeholder:text-white/40 focus:border-[#E5C16C] focus:outline-none transition-colors"
                />
                <button
                  type="submit"
                  className="h-11 shrink-0 rounded-lg saffron-gradient px-6 text-sm font-semibold text-white shadow-lg shadow-temple-saffron/20 hover:brightness-110 transition-all cursor-pointer"
                >
                  Subscribe
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* 4-Column Minimal Editorial Navigation */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-y-10 gap-x-8 py-12 border-b border-temple-gold/15">
          <div>
            <h3 className="text-[11px] font-semibold tracking-[0.22em] text-[#E5C16C] uppercase mb-5">
              Collections
            </h3>
            <ul className="space-y-3 text-xs sm:text-[13px] text-white/65">
              {[
                { label: 'All Fragrances', href: '/collection' },
                { label: 'Temple Agarbathi', href: '/collection' },
                { label: 'Chandanam & Woods', href: '/collection' },
                { label: 'Floral & Jasmine', href: '/collection' },
                { label: 'Sambrani & Pooja Kits', href: '/collection' },
              ].map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className="hover:text-[#F7D560] transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-semibold tracking-[0.22em] text-[#E5C16C] uppercase mb-5">
              The House
            </h3>
            <ul className="space-y-3 text-xs sm:text-[13px] text-white/65">
              {[
                { label: 'Our Heritage', href: '#heritage' },
                { label: 'The Divine Pooja Path', href: '#pooja-guide' },
                { label: 'Temple Traditions', href: '#home' },
                { label: 'Newsletter', href: '#contact' },
              ].map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className="hover:text-[#F7D560] transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-semibold tracking-[0.22em] text-[#E5C16C] uppercase mb-5">
              Client Care
            </h3>
            <ul className="space-y-3 text-xs sm:text-[13px] text-white/65">
              {[
                { label: 'My Account', href: '/dashboard' },
                { label: 'Track Orders', href: '/dashboard' },
                { label: 'Shopping Cart', href: '/cart' },
                { label: 'Checkout', href: '/checkout' },
                { label: 'Sign In', href: '/login' },
              ].map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className="hover:text-[#F7D560] transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-semibold tracking-[0.22em] text-[#E5C16C] uppercase mb-5">
              Atelier &amp; Dispatch
            </h3>
            <ul className="space-y-3 text-xs sm:text-[13px] text-white/65">
              <li className="leading-relaxed">
                42, Temple Street, T. Nagar
                <br />
                Chennai 600017, Tamil Nadu
              </li>
              <li>
                <a href="tel:+919876543210" className="hover:text-[#F7D560] transition-colors">
                  +91 98765 43210
                </a>
              </li>
              <li>
                <a
                  href="mailto:info@shrifragrance.com"
                  className="hover:text-[#F7D560] transition-colors"
                >
                  info@shrifragrance.com
                </a>
              </li>
              <li className="text-white/45 text-[11px] pt-1">Mon – Sat · 9:00 AM – 7:00 PM IST</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Single Full-Width Static Temple Line-Art Panorama */}
      <div className="w-full pt-6 pb-4">
        <TemplePanoramicLineArt />
      </div>

      {/* Colophon / Legal Bar */}
      <div className="max-w-7xl mx-auto px-5 sm:px-8 pb-16 sm:pb-10">
        <div className="pt-2 sm:pr-16 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] tracking-[0.12em] text-white/45 uppercase">
          <p>© {new Date().getFullYear()} Shri Fragrance. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
            <span>Chennai · India</span>
            <span className="text-temple-gold/25">·</span>
            <span>Min. Order ₹500</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
