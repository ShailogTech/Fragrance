import Link from '@/components/ShopLink'
import Image from 'next/image'
import { Mail, Phone, Sparkles, MapPin, MessageCircle } from 'lucide-react'
import { BRAND_LOGO_URL } from '@/lib/catalog-data'
import {
  buildGreetingCtaWhatsAppMessage,
  buildWhatsAppClickToChatUrl,
} from '@/lib/whatsapp'

export function Footer() {
  const whatsappUrl = buildWhatsAppClickToChatUrl(buildGreetingCtaWhatsAppMessage())

  return (
    <footer id="contact" className="shri-brand-footer border-t border-[#D9C7A8]">
      {/* Band 1: Champagne Cream Heritage & Contact Strip */}
      <div className="bg-[#F4EBDC] text-[#5E121B] border-b border-[#D9C7A8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-9">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-6 items-center">
            <div className="lg:col-span-7 space-y-1 sm:space-y-1.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#805520]">
                <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#B88A3B]" />
                <span>Sacred Heritage Since 2025</span>
              </p>
              <h2 className="text-base sm:text-xl font-bold text-[#3D0D14]">
                Bring home a fragrance.
              </h2>
              <p className="hidden sm:block text-xs sm:text-sm text-[#6B4A35] max-w-2xl leading-relaxed">
                Explore seasonal festival blends, newly crafted agarbathis, and curated pooja
                offerings from Shri Fragrance.
              </p>
            </div>

            <div className="lg:col-span-5">
              <div className="max-w-md lg:ml-auto space-y-2.5">
                <p className="text-xs sm:text-sm text-[#6B4A35] leading-relaxed">
                  Have a question about a fragrance, order, or custom hamper? Our team is here
                  to help.
                </p>
                <div className="flex flex-wrap sm:flex-nowrap items-stretch gap-2">
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-11 flex-1 min-w-[150px] px-4 rounded-lg bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>Chat on WhatsApp</span>
                  </a>
                  <a
                    href="tel:+919080321831"
                    className="h-11 flex-1 min-w-[130px] px-4 rounded-lg border border-[#C9B391] bg-white hover:border-[#5E121B] text-[#5E121B] inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold transition-colors"
                  >
                    <Phone className="w-4 h-4 shrink-0" />
                    <span>Call Us</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Band 2: Deep Burgundy Brand, Navigation & Customer Care */}
      <div className="bg-[#4B0F1A] text-[#FAF6EE]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-14">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-5 sm:gap-8 lg:gap-10">
            {/* Brand Identity & Support Contact */}
            <div className="sm:col-span-2 lg:col-span-3 space-y-2.5 sm:space-y-4">
              <Link href="/" className="inline-flex items-center gap-2.5 sm:gap-3.5 group">
                <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-[#FAF6EE] border border-[#D4A853]/50 p-1 sm:p-1.5 flex items-center justify-center shrink-0">
                  <Image
                    src={BRAND_LOGO_URL}
                    alt="Shri Fragrance official logo"
                    width={44}
                    height={44}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <p className="text-sm sm:text-lg font-bold tracking-[0.06em] text-[#FAF6EE]">
                    SHRI FRAGRANCE
                  </p>
                  <p className="text-xs font-medium text-[#E5C16C]">
                    Fragrance for a Better Tomorrow
                  </p>
                </div>
              </Link>

              <p className="hidden sm:block text-xs sm:text-sm text-[#FAF6EE]/80 leading-relaxed max-w-md">
                Rooted in South Indian devotional traditions since 2025, Shri Fragrance crafts
                agarbathis, sambrani cups and floral blends for homes and temples.
              </p>

              <div className="pt-0.5 flex flex-wrap sm:flex-col gap-x-4 gap-y-1.5 sm:gap-y-2 text-xs sm:text-sm text-[#FAF6EE]/90">
                <a
                  href="tel:+919080321831"
                  className="flex min-h-9 items-center gap-1.5 sm:gap-2.5 hover:text-[#E5C16C] transition-colors w-fit"
                >
                  <Phone className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#D4A853] shrink-0" />
                  <span>+91 90803 21831</span>
                </a>
                <a
                  href="mailto:info@shrifragrance.com"
                  className="flex min-h-9 items-center gap-1.5 sm:gap-2.5 hover:text-[#E5C16C] transition-colors w-fit"
                >
                  <Mail className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#D4A853] shrink-0" />
                  <span className="break-all">info@shrifragrance.com</span>
                </a>
              </div>
            </div>

            {/* Quick Links & Collections side-by-side on mobile */}
            <div className="grid grid-cols-2 gap-4 sm:contents">
              {/* Quick Links */}
              <div className="lg:col-span-2">
                <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[#E5C16C] mb-2 sm:mb-4">
                  Quick Links
                </h2>
                <ul className="text-sm text-[#FAF6EE]/85">
                  {[
                    { label: 'Home', href: '/' },
                    { label: 'Shop', href: '/collection' },
                    { label: 'Gift Hampers', href: '/gifts' },
                    { label: 'Our Story', href: '/our-story' },
                    { label: 'Journal', href: '/blog' },
                    { label: 'Charcoal-free', href: '/carbon-free' },
                  ].map((link) => (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        className="inline-flex min-h-9 items-center hover:text-[#E5C16C] hover:underline underline-offset-4 decoration-[#D4A853]/60 transition-colors"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Collections */}
              <div className="lg:col-span-2">
                <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[#E5C16C] mb-2 sm:mb-4">
                  Collections
                </h2>
                <ul className="text-sm text-[#FAF6EE]/85">
                  {[
                    { label: 'Agarbathis', href: '/collection?category=Agarbathis' },
                    { label: 'Sambrani Cups', href: '/collection?category=Sambrani+Cups' },
                    { label: 'Combos', href: '/collection?category=Combos' },
                    { label: 'Our Picks', href: '/collection?category=Best+Sellers' },
                  ].map((cat) => (
                    <li key={cat.label}>
                      <Link
                        href={cat.href}
                        className="inline-flex min-h-9 items-center hover:text-[#E5C16C] hover:underline underline-offset-4 decoration-[#D4A853]/60 transition-colors"
                      >
                        {cat.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Customer Care (Public & Authenticated User Routes Only) */}
            <div className="lg:col-span-2">
              <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[#E5C16C] mb-2 sm:mb-4">
                Customer Care
              </h2>
              <ul className="grid grid-cols-2 sm:grid-cols-1 gap-x-4 gap-y-0 text-sm text-[#FAF6EE]/85">
                {[
                  { label: 'FAQ', href: '/faq' },
                  { label: 'My Account', href: '/dashboard' },
                  { label: 'Wishlist', href: '/wishlist' },
                  { label: 'Shopping Cart', href: '/cart' },
                  { label: 'Checkout', href: '/checkout' },
                  { label: 'Sign In', href: '/login' },
                ].map((care) => (
                  <li key={care.label}>
                    <Link
                      href={care.href}
                      className="inline-flex min-h-9 items-center hover:text-[#E5C16C] hover:underline underline-offset-4 decoration-[#D4A853]/60 transition-colors"
                    >
                      {care.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Corporate Office */}
            <div className="sm:col-span-2 lg:col-span-3">
              <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[#E5C16C] mb-1.5 sm:mb-4">
                Corporate Office
              </h2>
              <div className="flex items-start gap-2 sm:gap-2.5 text-xs sm:text-sm text-[#FAF6EE]/85 leading-relaxed">
                <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#D4A853] shrink-0 mt-0.5 sm:mt-1" />
                <address className="not-italic">
                  2nd Floor, Sona Incubation Foundation,{' '}
                  <br className="hidden sm:inline" />
                  Valliappa University Block,{' '}
                  <br className="hidden sm:inline" />
                  Sona College of Technology Campus,{' '}
                  <br className="hidden sm:inline" />
                  Salem – 636 005, Tamil Nadu, India.
                </address>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Band 3: Deep Plum Copyright Bar */}
      <div className="bg-[#2E0810] text-[#F3EAD8]/85 border-t border-[#D4A853]/25">
        {/* Reserve a right gutter for the fixed WhatsApp CTA instead of tall bottom padding. */}
        <div className="footer-copyright max-w-7xl mx-auto py-2.5 sm:py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-0.5 sm:gap-2 text-xs leading-snug">
          <p>© {new Date().getFullYear()} Shri Fragrance. All rights reserved.</p>
          <p className="text-[#E5C16C]/85 sm:text-right">
            Authentic South Indian Fragrances · Craftsmanship Since 2025
          </p>
        </div>
      </div>
    </footer>
  )
}
