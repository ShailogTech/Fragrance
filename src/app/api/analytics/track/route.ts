import { NextResponse } from 'next/server'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import { clientAddress, requireUser } from '@/lib/server-auth'
import {
  ANALYTICS_COLLECTION,
  classifyTrafficSource,
  detectDeviceCategory,
  ensureAnalyticsIndexes,
  isBotUserAgent,
  isLocalhostOrigin,
  type AnalyticsEventDoc,
  type AnalyticsEventType,
} from '@/lib/analytics'

export const dynamic = 'force-dynamic'

const ALLOWED_TYPES = new Set<AnalyticsEventType>([
  'page_view',
  'session_start',
  'session_end',
  'product_view',
  'add_to_cart',
  'checkout_start',
  'purchase',
])

const RATE_WINDOW_MS = 60 * 1000
const MAX_EVENTS_PER_MIN = 120
const rateBuckets = new Map<string, { count: number; resetAt: number }>()

function isRateLimited(ip: string): boolean {
  const now = Date.now()
  const rec = rateBuckets.get(ip)
  if (!rec || now > rec.resetAt) {
    if (rateBuckets.size > 5000) {
      for (const [k, v] of rateBuckets) {
        if (now > v.resetAt) rateBuckets.delete(k)
      }
    }
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS })
    return false
  }
  rec.count += 1
  return rec.count > MAX_EVENTS_PER_MIN
}

function cleanStr(val: unknown, maxLen: number): string | undefined {
  if (typeof val !== 'string') return undefined
  const s = val.trim().slice(0, maxLen)
  return s || undefined
}

function cleanPath(val: unknown): string {
  const s = cleanStr(val, 240) || '/'
  if (!s.startsWith('/')) return '/'
  return s.split('?')[0] || '/'
}

let indexesEnsured = false

// POST /api/analytics/track → non-blocking public event ingestion
export async function POST(req: Request) {
  if (!isMongoConfigured) {
    return NextResponse.json({ ok: true, ignored: 'db_unconfigured' }, { status: 202 })
  }

  // Exclude bots, crawlers, and localhost/development traffic.
  const ua = req.headers.get('user-agent')
  if (isBotUserAgent(ua) || isLocalhostOrigin(req)) {
    return NextResponse.json({ ok: true, ignored: 'excluded_origin' }, { status: 202 })
  }

  const ip = clientAddress(req)
  if (isRateLimited(ip)) {
    return NextResponse.json({ ok: false, error: 'Too many analytics events.' }, { status: 429 })
  }

  // Exclude authenticated admin / internal staff traffic.
  try {
    const user = await requireUser(req)
    if (user?.isAdmin) {
      return NextResponse.json({ ok: true, ignored: 'admin_excluded' }, { status: 202 })
    }
  } catch {
    /* invalid/missing token: treat as anonymous visitor */
  }

  let raw: Record<string, unknown>
  try {
    raw = (await req.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON payload.' }, { status: 400 })
  }

  const type = raw.type as AnalyticsEventType
  if (!ALLOWED_TYPES.has(type)) {
    return NextResponse.json({ ok: false, error: 'Invalid analytics event type.' }, { status: 400 })
  }

  const path = cleanPath(raw.path)
  if (path.startsWith('/admin') || path.startsWith('/analytics')) {
    return NextResponse.json({ ok: true, ignored: 'internal_route' }, { status: 202 })
  }

  const visitorId = cleanStr(raw.visitorId, 80)
  const sessionId = cleanStr(raw.sessionId, 80)
  if (!visitorId || !sessionId) {
    return NextResponse.json({ ok: false, error: 'visitorId and sessionId are required.' }, { status: 400 })
  }

  const referrer = cleanStr(raw.referrer, 400)
  const utmSource = cleanStr(raw.utmSource, 100)
  const utmMedium = cleanStr(raw.utmMedium, 100)
  const utmCampaign = cleanStr(raw.utmCampaign, 120)

  const doc: AnalyticsEventDoc = {
    type,
    visitorId,
    sessionId,
    path,
    landingPath: cleanPath(raw.landingPath || path),
    ...(referrer ? { referrer } : {}),
    source: classifyTrafficSource({ referrer, utmSource, utmMedium, utmCampaign }),
    ...(utmSource ? { utmSource } : {}),
    ...(utmMedium ? { utmMedium } : {}),
    ...(utmCampaign ? { utmCampaign } : {}),
    device: detectDeviceCategory(ua, cleanStr(raw.device, 16)),
    ...(typeof raw.productId === 'number' && Number.isFinite(raw.productId)
      ? { productId: Math.trunc(raw.productId) }
      : {}),
    ...(cleanStr(raw.productName, 160) ? { productName: cleanStr(raw.productName, 160) } : {}),
    ...(typeof raw.quantity === 'number' && Number.isFinite(raw.quantity) && raw.quantity > 0
      ? { quantity: Math.min(999, Math.trunc(raw.quantity)) }
      : {}),
    ...(typeof raw.value === 'number' && Number.isFinite(raw.value) && raw.value >= 0
      ? { value: Math.round(raw.value * 100) / 100 }
      : {}),
    ...(cleanStr(raw.orderId, 40) ? { orderId: cleanStr(raw.orderId, 40) } : {}),
    ...(typeof raw.durationMs === 'number' && Number.isFinite(raw.durationMs) && raw.durationMs >= 0
      ? { durationMs: Math.min(24 * 60 * 60 * 1000, Math.round(raw.durationMs)) }
      : {}),
    createdAt: Date.now(),
  }

  const explicitDedupe = cleanStr(raw.dedupeKey, 120)
  if (explicitDedupe) {
    doc.dedupeKey = explicitDedupe
  } else if (type === 'purchase' && doc.orderId) {
    doc.dedupeKey = `purchase:${doc.orderId}`
  } else if (type === 'session_start') {
    doc.dedupeKey = `session_start:${sessionId}`
  }

  try {
    if (!indexesEnsured) {
      await ensureAnalyticsIndexes()
      indexesEnsured = true
    }
    const db = await getDb()
    const col = db.collection<AnalyticsEventDoc>(ANALYTICS_COLLECTION)
    if (doc.dedupeKey) {
      await col.updateOne({ dedupeKey: doc.dedupeKey }, { $setOnInsert: doc }, { upsert: true })
    } else {
      await col.insertOne(doc)
    }
    return NextResponse.json({ ok: true }, { status: 202 })
  } catch (e) {
    // Duplicate key errors are harmless deduplication hits.
    if (e && typeof e === 'object' && 'code' in e && (e as { code?: number }).code === 11000) {
      return NextResponse.json({ ok: true, deduplicated: true }, { status: 202 })
    }
    return NextResponse.json({ ok: false, error: 'Failed to record event.' }, { status: 500 })
  }
}
