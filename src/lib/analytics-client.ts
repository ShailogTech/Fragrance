// Lightweight, non-blocking client-side analytics tracker.
// Never throws and never blocks navigation or checkout.

export type ClientAnalyticsEventType =
  | 'page_view'
  | 'session_start'
  | 'session_end'
  | 'product_view'
  | 'add_to_cart'
  | 'checkout_start'
  | 'purchase'

export interface TrackEventPayload {
  type: ClientAnalyticsEventType
  path?: string
  landingPath?: string
  referrer?: string
  utmSource?: string
  utmMedium?: string
  utmCampaign?: string
  productId?: number
  productName?: string
  quantity?: number
  value?: number
  orderId?: string
  durationMs?: number
  dedupeKey?: string
}

const VISITOR_KEY = 'shri:an:vid'
const SESSION_KEY = 'shri:an:sid'
const SESSION_TS_KEY = 'shri:an:sts'
const LANDING_KEY = 'shri:an:land'
const SESSION_IDLE_MS = 30 * 60 * 1000

function randomId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function getOrCreateAnalyticsIds(): {
  visitorId: string
  sessionId: string
  isNewSession: boolean
  landingPath: string
} {
  if (typeof window === 'undefined') {
    return { visitorId: 'ssr', sessionId: 'ssr', isNewSession: false, landingPath: '/' }
  }
  let visitorId = ''
  try {
    visitorId = localStorage.getItem(VISITOR_KEY) || ''
    if (!visitorId) {
      visitorId = randomId()
      localStorage.setItem(VISITOR_KEY, visitorId)
    }
  } catch {
    visitorId = randomId()
  }

  let sessionId = ''
  let isNewSession = false
  let landingPath = window.location.pathname || '/'
  try {
    const existingSid = sessionStorage.getItem(SESSION_KEY)
    const lastTs = Number(sessionStorage.getItem(SESSION_TS_KEY) || '0')
    const now = Date.now()
    if (!existingSid || now - lastTs > SESSION_IDLE_MS) {
      sessionId = randomId()
      isNewSession = true
      sessionStorage.setItem(SESSION_KEY, sessionId)
      sessionStorage.setItem(LANDING_KEY, landingPath)
    } else {
      sessionId = existingSid
      landingPath = sessionStorage.getItem(LANDING_KEY) || landingPath
    }
    sessionStorage.setItem(SESSION_TS_KEY, String(now))
  } catch {
    sessionId = randomId()
    isNewSession = true
  }

  return { visitorId, sessionId, isNewSession, landingPath }
}

function readUtmParams(): { utmSource?: string; utmMedium?: string; utmCampaign?: string } {
  if (typeof window === 'undefined') return {}
  try {
    const params = new URLSearchParams(window.location.search)
    const utmSource = params.get('utm_source')?.trim() || undefined
    const utmMedium = params.get('utm_medium')?.trim() || undefined
    const utmCampaign = params.get('utm_campaign')?.trim() || undefined
    return { utmSource, utmMedium, utmCampaign }
  } catch {
    return {}
  }
}

function isExcludedClientContext(path: string): boolean {
  if (typeof window === 'undefined') return true
  if (path.startsWith('/admin') || path.startsWith('/analytics')) return true
  const host = window.location.hostname.toLowerCase()
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return true
  try {
    const rawSession = localStorage.getItem('shri:session')
    if (rawSession) {
      const parsed = JSON.parse(rawSession) as { role?: string }
      if (parsed?.role === 'admin') return true
    }
  } catch {
    /* ignore */
  }
  return false
}

export function trackAnalyticsEvent(payload: TrackEventPayload): void {
  if (typeof window === 'undefined') return
  const path = payload.path || window.location.pathname || '/'
  if (isExcludedClientContext(path)) return

  try {
    const { visitorId, sessionId, landingPath } = getOrCreateAnalyticsIds()
    const utm = readUtmParams()
    const body = JSON.stringify({
      ...payload,
      path,
      landingPath: payload.landingPath || landingPath,
      referrer: payload.referrer ?? (document.referrer || undefined),
      utmSource: payload.utmSource ?? utm.utmSource,
      utmMedium: payload.utmMedium ?? utm.utmMedium,
      utmCampaign: payload.utmCampaign ?? utm.utmCampaign,
      visitorId,
      sessionId,
    })

    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' })
      if (navigator.sendBeacon('/api/analytics/track', blob)) return
    }

    void fetch('/api/analytics/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {})
  } catch {
    /* never throw from tracking */
  }
}
