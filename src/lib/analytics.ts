// Server-side analytics helpers, IST date range math, and MongoDB aggregations.
// Server-only — never import from client components.

import { getDb } from './mongodb'

export const ANALYTICS_COLLECTION = 'analytics_events'

export type AnalyticsRangeKey =
  | 'today'
  | 'yesterday'
  | '7d'
  | '14d'
  | '30d'
  | '90d'
  | 'this_month'
  | 'last_month'
  | 'custom'

export type AnalyticsGranularity = 'daily' | 'weekly' | 'monthly'

export type AnalyticsEventType =
  | 'page_view'
  | 'session_start'
  | 'session_end'
  | 'product_view'
  | 'add_to_cart'
  | 'checkout_start'
  | 'purchase'

export type TrafficSourceCategory =
  | 'Direct'
  | 'Google Organic'
  | 'Social Media'
  | 'Referral'
  | 'Campaign / UTM'

export type DeviceCategory = 'Mobile' | 'Desktop' | 'Tablet'

export interface AnalyticsEventDoc {
  type: AnalyticsEventType
  visitorId: string
  sessionId: string
  path: string
  landingPath?: string
  referrer?: string
  source: TrafficSourceCategory
  utmSource?: string
  utmMedium?: string
  utmCampaign?: string
  device: DeviceCategory
  productId?: number
  quantity?: number
  durationMs?: number
  dedupeKey?: string
  createdAt: number
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

function istMidnightUtcMs(utcMs: number): number {
  const ist = new Date(utcMs + IST_OFFSET_MS)
  return Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - IST_OFFSET_MS
}

function parseYmdToIstStartMs(ymd: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim())
  if (!match) return null
  const y = Number(match[1])
  const m = Number(match[2]) - 1
  const d = Number(match[3])
  const utc = Date.UTC(y, m, d) - IST_OFFSET_MS
  // Rejects days that don't exist, which Date would roll into the next month.
  return Number.isFinite(utc) && formatIstYmd(utc) === ymd.trim() ? utc : null
}

export function formatIstYmd(utcMs: number): string {
  const ist = new Date(utcMs + IST_OFFSET_MS)
  const y = ist.getUTCFullYear()
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0')
  const d = String(ist.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export const MAX_CUSTOM_RANGE_DAYS = 366

/** Why a custom range cannot be used, or null when it is fine. */
export function customRangeError(from: string | null, to: string | null): string | null {
  const start = from ? parseYmdToIstStartMs(from) : null
  const end = to ? parseYmdToIstStartMs(to) : null
  if (start === null || end === null) return 'Choose a valid start and end date.'
  if (end < start) return 'The end date is before the start date.'
  if ((end - start) / DAY_MS >= MAX_CUSTOM_RANGE_DAYS) return 'Choose a range of up to one year.'
  return null
}

export function resolveIstRange(
  range: AnalyticsRangeKey,
  fromParam?: string | null,
  toParam?: string | null,
): { startMs: number; endMs: number; prevStartMs: number; prevEndMs: number; label: string } {
  const now = Date.now()
  const todayStart = istMidnightUtcMs(now)
  const todayEnd = todayStart + DAY_MS - 1

  let startMs = todayStart - 29 * DAY_MS
  let endMs = todayEnd
  let label = 'Last 30 Days'

  switch (range) {
    case 'today':
      startMs = todayStart
      endMs = todayEnd
      label = 'Today'
      break
    case 'yesterday':
      startMs = todayStart - DAY_MS
      endMs = todayStart - 1
      label = 'Yesterday'
      break
    case '7d':
      startMs = todayStart - 6 * DAY_MS
      endMs = todayEnd
      label = 'Last 7 Days'
      break
    case '14d':
      startMs = todayStart - 13 * DAY_MS
      endMs = todayEnd
      label = 'Last 14 Days'
      break
    case '30d':
      startMs = todayStart - 29 * DAY_MS
      endMs = todayEnd
      label = 'Last 30 Days'
      break
    case '90d':
      startMs = todayStart - 89 * DAY_MS
      endMs = todayEnd
      label = 'Last 90 Days'
      break
    case 'this_month': {
      const istNow = new Date(now + IST_OFFSET_MS)
      startMs = Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), 1) - IST_OFFSET_MS
      endMs = todayEnd
      label = 'This Month'
      break
    }
    case 'last_month': {
      const istNow = new Date(now + IST_OFFSET_MS)
      const thisMonthStart =
        Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), 1) - IST_OFFSET_MS
      startMs =
        Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth() - 1, 1) - IST_OFFSET_MS
      endMs = thisMonthStart - 1
      label = 'Last Month'
      break
    }
    case 'custom': {
      const s = fromParam ? parseYmdToIstStartMs(fromParam) : null
      const eStart = toParam ? parseYmdToIstStartMs(toParam) : null
      if (s !== null && eStart !== null && eStart >= s) {
        startMs = s
        endMs = eStart + DAY_MS - 1
        label = `${fromParam} to ${toParam}`
      }
      break
    }
  }

  const span = Math.max(DAY_MS, endMs - startMs + 1)
  const prevEndMs = startMs - 1
  const prevStartMs = prevEndMs - span + 1
  return { startMs, endMs, prevStartMs, prevEndMs, label }
}

