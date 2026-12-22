import { NextResponse } from 'next/server'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import { authErrorResponse, requireAdmin, serverErrorResponse } from '@/lib/server-auth'
import {
  ANALYTICS_COLLECTION,
  ensureAnalyticsIndexes,
  formatIstYmd,
  resolveIstRange,
  type AnalyticsEventDoc,
  type AnalyticsGranularity,
  type AnalyticsRangeKey,
  type DeviceCategory,
  type TrafficSourceCategory,
} from '@/lib/analytics'
import { buildDemoAnalyticsOverview } from '@/lib/analytics-demo'

export const dynamic = 'force-dynamic'

const VALID_RANGES = new Set<AnalyticsRangeKey>([
  'today',
  'yesterday',
  '7d',
  '14d',
  '30d',
  '90d',
  'this_month',
  'last_month',
  'custom',
])

const VALID_GRANULARITIES = new Set<AnalyticsGranularity>(['daily', 'weekly', 'monthly'])
const INVALID_ORDER_STATUSES = new Set(['Cancelled', 'Failed', 'Refunded'])
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000
const ACTIVITY_PAGE_SIZE = 10

interface CatalogProductRecord {
  id?: number
  name?: string
  category?: string
  price?: string
  stock?: number
  status?: string
  sales?: number
}

interface OrderRecord {
  _id: string
  id?: string
  total?: number
  status?: string
  payment?: string
  createdAt?: number
  items?: Array<{ id?: number; name?: string; quantity?: number; price?: number }>
  shipment?: { city?: string; state?: string }
}

function pctChange(curr: number, prev: number): number | null {
  if (prev === 0) return curr > 0 ? 100 : null
  return Math.round(((curr - prev) / prev) * 1000) / 10
}

function bucketKeyForIst(utcMs: number, granularity: AnalyticsGranularity): string {
  const ist = new Date(utcMs + IST_OFFSET_MS)
  if (granularity === 'monthly') {
    const y = ist.getUTCFullYear()
    const m = String(ist.getUTCMonth() + 1).padStart(2, '0')
    return `${y}-${m}`
  }
  if (granularity === 'weekly') {
    // Monday-anchored ISO week start in IST
    const day = ist.getUTCDay()
    const diffToMon = (day + 6) % 7
    const monMs = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() - diffToMon) - IST_OFFSET_MS
    return formatIstYmd(monMs)
  }
  return formatIstYmd(utcMs)
}

function formatBucketLabel(key: string, granularity: AnalyticsGranularity): string {
  if (granularity === 'monthly') {
    const [y, m] = key.split('-')
    const d = new Date(Date.UTC(Number(y), Number(m) - 1, 1))
    return d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' })
  }
  const [y, m, d] = key.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  const base = dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })
  return granularity === 'weekly' ? `Wk ${base}` : base
}

let indexesReady = false

