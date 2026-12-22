// Pure synthetic demo-data generator for /analytics DEMO MODE.
// Never reads or writes MongoDB orders, products, or analytics_events.

import {
  formatIstYmd,
  resolveIstRange,
  type AnalyticsGranularity,
  type AnalyticsRangeKey,
} from './analytics'

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

function bucketKeyForIst(utcMs: number, granularity: AnalyticsGranularity): string {
  const ist = new Date(utcMs + IST_OFFSET_MS)
  if (granularity === 'monthly') {
    return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}`
  }
  if (granularity === 'weekly') {
    const day = ist.getUTCDay()
    const diffToMon = (day + 6) % 7
    const monMs =
      Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() - diffToMon) - IST_OFFSET_MS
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

// Deterministic pseudo-random helper seeded by bucket string so numbers stay stable on refresh
function hashSeed(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967295
}

export function buildDemoAnalyticsOverview(params: {
  range: AnalyticsRangeKey
  granularity: AnalyticsGranularity
  fromParam?: string | null
  toParam?: string | null
  page: number
}) {
  const { range, granularity, fromParam, toParam, page } = params
  const { startMs, endMs, label } = resolveIstRange(range, fromParam, toParam)

  const bucketKeys: string[] = []
  const seen = new Set<string>()
  const step = granularity === 'monthly' ? 28 * DAY_MS : granularity === 'weekly' ? 7 * DAY_MS : DAY_MS
  for (let ts = startMs; ts <= endMs; ts += step) {
    const k = bucketKeyForIst(ts, granularity)
    if (!seen.has(k)) {
      seen.add(k)
      bucketKeys.push(k)
    }
  }
  const endKey = bucketKeyForIst(endMs, granularity)
  if (!seen.has(endKey)) bucketKeys.push(endKey)

  const scale = granularity === 'monthly' ? 18 : granularity === 'weekly' ? 5 : 1
  const series = bucketKeys.map((key, idx) => {
    const r1 = hashSeed(`rev-${key}`)
    const r2 = hashSeed(`vis-${key}`)
    const wave = 0.78 + 0.45 * Math.sin(idx * 0.65 + r1 * 1.4)
    const orders = Math.max(1, Math.round((3 + r1 * 6) * scale * wave))
    const aov = Math.round(390 + r2 * 180)
    const revenue = orders * aov
    const pageViews = Math.max(18, Math.round((65 + r2 * 110) * scale * wave))
    const visitors = Math.max(10, Math.round(pageViews * (0.42 + r1 * 0.14)))
    return {
      key,
      label: formatBucketLabel(key, granularity),
      revenue,
      orders,
      pageViews,
      visitors,
    }
  })

  const totalRevenue = series.reduce((s, b) => s + b.revenue, 0)
  const totalOrders = series.reduce((s, b) => s + b.orders, 0)
  const aov = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0
  const totalPageViews = series.reduce((s, b) => s + b.pageViews, 0)
  const totalVisitors = Math.max(1, Math.round(series.reduce((s, b) => s + b.visitors, 0) * 0.78))
  const totalSessions = Math.max(totalVisitors, Math.round(totalPageViews * 0.44))
  const conversionRate =
    totalSessions > 0 ? Math.round((totalOrders / totalSessions) * 1000) / 10 : 0

  const prevRevenue = Math.round(totalRevenue * 0.86)
  const prevOrders = Math.max(1, Math.round(totalOrders * 0.88))
  const prevAov = Math.round(prevRevenue / prevOrders)
  const prevViews = Math.round(totalPageViews * 0.84)
  const prevVisitors = Math.round(totalVisitors * 0.85)
  const prevConv = Math.round((conversionRate * 0.92) * 10) / 10

  const pct = (c: number, p: number) =>
    p === 0 ? null : Math.round(((c - p) / p) * 1000) / 10

  const pageWeights = [
    { path: '/', w: 0.28 },
    { path: '/collection', w: 0.21 },
    { path: '/products/1', w: 0.13 },
    { path: '/products/2', w: 0.1 },
    { path: '/gifts', w: 0.09 },
    { path: '/our-story', w: 0.07 },
    { path: '/cart', w: 0.07 },
    { path: '/checkout', w: 0.05 },
  ]

  const topPages = pageWeights.map((p) => {
    const views = Math.max(1, Math.round(totalPageViews * p.w))
    return {
      path: p.path,
      views,
      uniqueVisitors: Math.max(1, Math.round(views * 0.62)),
      share: Math.round(p.w * 1000) / 10,
    }
  })

  const sources = [
    { name: 'Direct', sessions: Math.round(totalSessions * 0.36), share: 36 },
    { name: 'Google Organic', sessions: Math.round(totalSessions * 0.29), share: 29 },
    { name: 'Social Media', sessions: Math.round(totalSessions * 0.19), share: 19 },
    { name: 'Campaign / UTM', sessions: Math.round(totalSessions * 0.1), share: 10 },
    { name: 'Referral', sessions: Math.max(0, totalSessions - Math.round(totalSessions * 0.94)), share: 6 },
  ]

  const mobileSessions = Math.round(totalSessions * 0.68)
  const desktopSessions = Math.round(totalSessions * 0.26)
  const tabletSessions = Math.max(0, totalSessions - mobileSessions - desktopSessions)
  const devices = [
    { name: 'Mobile', sessions: mobileSessions, share: 68 },
    { name: 'Desktop', sessions: desktopSessions, share: 26 },
    { name: 'Tablet', sessions: tabletSessions, share: 6 },
  ]

  const productViews = Math.round(totalPageViews * 0.38)
  const addToCart = Math.max(totalOrders + 2, Math.round(productViews * 0.22))
  const checkoutInitiated = Math.max(totalOrders + 1, Math.round(addToCart * 0.54))
  const cartAbandonmentRate =
    addToCart > 0 ? Math.round(((addToCart - totalOrders) / addToCart) * 1000) / 10 : 0
  const productConversionRate =
    productViews > 0 ? Math.round((totalOrders / productViews) * 1000) / 10 : 0

  const bestSellingProducts = [
    { id: 1, name: 'Shri Champa Divine Agarbathi', units: Math.max(2, Math.round(totalOrders * 0.42)), revenue: Math.round(totalRevenue * 0.26), views: Math.round(productViews * 0.24), stock: 120, stockStatus: 'In Stock' },
    { id: 2, name: 'Shri Jasmine Divine Agarbathi', units: Math.max(2, Math.round(totalOrders * 0.34)), revenue: Math.round(totalRevenue * 0.21), views: Math.round(productViews * 0.19), stock: 85, stockStatus: 'In Stock' },
    { id: 3, name: 'Shri Chandanmala Sambrani Cup', units: Math.max(1, Math.round(totalOrders * 0.28)), revenue: Math.round(totalRevenue * 0.19), views: Math.round(productViews * 0.17), stock: 12, stockStatus: 'Low Stock' },
    { id: 4, name: 'BLR Temple Flower Combo', units: Math.max(1, Math.round(totalOrders * 0.2)), revenue: Math.round(totalRevenue * 0.18), views: Math.round(productViews * 0.14), stock: 0, stockStatus: 'Sold Out' },
    { id: 5, name: 'Shri Rose Divine Agarbathi', units: Math.max(1, Math.round(totalOrders * 0.18)), revenue: Math.round(totalRevenue * 0.16), views: Math.round(productViews * 0.12), stock: 64, stockStatus: 'In Stock' },
  ]

  const inventory = {
    totalProducts: 12,
    inStockCount: 9,
    lowStockCount: 2,
    soldOutCount: 1,
    soldOutProducts: [
      { id: 4, name: 'BLR Temple Flower Combo', category: 'Combos', price: '₹399', stock: 0, sales: 142, status: 'Sold Out' },
    ],
    lowStockProducts: [
      { id: 3, name: 'Shri Chandanmala Sambrani Cup', category: 'Sambrani', price: '₹249', stock: 12, sales: 96, status: 'Low Stock' },
      { id: 8, name: 'Sacred Temple Dhoop Cones', category: 'Dhoop', price: '₹199', stock: 9, sales: 74, status: 'Low Stock' },
    ],
  }

  const delivered = Math.max(1, Math.round(totalOrders * 0.52))
  const shipped = Math.max(1, Math.round(totalOrders * 0.2))
  const confirmed = Math.max(1, Math.round(totalOrders * 0.16))
  const processing = Math.max(0, totalOrders - delivered - shipped - confirmed)
  const cancelled = Math.max(1, Math.round(totalOrders * 0.06))
  const orderStatusBreakdown = [
    { status: 'Processing', count: processing, revenue: processing * aov },
    { status: 'Confirmed', count: confirmed, revenue: confirmed * aov },
    { status: 'Shipped', count: shipped, revenue: shipped * aov },
    { status: 'Delivered', count: delivered, revenue: delivered * aov },
    { status: 'Cancelled', count: cancelled, revenue: cancelled * 240 },
  ]

  const demoOrders = [
    { orderId: 'DEMO-8421', status: 'Delivered', payment: 'UPI', itemsCount: 3, total: 480, region: 'Chennai, Tamil Nadu', createdAt: endMs - 2 * 3600000 },
    { orderId: 'DEMO-8420', status: 'Shipped', payment: 'CARD', itemsCount: 2, total: 360, region: 'Salem, Tamil Nadu', createdAt: endMs - 7 * 3600000 },
    { orderId: 'DEMO-8419', status: 'Confirmed', payment: 'UPI', itemsCount: 4, total: 620, region: 'Bengaluru, Karnataka', createdAt: endMs - 14 * 3600000 },
    { orderId: 'DEMO-8418', status: 'Processing', payment: 'UPI', itemsCount: 1, total: 180, region: 'Madurai, Tamil Nadu', createdAt: endMs - 22 * 3600000 },
    { orderId: 'DEMO-8417', status: 'Delivered', payment: 'CARD', itemsCount: 5, total: 750, region: 'Coimbatore, Tamil Nadu', createdAt: endMs - 31 * 3600000 },
  ]

  return {
    ok: true,
    dataMode: 'demo' as const,
    meta: {
      range,
      granularity,
      label,
      fromIst: formatIstYmd(startMs),
      toIst: formatIstYmd(endMs),
      timezone: 'IST (Asia/Kolkata)',
      currency: 'INR',
      earliestOrderIst: null,
      earliestTrafficIst: null,
    },
    kpis: {
      revenue: { value: totalRevenue, prev: prevRevenue, changePct: pct(totalRevenue, prevRevenue) },
      orders: { value: totalOrders, prev: prevOrders, changePct: pct(totalOrders, prevOrders) },
      aov: { value: aov, prev: prevAov, changePct: pct(aov, prevAov) },
      pageViews: { value: totalPageViews, prev: prevViews, changePct: pct(totalPageViews, prevViews) },
      uniqueVisitors: { value: totalVisitors, prev: prevVisitors, changePct: pct(totalVisitors, prevVisitors) },
      conversionRate: { value: conversionRate, prev: prevConv, changePct: pct(conversionRate, prevConv) },
    },
    series,
    traffic: {
      pageViews: totalPageViews,
      uniqueVisitors: totalVisitors,
      newVisitors: Math.round(totalVisitors * 0.68),
      returningVisitors: Math.max(0, totalVisitors - Math.round(totalVisitors * 0.68)),
      totalSessions,
      avgSessionDurationSec: 164,
      bounceRate: 34.2,
    },
    topPages,
    sources,
    devices,
    ecommerce: {
      productViews,
      addToCart,
      checkoutInitiated,
      purchases: totalOrders,
      cartAbandonmentRate,
      productConversionRate,
      bestSellingProducts,
      inventory,
    },
    orderStatusBreakdown,
    recentActivity: {
      items: demoOrders,
      page: Math.max(1, page),
      totalPages: 1,
      totalItems: demoOrders.length,
    },
  }
}
