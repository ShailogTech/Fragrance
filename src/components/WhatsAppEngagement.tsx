'use client'

import { usePathname } from 'next/navigation'
import {
  buildGreetingCtaWhatsAppMessage,
  buildWhatsAppClickToChatUrl,
} from '@/lib/whatsapp'

const SUPPRESSED_PREFIXES = ['/admin', '/checkout', '/login', '/signup', '/invoice']

function WhatsAppLogoIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M16.01 3.2c-7.06 0-12.8 5.73-12.8 12.8 0 2.26.59 4.46 1.71 6.4L3.1 29l6.77-1.78a12.74 12.74 0 0 0 6.14 1.56h.01c7.06 0 12.8-5.73 12.8-12.8 0-3.42-1.33-6.64-3.75-9.05A12.7 12.7 0 0 0 16.01 3.2Zm0 23.42h-.01a10.6 10.6 0 0 1-5.4-1.48l-.39-.23-4.02 1.05 1.07-3.92-.25-.4a10.6 10.6 0 0 1-1.63-5.64c0-5.86 4.77-10.63 10.63-10.63 2.84 0 5.51 1.11 7.51 3.12a10.56 10.56 0 0 1 3.11 7.51c0 5.86-4.77 10.62-10.62 10.62Zm5.83-7.96c-.32-.16-1.89-.93-2.18-1.04-.29-.11-.51-.16-.72.16-.21.32-.83 1.04-1.01 1.25-.19.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.59-.95-.85-1.59-1.9-1.78-2.22-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.72-1.74-.99-2.38-.26-.63-.53-.54-.72-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.12 1.1-1.12 2.67s1.15 3.1 1.31 3.31c.16.21 2.26 3.45 5.47 4.84.76.33 1.36.53 1.82.68.77.24 1.46.21 2.01.13.61-.09 1.89-.77 2.15-1.52.27-.75.27-1.39.19-1.52-.08-.13-.29-.21-.61-.37Z" />
    </svg>
  )
}

export function WhatsAppEngagement() {
  const pathname = usePathname()

  const isSuppressedRoute = SUPPRESSED_PREFIXES.some((prefix) => pathname?.startsWith(prefix))
  if (isSuppressedRoute) return null

  // On phones the button would cover the controls of these pages.
  const coversButtons = pathname?.startsWith('/products/') || pathname === '/collection' || pathname === '/gifts'

  const whatsappUrl = buildWhatsAppClickToChatUrl(buildGreetingCtaWhatsAppMessage())

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Shri Fragrance on WhatsApp"
      title="Chat with Shri Fragrance on WhatsApp"
      className={`fixed bottom-5 right-5 z-40 w-13 h-13 rounded-full bg-[#25D366] hover:bg-[#1EBE5D] text-white shadow-xl border-2 border-[#FAF6EE] ${coversButtons ? 'hidden lg:flex' : 'flex'} items-center justify-center transition-transform hover:scale-105 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#5E121B]`}
    >
      <WhatsAppLogoIcon className="w-7 h-7" />
    </a>
  )
}