// GET /api/analytics/overview → Admin-only aggregated analytics in IST & INR
export async function GET(req: Request) {
  try {
    await requireAdmin(req)
  } catch (e) {
    return authErrorResponse(e)
  }

  if (!isMongoConfigured) {
    return NextResponse.json({ ok: false, error: 'MONGODB_URI not configured.' }, { status: 503 })
  }

  try {
    if (!indexesReady) {
      await ensureAnalyticsIndexes()
      indexesReady = true
    }

    const url = new URL(req.url)
    const rawRange = (url.searchParams.get('range') || '30d') as AnalyticsRangeKey
    const range: AnalyticsRangeKey = VALID_RANGES.has(rawRange) ? rawRange : '30d'
    const rawGran = (url.searchParams.get('granularity') || 'daily') as AnalyticsGranularity
    const granularity: AnalyticsGranularity = VALID_GRANULARITIES.has(rawGran) ? rawGran : 'daily'
    const rawMode = url.searchParams.get('mode') || 'auto'
    const mode = rawMode === 'real' || rawMode === 'demo' ? rawMode : 'auto'
    const fromParam = url.searchParams.get('from')
    const toParam = url.searchParams.get('to')
    const page = Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1)

    if (mode === 'demo') {
      return NextResponse.json({
        ...buildDemoAnalyticsOverview({ range, granularity, fromParam, toParam, page }),
        realSummary: null,
      })
    }

    const { startMs, endMs, prevStartMs, prevEndMs, label } = resolveIstRange(
      range,
      fromParam,
      toParam,
    )

    const db = await getDb()
    const eventsCol = db.collection<AnalyticsEventDoc>(ANALYTICS_COLLECTION)
    const ordersCol = db.collection<OrderRecord>('orders')

    // Fetch current + previous window events & orders in parallel
    const [currEvents, prevEvents, currOrders, prevOrders, priorVisitorIds, earliestOrder, earliestEvent, catalogProducts] = await Promise.all([
      eventsCol
        .find({ createdAt: { $gte: startMs, $lte: endMs } })
        .project<AnalyticsEventDoc>({
          type: 1,
          visitorId: 1,
          sessionId: 1,
          path: 1,
          source: 1,
          device: 1,
          productId: 1,
          productName: 1,
          quantity: 1,
          value: 1,
          durationMs: 1,
          createdAt: 1,
        })
        .toArray(),
      eventsCol
        .find({ createdAt: { $gte: prevStartMs, $lte: prevEndMs } })
        .project<Pick<AnalyticsEventDoc, 'type' | 'visitorId' | 'sessionId'>>({
          type: 1,
          visitorId: 1,
          sessionId: 1,
        })
        .toArray(),
      ordersCol
        .find({ createdAt: { $gte: startMs, $lte: endMs } })
        .sort({ createdAt: -1 })
        .toArray(),
      ordersCol
        .find({ createdAt: { $gte: prevStartMs, $lte: prevEndMs } })
        .project<Pick<OrderRecord, 'total' | 'status'>>({ total: 1, status: 1 })
        .toArray(),
      eventsCol.distinct('visitorId', { createdAt: { $lt: startMs } }),
      ordersCol.find({}).sort({ createdAt: 1 }).limit(1).project<Pick<OrderRecord, 'createdAt'>>({ createdAt: 1 }).toArray(),
      eventsCol.find({}).sort({ createdAt: 1 }).limit(1).project<Pick<AnalyticsEventDoc, 'createdAt'>>({ createdAt: 1 }).toArray(),
      db
        .collection<CatalogProductRecord>('products')
        .find({})
        .project<CatalogProductRecord>({
          id: 1,
          name: 1,
          category: 1,
          price: 1,
          stock: 1,
          status: 1,
          sales: 1,
        })
        .toArray(),
    ])

    // Authoritative paid/active orders (exclude Cancelled, Failed, Refunded)
    const paidCurrOrders = currOrders.filter(
      (o) => !INVALID_ORDER_STATUSES.has(String(o.status || '')),
    )
    const paidPrevOrders = prevOrders.filter(
      (o) => !INVALID_ORDER_STATUSES.has(String(o.status || '')),
    )

    const currRevenue = paidCurrOrders.reduce((s, o) => s + (Number(o.total) || 0), 0)
    const prevRevenue = paidPrevOrders.reduce((s, o) => s + (Number(o.total) || 0), 0)
    const currOrdersCount = paidCurrOrders.length
    const prevOrdersCount = paidPrevOrders.length
    const currAov = currOrdersCount > 0 ? Math.round(currRevenue / currOrdersCount) : 0
    const prevAov = prevOrdersCount > 0 ? Math.round(prevRevenue / prevOrdersCount) : 0

    // Traffic metrics
    const currPageViewsList = currEvents.filter((e) => e.type === 'page_view')

    // Automatic Demo Fallback: when real traffic data is insufficient, return
    // isolated synthetic demo data so all 3 graphs render immediately without
    // mixing demo revenue into real orders.
    if (mode === 'auto' && currPageViewsList.length === 0) {
      return NextResponse.json({
        ...buildDemoAnalyticsOverview({ range, granularity, fromParam, toParam, page }),
        realSummary: {
          orders: currOrdersCount,
          revenue: Math.round(currRevenue),
          pageViews: 0,
        },
      })
    }
    const prevPageViewsCount = prevEvents.filter((e) => e.type === 'page_view').length
    const currVisitorsSet = new Set(currEvents.map((e) => e.visitorId))
    const prevVisitorsCount = new Set(prevEvents.map((e) => e.visitorId)).size
    const currSessionsSet = new Set(currEvents.map((e) => e.sessionId))

    const priorSet = new Set(priorVisitorIds)
    let returningVisitors = 0
    let newVisitors = 0
    for (const vid of currVisitorsSet) {
      if (priorSet.has(vid)) returningVisitors += 1
      else newVisitors += 1
    }

    // Conversion rate: paid orders / sessions (fallback to unique visitors if sessions = 0)
    const denomCurr = currSessionsSet.size || currVisitorsSet.size
    const denomPrev = new Set(prevEvents.map((e) => e.sessionId)).size || prevVisitorsCount
    const currConv =
      denomCurr > 0 ? Math.round((currOrdersCount / denomCurr) * 1000) / 10 : 0
    const prevConv =
      denomPrev > 0 ? Math.round((prevOrdersCount / denomPrev) * 1000) / 10 : 0

    // Session duration & bounce rate
    const sessionPageViews = new Map<string, number>()
    const sessionDurations: number[] = []
    for (const ev of currEvents) {
      if (ev.type === 'page_view') {
        sessionPageViews.set(ev.sessionId, (sessionPageViews.get(ev.sessionId) || 0) + 1)
      }
      if (ev.type === 'session_end' && typeof ev.durationMs === 'number' && ev.durationMs > 0) {
        sessionDurations.push(ev.durationMs)
      }
    }
    const totalSessions = Math.max(currSessionsSet.size, sessionPageViews.size)
    let bouncedSessions = 0
    for (const sid of currSessionsSet) {
      if ((sessionPageViews.get(sid) || 0) <= 1) bouncedSessions += 1
    }
    const bounceRate =
      totalSessions > 0 ? Math.round((bouncedSessions / totalSessions) * 1000) / 10 : 0
    const avgSessionDurationSec =
      sessionDurations.length > 0
        ? Math.round(sessionDurations.reduce((a, b) => a + b, 0) / sessionDurations.length / 1000)
        : 0

    // Revenue, Orders & Traffic time series (IST)
    const buckets = new Map<
      string,
      { key: string; revenue: number; orders: number; pageViews: number; visitors: Set<string> }
    >()

    // Pre-populate empty buckets across the range so charts are continuous
    const dayStep = granularity === 'monthly' ? 28 * 86400000 : granularity === 'weekly' ? 7 * 86400000 : 86400000
    for (let ts = startMs; ts <= endMs; ts += dayStep) {
      const k = bucketKeyForIst(ts, granularity)
      if (!buckets.has(k)) {
        buckets.set(k, { key: k, revenue: 0, orders: 0, pageViews: 0, visitors: new Set() })
      }
    }
    const endKey = bucketKeyForIst(endMs, granularity)
    if (!buckets.has(endKey)) {
      buckets.set(endKey, { key: endKey, revenue: 0, orders: 0, pageViews: 0, visitors: new Set() })
    }

    for (const o of paidCurrOrders) {
      const ts = Number(o.createdAt) || startMs
      const k = bucketKeyForIst(ts, granularity)
      const b = buckets.get(k) ?? {
        key: k,
        revenue: 0,
        orders: 0,
        pageViews: 0,
        visitors: new Set<string>(),
      }
      b.revenue += Number(o.total) || 0
      b.orders += 1
      buckets.set(k, b)
    }

    for (const ev of currEvents) {
      const k = bucketKeyForIst(ev.createdAt, granularity)
      const b = buckets.get(k) ?? {
        key: k,
        revenue: 0,
        orders: 0,
        pageViews: 0,
        visitors: new Set<string>(),
      }
      if (ev.type === 'page_view') b.pageViews += 1
      b.visitors.add(ev.visitorId)
      buckets.set(k, b)
    }

    const series = Array.from(buckets.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .map((b) => ({
        key: b.key,
        label: formatBucketLabel(b.key, granularity),
        revenue: Math.round(b.revenue),
        orders: b.orders,
        pageViews: b.pageViews,
        visitors: b.visitors.size,
      }))

    // Top Pages
    const pageMap = new Map<string, { views: number; visitors: Set<string> }>()
    for (const ev of currPageViewsList) {
      const cur = pageMap.get(ev.path) ?? { views: 0, visitors: new Set() }
      cur.views += 1
      cur.visitors.add(ev.visitorId)
      pageMap.set(ev.path, cur)
    }
    const totalViewsForShare = Math.max(1, currPageViewsList.length)
    const topPages = Array.from(pageMap.entries())
      .map(([path, info]) => ({
        path,
        views: info.views,
        uniqueVisitors: info.visitors.size,
        share: Math.round((info.views / totalViewsForShare) * 1000) / 10,
      }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 8)

    // Traffic Sources (deduplicated by session)
    const sourceOrder: TrafficSourceCategory[] = [
      'Direct',
      'Google Organic',
      'Social Media',
      'Referral',
      'Campaign / UTM',
    ]
    const sessionSourceMap = new Map<string, TrafficSourceCategory>()
    for (const ev of currEvents) {
      if (!sessionSourceMap.has(ev.sessionId)) {
        sessionSourceMap.set(ev.sessionId, ev.source || 'Direct')
      }
    }
    const sourceCounts = new Map<TrafficSourceCategory, number>(sourceOrder.map((s) => [s, 0]))
    for (const src of sessionSourceMap.values()) {
      sourceCounts.set(src, (sourceCounts.get(src) || 0) + 1)
    }
    const sources = sourceOrder.map((name) => {
      const count = sourceCounts.get(name) || 0
      return {
        name,
        sessions: count,
        share: totalSessions > 0 ? Math.round((count / totalSessions) * 1000) / 10 : 0,
      }
    })

    // Device Breakdown (by session)
    const deviceOrder: DeviceCategory[] = ['Mobile', 'Desktop', 'Tablet']
    const sessionDeviceMap = new Map<string, DeviceCategory>()
    for (const ev of currEvents) {
      if (!sessionDeviceMap.has(ev.sessionId)) {
        sessionDeviceMap.set(ev.sessionId, ev.device || 'Desktop')
      }
    }
    const deviceCounts = new Map<DeviceCategory, number>(deviceOrder.map((d) => [d, 0]))
    for (const dev of sessionDeviceMap.values()) {
      deviceCounts.set(dev, (deviceCounts.get(dev) || 0) + 1)
    }
    const devices = deviceOrder.map((name) => {
      const count = deviceCounts.get(name) || 0
      return {
        name,
        sessions: count,
        share: totalSessions > 0 ? Math.round((count / totalSessions) * 1000) / 10 : 0,
      }
    })

    // E-commerce Funnel & Product Performance
    const productViewsCount = currEvents.filter((e) => e.type === 'product_view').length
    const addToCartCount = currEvents.filter((e) => e.type === 'add_to_cart').length
    const checkoutStartCount = currEvents.filter((e) => e.type === 'checkout_start').length
    const purchasesCount = paidCurrOrders.length

    const addCartSessions = new Set(
      currEvents.filter((e) => e.type === 'add_to_cart').map((e) => e.sessionId),
    )
    const purchaseSessions = new Set(
      currEvents.filter((e) => e.type === 'purchase').map((e) => e.sessionId),
    )
    let abandonedCarts = 0
    for (const sid of addCartSessions) {
      if (!purchaseSessions.has(sid)) abandonedCarts += 1
    }
    const cartAbandonmentRate =
      addCartSessions.size > 0
        ? Math.round((abandonedCarts / addCartSessions.size) * 1000) / 10
        : 0
    const productConversionRate =
      productViewsCount > 0
        ? Math.round((purchasesCount / productViewsCount) * 1000) / 10
        : 0

    // Best-Selling Products & Revenue by Product (from paid orders + product views)
    const productPerfMap = new Map<
      string,
      { id: number; name: string; units: number; revenue: number; views: number }
    >()
    for (const ev of currEvents) {
      if (ev.type === 'product_view' && ev.productId) {
        const key = String(ev.productId)
        const cur = productPerfMap.get(key) ?? {
          id: ev.productId,
          name: ev.productName || `Product #${ev.productId}`,
          units: 0,
          revenue: 0,
          views: 0,
        }
        cur.views += 1
        productPerfMap.set(key, cur)
      }
    }
    for (const o of paidCurrOrders) {
      for (const item of o.items || []) {
        const pid = Number(item.id) || 0
        const name = String(item.name || `Product #${pid}`)
        const key = pid > 0 ? String(pid) : name
        const qty = Number(item.quantity) || 1
        const rev = (Number(item.price) || 0) * qty
        const cur = productPerfMap.get(key) ?? { id: pid, name, units: 0, revenue: 0, views: 0 }
        cur.units += qty
        cur.revenue += rev
        productPerfMap.set(key, cur)
      }
    }

    const catalogById = new Map<number, CatalogProductRecord>()
    const catalogByName = new Map<string, CatalogProductRecord>()
    const soldOutProducts: Array<{
      id: number
      name: string
      category: string
      price: string
      stock: number
      sales: number
      status: string
    }> = []
    const lowStockProducts: Array<{
      id: number
      name: string
      category: string
      price: string
      stock: number
      sales: number
      status: string
    }> = []

    for (const cp of catalogProducts) {
      const pid = Number(cp.id) || 0
      const pname = String(cp.name || `Product #${pid}`)
      const stock = Math.max(0, Number(cp.stock ?? 0))
      const rawStatus = String(cp.status || '')
      if (pid > 0) catalogById.set(pid, cp)
      catalogByName.set(pname.toLowerCase(), cp)

      const isSoldOut = stock <= 0 || rawStatus === 'Out of Stock'
      const isLowStock = !isSoldOut && (stock < 20 || rawStatus === 'Low Stock')
      const summary = {
        id: pid,
        name: pname,
        category: String(cp.category || 'Agarbathis'),
        price: String(cp.price || '₹0'),
        stock,
        sales: Number(cp.sales ?? 0),
        status: isSoldOut ? 'Sold Out' : isLowStock ? 'Low Stock' : 'In Stock',
      }
      if (isSoldOut) soldOutProducts.push(summary)
      else if (isLowStock) lowStockProducts.push(summary)
    }

    const totalCatalogProducts = catalogProducts.length
    const soldOutCount = soldOutProducts.length
    const lowStockCount = lowStockProducts.length
    const inStockCount = Math.max(0, totalCatalogProducts - soldOutCount - lowStockCount)

    const bestSellingProducts = Array.from(productPerfMap.values())
      .filter((p) => p.units > 0 || p.revenue > 0)
      .sort((a, b) => b.revenue - a.revenue || b.units - a.units)
      .slice(0, 8)
      .map((p) => {
        const match =
          (p.id > 0 ? catalogById.get(p.id) : undefined) ??
          catalogByName.get(p.name.toLowerCase())
        const stock = match ? Math.max(0, Number(match.stock ?? 0)) : null
        const stockStatus =
          stock === null
            ? 'Unknown'
            : stock <= 0 || match?.status === 'Out of Stock'
              ? 'Sold Out'
              : stock < 20 || match?.status === 'Low Stock'
                ? 'Low Stock'
                : 'In Stock'
        return {
          ...p,
          revenue: Math.round(p.revenue),
          stock,
          stockStatus,
        }
      })

    // Recent Analytics Activity (paginated, anonymized — no customer PII)
    const totalActivity = currOrders.length
    const totalActivityPages = Math.max(1, Math.ceil(totalActivity / ACTIVITY_PAGE_SIZE))
    const safePage = Math.min(page, totalActivityPages)
    const pagedOrders = currOrders.slice(
      (safePage - 1) * ACTIVITY_PAGE_SIZE,
      safePage * ACTIVITY_PAGE_SIZE,
    )

    const recentActivity = pagedOrders.map((o) => {
      const itemsCount = (o.items || []).reduce((s, i) => s + (Number(i.quantity) || 1), 0)
      const region = [o.shipment?.city, o.shipment?.state].filter(Boolean).join(', ') || 'India'
      return {
        orderId: o.id || o._id,
        status: String(o.status || 'Processing'),
        payment: String(o.payment || 'Online').toUpperCase(),
        itemsCount,
        total: Math.round(Number(o.total) || 0),
        region,
        createdAt: Number(o.createdAt) || Date.now(),
      }
    })

    // Order Status Breakdown (all orders in range, including Cancelled/Refunded for visibility)
    const statusOrder = ['Processing', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled']
    const statusMap = new Map<string, { status: string; count: number; revenue: number }>(
      statusOrder.map((s) => [s, { status: s, count: 0, revenue: 0 }]),
    )
    for (const o of currOrders) {
      const st = String(o.status || 'Processing')
      const cur = statusMap.get(st) ?? { status: st, count: 0, revenue: 0 }
      cur.count += 1
      cur.revenue += Math.round(Number(o.total) || 0)
      statusMap.set(st, cur)
    }
    const orderStatusBreakdown = Array.from(statusMap.values())

    return NextResponse.json({
      ok: true,
      dataMode: 'real' as const,
      realSummary: {
        orders: currOrdersCount,
        revenue: Math.round(currRevenue),
        pageViews: currPageViewsList.length,
      },
      meta: {
        range,
        granularity,
        label,
        fromIst: formatIstYmd(startMs),
        toIst: formatIstYmd(endMs),
        timezone: 'IST (Asia/Kolkata)',
        currency: 'INR',
        earliestOrderIst: earliestOrder[0]?.createdAt ? formatIstYmd(Number(earliestOrder[0].createdAt)) : null,
        earliestTrafficIst: earliestEvent[0]?.createdAt ? formatIstYmd(Number(earliestEvent[0].createdAt)) : null,
      },
      kpis: {
        revenue: { value: Math.round(currRevenue), prev: Math.round(prevRevenue), changePct: pctChange(currRevenue, prevRevenue) },
        orders: { value: currOrdersCount, prev: prevOrdersCount, changePct: pctChange(currOrdersCount, prevOrdersCount) },
        aov: { value: currAov, prev: prevAov, changePct: pctChange(currAov, prevAov) },
        pageViews: { value: currPageViewsList.length, prev: prevPageViewsCount, changePct: pctChange(currPageViewsList.length, prevPageViewsCount) },
        uniqueVisitors: { value: currVisitorsSet.size, prev: prevVisitorsCount, changePct: pctChange(currVisitorsSet.size, prevVisitorsCount) },
        conversionRate: { value: currConv, prev: prevConv, changePct: pctChange(currConv, prevConv) },
      },
      series,
      traffic: {
        pageViews: currPageViewsList.length,
        uniqueVisitors: currVisitorsSet.size,
        newVisitors,
        returningVisitors,
        totalSessions,
        avgSessionDurationSec,
        bounceRate,
      },
      topPages,
      sources,
      devices,
      ecommerce: {
        productViews: productViewsCount,
        addToCart: addToCartCount,
        checkoutInitiated: checkoutStartCount,
        purchases: purchasesCount,
        cartAbandonmentRate,
        productConversionRate,
        bestSellingProducts,
        inventory: {
          totalProducts: totalCatalogProducts,
          inStockCount,
          lowStockCount,
          soldOutCount,
          soldOutProducts: soldOutProducts.slice(0, 10),
          lowStockProducts: lowStockProducts.slice(0, 10),
        },
      },
      orderStatusBreakdown,
      recentActivity: {
        items: recentActivity,
        page: safePage,
        totalPages: totalActivityPages,
        totalItems: totalActivity,
      },
    })
  } catch (e) {
    return serverErrorResponse(e, 'api/analytics/overview')
  }
}
