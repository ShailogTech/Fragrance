'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { MessageCircle, X, CheckCircle2, AlertCircle, ExternalLink, Loader2 } from 'lucide-react'
import {
  buildGreetingCtaWhatsAppMessage,
  buildWhatsAppClickToChatUrl,
  normalizeIndianWhatsAppNumber,
} from '@/lib/whatsapp'

const DISMISS_KEY = 'shri:wa_engagement_dismissed'
const SUPPRESSED_PREFIXES = ['/admin', '/checkout', '/cart', '/login', '/signup', '/dashboard', '/invoice']

export function WhatsAppEngagement() {
  const pathname = usePathname()
  const [visible, setVisible] = useState(false)
  const [phone, setPhone] = useState('')
  const [consent, setConsent] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [apiUnavailable, setApiUnavailable] = useState(false)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const isSuppressedRoute = SUPPRESSED_PREFIXES.some((prefix) => pathname?.startsWith(prefix))

  useEffect(() => {
    if (isSuppressedRoute) return
    try {
      if (localStorage.getItem(DISMISS_KEY) === '1') {
        return
      }
    } catch {
      // Ignore storage access issues
    }

    const timer = window.setTimeout(() => {
      setVisible(true)
    }, 8000)

    return () => window.clearTimeout(timer)
  }, [isSuppressedRoute])

  const handleDismiss = () => {
    setVisible(false)
    try {
      localStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // Ignore storage access issues
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)
    setApiUnavailable(false)

    const normalized = normalizeIndianWhatsAppNumber(phone)
    if (!normalized.valid) {
      setError(normalized.error || 'Please enter a valid 10-digit Indian mobile number.')
      return
    }
    if (!consent) {
      setError('Please tick the consent checkbox to receive WhatsApp updates.')
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/whatsapp/opt-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: normalized.e164, consent }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        configured?: boolean
        message?: string
        error?: string
      }

      if (!res.ok || !data.ok) {
        if (data.configured === false) {
          setApiUnavailable(true)
        }
        setError(data.error || 'Unable to send WhatsApp greeting right now.')
        return
      }

      setSuccessMsg(
        data.message || 'WhatsApp greeting sent! Reply STOP anytime to unsubscribe.',
      )
      setPhone('')
    } catch {
      setError('Network error while submitting your WhatsApp request.')
    } finally {
      setSubmitting(false)
    }
  }

  if (!visible || isSuppressedRoute) return null

  const directChatUrl = buildWhatsAppClickToChatUrl(buildGreetingCtaWhatsAppMessage())

  return (
    <aside
      aria-label="Sri Fragrance WhatsApp Updates"
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[370px] z-40 rounded-2xl bg-[#FAF6EE] border border-[#D4A853] shadow-2xl overflow-hidden text-[#2D1410]"
    >
      <div className="bg-[#5E121B] text-[#FAF6EE] px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <MessageCircle className="w-4 h-4 text-[#E5C16C] shrink-0" />
          <p className="text-sm font-bold truncate">Welcome to Sri Fragrance!</p>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Close WhatsApp greeting prompt"
          title="Close"
          className="w-7 h-7 rounded-md flex items-center justify-center text-[#FAF6EE]/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 space-y-3 text-xs">
        <p className="text-[#4B2E1E] leading-relaxed">
          Discover our beautiful fragrance collections and personalized gift hampers. Would you like
          to receive exclusive updates and shopping links on WhatsApp?
        </p>

        {successMsg ? (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 space-y-2 text-emerald-900">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
              <p className="font-medium">{successMsg}</p>
            </div>
            <a
              href={directChatUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-bold text-[#5E121B] underline underline-offset-4"
            >
              <span>EXPLORE GIFT HAMPERS / PLACE YOUR ORDER</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-2.5" noValidate>
            <div>
              <label htmlFor="wa-optin-phone" className="sr-only">
                WhatsApp Mobile Number
              </label>
              <div className="flex items-center rounded-lg border border-[#C9B391] bg-white overflow-hidden focus-within:border-[#5E121B]">
                <span className="px-2.5 py-2 bg-[#F4EBDC] text-[#5E121B] font-bold border-r border-[#C9B391] select-none">
                  +91
                </span>
                <input
                  id="wa-optin-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
                    setError(null)
                  }}
                  placeholder="10-digit WhatsApp number"
                  className="flex-1 min-w-0 h-9 px-2.5 text-xs sm:text-sm text-[#2D1410] placeholder:text-[#7A5C38]/60 focus:outline-none"
                />
              </div>
            </div>

            <label className="flex items-start gap-2 cursor-pointer select-none text-[11px] text-[#4B2E1E] leading-snug">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => {
                  setConsent(e.target.checked)
                  setError(null)
                }}
                className="mt-0.5 h-3.5 w-3.5 rounded border-[#C9B391] accent-[#5E121B] shrink-0"
              />
              <span>
                I agree to receive WhatsApp greetings, shopping updates, and promotional messages
                from Sri Fragrance. I understand that I can unsubscribe at any time.
              </span>
            </label>

            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 space-y-1.5 text-[11px] text-red-800">
                <div className="flex items-start gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
                {apiUnavailable && (
                  <a
                    href={directChatUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-[#5E121B] underline underline-offset-2"
                  >
                    <span>Chat on WhatsApp Instead</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-9 rounded-lg bg-[#5E121B] hover:bg-[#450B12] disabled:opacity-60 text-[#FAF6EE] font-bold text-xs tracking-wide uppercase flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Submitting...</span>
                </>
              ) : (
                <span>GET WHATSAPP UPDATES</span>
              )}
            </button>
          </form>
        )}

        <div className="pt-1 border-t border-[#E6DAC4] flex items-center justify-between gap-2 text-[10px] text-[#7A5C38]">
          <span>Reply STOP anytime to unsubscribe.</span>
          <Link
            href="/gifts"
            onClick={handleDismiss}
            className="font-semibold text-[#5E121B] hover:underline shrink-0"
          >
            Gift Hampers →
          </Link>
        </div>
      </div>
    </aside>
  )
}