const BOT_RE =
  /(bot|crawler|spider|slurp|mediapartners|adsbot|bingpreview|lighthouse|pagespeed|headlesschrome|phantomjs|puppeteer|playwright|curl|wget|python-requests|python-urllib|axios|node-fetch|postman|insomnia|uptime|pingdom|gtmetrix)/i

export function isBotUserAgent(ua: string | null): boolean {
  if (!ua) return true
  return BOT_RE.test(ua)
}

export function isLocalhostOrigin(req: Request): boolean {
  const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '')
    .split(',')[0]
    .trim()
    .toLowerCase()
  return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)
}

export function detectDeviceCategory(ua: string | null, hint?: string): DeviceCategory {
  if (hint === 'Mobile' || hint === 'Desktop' || hint === 'Tablet') return hint
  const s = (ua || '').toLowerCase()
  if (/(ipad|tablet|playbook|silk)|(android(?!.*mobile))/i.test(s)) return 'Tablet'
  if (/mobi|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(s)) return 'Mobile'
  return 'Desktop'
}

export function classifyTrafficSource(params: {
  referrer?: string
  utmSource?: string
  utmMedium?: string
  utmCampaign?: string
}): TrafficSourceCategory {
  if (params.utmSource || params.utmMedium || params.utmCampaign) {
    return 'Campaign / UTM'
  }
  const ref = (params.referrer || '').trim().toLowerCase()
  if (!ref) return 'Direct'
  try {
    const host = new URL(ref).hostname.toLowerCase()
    if (!host || host.includes('shrifragrance')) return 'Direct'
    if (host.includes('google.')) return 'Google Organic'
    if (
      /(facebook|fb\.com|instagram|t\.co|twitter|x\.com|youtube|youtu\.be|linkedin|pinterest|whatsapp|wa\.me|reddit)/i.test(
        host,
      )
    ) {
      return 'Social Media'
    }
    return 'Referral'
  } catch {
    return 'Direct'
  }
}

export async function ensureAnalyticsIndexes() {
  const db = await getDb()
  const col = db.collection<AnalyticsEventDoc>(ANALYTICS_COLLECTION)
  await Promise.all([
    col.createIndex({ createdAt: -1 }),
    col.createIndex({ type: 1, createdAt: -1 }),
    col.createIndex({ sessionId: 1, createdAt: -1 }),
    col.createIndex({ visitorId: 1, createdAt: -1 }),
    col.createIndex({ dedupeKey: 1 }, { unique: true, sparse: true }),
  ])
}
