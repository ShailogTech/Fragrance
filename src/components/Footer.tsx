'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Mail, Phone, ChevronsRight, Sparkles, MapPin } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { BRAND_LOGO_URL } from '@/lib/catalog-data'

export function Footer() {
  const { toast } = useToast()
  const [newsletterEmail, setNewsletterEmail] = useState('')

  const handleNewsletterSubmit = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = newsletterEmail.trim()
    if (!trimmed) return
    toast({
      title: 'Subscribed',
      description: 'Thank you for subscribing to Shri Fragrance updates.',
    })
    setNewsletterEmail('')
  }

  return (
    <footer id="contact" className="border-t border-[#D9C7A8]">
      {/* Band 1: Champagne Cream Heritage & Newsletter Strip */}
      <div className="bg-[#F4EBDC] text-[#5E121B] border-b border-[#D9C7A8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-1.5">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9E6822]">
                <Sparkles className="w-3.5 h-3.5 text-[#B88A3B]" />
                <span>Sacred Heritage Since 1948</span>
              </p>
              <h2 className="text-lg sm:text-xl font-bold text-[#3D0D14]">
                Divine fragrance for every moment
              </h2>
              <p className="text-xs sm:text-sm text-[#6B4A35] max-w-2xl leading-relaxed">
                Subscribe to receive updates on seasonal festival blends, newly crafted agarbathis,
                and curated pooja offerings from Shri Fragrance.
              </p>
            </div>

            <div className="lg:col-span-5">
              <form
                onSubmit={handleNewsletterSubmit}
                className="flex items-stretch gap-2 max-w-md lg:ml-auto"
              >
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Enter your email address"
                  aria-label="Enter your email address"
                  className="flex-1 min-w-0 h-10 sm:h-11 rounded-lg border border-[#C9B391] bg-white px-3.5 text-sm text-[#3D0D14] placeholder:text-[#7A5C38]/70 focus:outline-none focus:border-[#5E121B]"
                />
                <button
                  type="submit"
                  title="Subscribe to newsletter"
                  aria-label="Subscribe to newsletter"
                  className="h-10 sm:h-11 px-4 rounded-lg bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold shrink-0 transition-colors cursor-pointer"
                >
                  <span>Subscribe</span>
                  <ChevronsRight className="w-4 h-4 shrink-0" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>

      {/* Band 2: Deep Burgundy Brand, Navigation & Customer Care */}
      <div className="bg-[#4B0F1A] text-[#FAF6EE]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
            {/* Brand Identity & Support Contact */}
            <div className="sm:col-span-2 lg:col-span-3 space-y-4">
              <Link href="/" className="inline-flex items-center gap-3.5 group">
                <div className="w-12 h-12 rounded-xl bg-[#FAF6EE] border border-[#D4A853]/50 p-1.5 flex items-center justify-center shrink-0">
                  <Image
                    src={BRAND_LOGO_URL}
                    alt="Shri Fragrance official logo"
                    width={44}
                    height={44}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <p className="text-lg font-bold tracking-[0.06em] text-[#FAF6EE]">
                    SHRI FRAGRANCE
                  </p>
                  <p className="text-xs font-medium text-[#E5C16C]">
                    Fragrance for a Better Tomorrow
                  </p>
                </div>
              </Link>

              <p className="text-xs sm:text-sm text-[#FAF6EE]/80 leading-relaxed max-w-md">
                Rooted in South Indian devotional traditions since 1948, Shri Fragrance crafts
                authentic charcoal-free agarbathis, natural sambrani cups, and sacred floral blends
                that fill homes and temples with peace and positivity.
              </p>

              <div className="pt-1 space-y-2 text-xs sm:text-sm text-[#FAF6EE]/90">
                <a
                  href="tel:+919876543210"
                  className="flex items-center gap-2.5 hover:text-[#E5C16C] transition-colors w-fit"
                >
                  <Phone className="w-4 h-4 text-[#D4A853] shrink-0" />
                  <span>+91 98765 43210</span>
                </a>
                <a
                  href="mailto:info@shrifragrance.com"
                  className="flex items-center gap-2.5 hover:text-[#E5C16C] transition-colors w-fit"
                >
                  <Mail className="w-4 h-4 text-[#D4A853] shrink-0" />
                  <span className="break-all">info@shrifragrance.com</span>
                </a>
              </div>
            </div>

            {/* Quick Links */}
            <div className="lg:col-span-2">
              <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-[#E5C16C] mb-4">
                Quick Links
              </h3>
              <ul className="space-y-2.5 text-sm text-[#FAF6EE]/85">
                {[
                  { label: 'Home', href: '/' },
                  { label: 'Shop', href: '/collection' },
                  { label: 'Gift Hampers', href: '/gifts' },
                  { label: 'Our Story', href: '/our-story' },
                  { label: 'Contact', href: '/#contact' },
                ].map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="hover:text-[#E5C16C] hover:underline underline-offset-4 decoration-[#D4A853]/60 transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Collections */}
            <div className="lg:col-span-2">
              <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-[#E5C16C] mb-4">
                Collections
              </h3>
              <ul className="space-y-2.5 text-sm text-[#FAF6EE]/85">
                {[
                  { label: 'Agarbathis', href: '/collection?category=Agarbathis' },
                  { label: 'Sambrani Cups', href: '/collection?category=Sambrani+Cups' },
                  { label: 'Combos', href: '/collection?category=Combos' },
                  { label: 'Best Sellers', href: '/collection?category=Best+Sellers' },
                ].map((cat) => (
                  <li key={cat.label}>
                    <Link
                      href={cat.href}
                      className="hover:text-[#E5C16C] hover:underline underline-offset-4 decoration-[#D4A853]/60 transition-colors"
                    >
                      {cat.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Customer Care (Public & Authenticated User Routes Only) */}
            <div className="lg:col-span-2">
              <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-[#E5C16C] mb-4">
                Customer Care
              </h3>
              <ul className="grid grid-cols-2 sm:grid-cols-1 gap-2.5 text-sm text-[#FAF6EE]/85">
                {[
                  { label: 'My Account', href: '/dashboard' },
                  { label: 'Wishlist', href: '/wishlist' },
                  { label: 'Shopping Cart', href: '/cart' },
                  { label: 'Checkout', href: '/checkout' },
                  { label: 'Sign In', href: '/login' },
                ].map((care) => (
                  <li key={care.label}>
                    <Link
                      href={care.href}
                      className="hover:text-[#E5C16C] hover:underline underline-offset-4 decoration-[#D4A853]/60 transition-colors"
                    >
                      {care.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Corporate Office */}
            <div className="sm:col-span-2 lg:col-span-3">
              <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-[#E5C16C] mb-4">
                Corporate Office
              </h3>
              <div className="flex items-start gap-2.5 text-sm text-[#FAF6EE]/85 leading-relaxed">
                <MapPin className="w-4 h-4 text-[#D4A853] shrink-0 mt-1" />
                <address className="not-italic">
                  2nd Floor, Sona Incubation Foundation,
                  <br />
                  Valliappa University Block,
                  <br />
                  Sona College of Technology Campus,
                  <br />
                  Salem – 636 005, Tamil Nadu, India.
                </address>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Band 3: Deep Plum Copyright Bar */}
      <div className="bg-[#2E0810] text-[#F3EAD8]/85 border-t border-[#D4A853]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
          <p>© 2026 Shri Fragrance. All rights reserved.</p>
          <p className="text-[#E5C16C]/85 text-center sm:text-right">
            Authentic South Indian Fragrances · Craftsmanship Since 1948
          </p>
        </div>
      </div>
    </footer>
  )
}
