'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Globe,
  IndianRupee,
  Info,
  Laptop,
  LogOut,
  Package,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Tablet,
  TrendingUp,
  Users,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { getSession, logout as authLogout, subscribeAuth, type Session } from '@/lib/auth'
import { authHeaders } from '@/lib/client-auth'
import { BRAND_LOGO_URL } from '@/lib/catalog-data'
import { Button } from '@/components/ui/button'

type RangeKey =
  | 'today'
  | 'yesterday'
  | '7d'
  | '30d'
  | '90d'
  | 'this_month'
  | 'last_month'
  | 'custom'

type Granularity = 'daily' | 'weekly' | 'monthly'
type DataMode = 'auto' | 'real' | 'demo'

interface KpiMetric {
  value: number
  prev: number
  changePct: number | null
}

interface OverviewResponse {
  ok: boolean
  dataMode: 'real' | 'demo'
  realSummary: { orders: number; revenue: number; pageViews: number } | null
  meta: {
    range: RangeKey
    granularity: Granularity
    label: string
    fromIst: string
    toIst: string
    timezone: string
    currency: string
    earliestOrderIst: string | null
    earliestTrafficIst: string | null
  }
  kpis: {
    revenue: KpiMetric
    orders: KpiMetric
    aov: KpiMetric
    pageViews: KpiMetric
    uniqueVisitors: KpiMetric
    conversionRate: KpiMetric
  }
  series: Array<{
    key: string
    label: string
    revenue: number
    orders: number
    pageViews: number
    visitors: number
  }>
  traffic: {
    pageViews: number
    uniqueVisitors: number
    newVisitors: number
    returningVisitors: number
    totalSessions: number
    avgSessionDurationSec: number
    bounceRate: number
  }
  topPages: Array<{ path: string; views: number; uniqueVisitors: number; share: number }>
  sources: Array<{ name: string; sessions: number; share: number }>
  devices: Array<{ name: string; sessions: number; share: number }>
  ecommerce: {
    productViews: number
    addToCart: number
    checkoutInitiated: number
    purchases: number
    cartAbandonmentRate: number
    productConversionRate: number
    bestSellingProducts: Array<{
      id: number
      name: string
      units: number
      revenue: number
      views: number
      stock?: number | null
      stockStatus?: string
    }>
    inventory?: {
      totalProducts: number
      inStockCount: number
      lowStockCount: number
      soldOutCount: number
      soldOutProducts: Array<{
        id: number
        name: string
        category: string
        price: string
        stock: number
        sales: number
        status: string
      }>
      lowStockProducts: Array<{
        id: number
        name: string
        category: string
        price: string
        stock: number
        sales: number
        status: string
      }>
    }
  }
  orderStatusBreakdown: Array<{ status: string; count: number; revenue: number }>
  recentActivity: {
    items: Array<{
      orderId: string
      status: string
      payment: string
      itemsCount: number
      total: number
      region: string
      createdAt: number
    }>
    page: number
    totalPages: number
    totalItems: number
  }
}

const RANGE_OPTIONS: Array<{ key: RangeKey; label: string }> = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '7d', label: '7D' },
  { key: '30d', label: '30D' },
  { key: '90d', label: '90D' },
  { key: 'this_month', label: 'This Month' },
  { key: 'last_month', label: 'Last Month' },
  { key: 'custom', label: 'Custom' },
]

const DEVICE_COLORS: Record<string, string> = {
  Mobile: '#5E121B',
  Desktop: '#B88A3B',
  Tablet: '#D4722A',
}

const STATUS_STYLE: Record<string, string> = {
  Processing: 'bg-amber-50 text-amber-800 border-amber-200',
  Confirmed: 'bg-[#F4EBDC] text-[#5E121B] border-[#D4A853]/60',
  Shipped: 'bg-sky-50 text-sky-700 border-sky-200',
  Delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Cancelled: 'bg-red-50 text-red-700 border-red-200',
}

// Chart font size multiplier - increase this to make all chart text larger
const CHART_FONT_SIZE = 13 // default was 11

function formatInr(n: number): string {
  return `₹${Math.round(n).toLocaleString('en-IN')}`
}

function formatDuration(sec: number): string {
  if (sec <= 0) return '0s'
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}

function formatIstDateTime(ms: number): string {
  return new Date(ms).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

function DeltaBadge({ pct }: { pct: number | null }) {
  if (pct === null) {
    return <span className="text-xs font-medium text-[#7A5C38]/75">No prior data</span>
  }
  const positive = pct >= 0
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
        positive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'
      }`}
    >
      {positive ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
      {Math.abs(pct)}%
    </span>
  )
}

function EmptyChartState({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center">
      <div className="w-10 h-10 rounded-full bg-[#F4EBDC] border border-[#E6DAC4] text-[#9E6822] flex items-center justify-center mb-2.5">
        <BarChart3 className="w-5 h-5" />
      </div>
      <p className="text-sm font-semibold text-[#5E121B]">{title}</p>
      <p className="text-xs text-[#7A5C38] mt-0.5 max-w-xs">{subtitle}</p>
    </div>
  )
}

export default function StandaloneAnalyticsPage() {
  const router = useRouter()
  const [session, setSession] = useState<Session | null>(null)
  const [authChecked, setAuthChecked] = useState(false)

  const [range, setRange] = useState<RangeKey>('30d')
  const [granularity, setGranularity] = useState<Granularity>('daily')
  const [mode, setMode] = useState<DataMode>('auto')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [activityPage, setActivityPage] = useState(1)

  const [data, setData] = useState<OverviewResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const sync = () => {
      const s = getSession()
      setSession(s)
      setAuthChecked(true)
      if (!s) {
        router.replace('/login?next=/analytics')
      } else if (s.role !== 'admin') {
        router.replace('/dashboard?access=denied')
      }
    }
    sync()
    return subscribeAuth(sync)
  }, [router])

  const loadAnalytics = useCallback(async () => {
    if (!session || session.role !== 'admin') return
    if (range === 'custom' && (!customFrom || !customTo)) return
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams({
        range,
        granularity,
        mode,
        page: String(activityPage),
      })
      if (range === 'custom') {
        params.set('from', customFrom)
        params.set('to', customTo)
      }
      const res = await fetch(`/api/analytics/overview?${params.toString()}`, {
        headers: await authHeaders(),
        cache: 'no-store',
      })
      if (res.status === 401 || res.status === 403) {
        router.replace('/login?next=/analytics')
        return
      }
      const json = (await res.json()) as OverviewResponse & { error?: string }
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Failed to load analytics.')
      }
      setData(json)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to fetch analytics.')
    } finally {
      setLoading(false)
    }
  }, [activityPage, customFrom, customTo, granularity, mode, range, router, session])

  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (active) void loadAnalytics()
    })
    return () => {
      active = false
    }
  }, [loadAnalytics])

  if (!authChecked || !session || session.role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#FAF6EE] flex items-center justify-center">
        <div className="flex items-center gap-2 text-sm text-[#5E121B]">
          <RefreshCw className="w-4 h-4 animate-spin text-[#B88A3B]" />
          <span>Verifying analytics access...</span>
        </div>
      </div>
    )
  }

  const kpiList = data
    ? [
        {
          label: 'Total Revenue',
          value: formatInr(data.kpis.revenue.value),
          metric: data.kpis.revenue,
          icon: IndianRupee,
          accent: 'bg-[#5E121B]',
          iconCls: 'bg-[#5E121B]/10 text-[#5E121B] border-[#5E121B]/20',
        },
        {
          label: 'Total Orders',
          value: data.kpis.orders.value.toLocaleString('en-IN'),
          metric: data.kpis.orders,
          icon: ShoppingBag,
          accent: 'bg-[#B88A3B]',
          iconCls: 'bg-[#B88A3B]/15 text-[#8A5A19] border-[#B88A3B]/30',
        },
        {
          label: 'Avg Order Value',
          value: formatInr(data.kpis.aov.value),
          metric: data.kpis.aov,
          icon: TrendingUp,
          accent: 'bg-[#D4722A]',
          iconCls: 'bg-[#D4722A]/12 text-[#A55218] border-[#D4722A]/25',
        },
        {
          label: 'Total Page Views',
          value: data.kpis.pageViews.value.toLocaleString('en-IN'),
          metric: data.kpis.pageViews,
          icon: Eye,
          accent: 'bg-[#8A2430]',
          iconCls: 'bg-[#8A2430]/10 text-[#8A2430] border-[#8A2430]/20',
        },
        {
          label: 'Unique Visitors',
          value: data.kpis.uniqueVisitors.value.toLocaleString('en-IN'),
          metric: data.kpis.uniqueVisitors,
          icon: Users,
          accent: 'bg-emerald-700',
          iconCls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        },
        {
          label: 'Conversion Rate',
          value: `${data.kpis.conversionRate.value}%`,
          metric: data.kpis.conversionRate,
          icon: Activity,
          accent: 'bg-[#5E121B]',
          iconCls: 'bg-[#F4EBDC] text-[#5E121B] border-[#D4A853]/50',
        },
      ]
    : []

  const hasTrafficData = (data?.traffic.pageViews ?? 0) > 0 || (data?.traffic.totalSessions ?? 0) > 0
  const hasOrderSeries = data?.series.some((s) => s.revenue > 0 || s.orders > 0) ?? false

  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#2D1410]">
      {/* Branded Champagne Header */}
      <header className="sticky top-0 z-30 border-b border-[#D9C7A8] bg-[#F4EBDC]/95 backdrop-blur-md">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white border border-[#D4A853]/50 p-1 flex items-center justify-center shrink-0 shadow-2xs">
              <Image
                src={BRAND_LOGO_URL}
                alt="Shri Fragrance"
                width={32}
                height={32}
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-[#5E121B] tracking-[0.02em] leading-tight">
                Shri Fragrance Analytics
              </h1>
              <p className="text-[11px] sm:text-xs text-[#7A5C38]">
                {data?.meta
                  ? `${data.meta.fromIst} to ${data.meta.toIst} · ${data.meta.timezone}`
                  : 'IST (Asia/Kolkata) · INR (₹)'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {data && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider border ${
                  data.dataMode === 'demo'
                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    data.dataMode === 'demo' ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                />
                {data.dataMode === 'demo' ? 'Demo Data' : 'Live Data'}
              </span>
            )}
            <div className="inline-flex rounded-lg border border-[#D9C7A8] bg-white p-0.5">
              {(
                [
                  { key: 'auto', label: 'Auto' },
                  { key: 'real', label: 'Live' },
                  { key: 'demo', label: 'Demo' },
                ] as const
              ).map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setMode(m.key)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    mode === m.key
                      ? 'bg-[#5E121B] text-[#FAF6EE]'
                      : 'text-[#5A3A1E] hover:text-[#5E121B]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadAnalytics()}
              disabled={loading}
              className="h-8 px-3 text-xs border-[#D9C7A8] bg-white text-[#5E121B] hover:bg-[#FAF6EE] gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                void authLogout()
                router.replace('/login?next=/analytics')
              }}
              className="h-8 px-3 text-xs text-[#5E121B] hover:text-red-700 hover:bg-red-50 gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Date Range Filter Bar */}
        <section className="rounded-2xl border border-[#E6DAC4] bg-white p-3.5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            <Calendar className="w-4 h-4 text-[#9E6822] shrink-0 mr-1" />
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setRange(opt.key)
                  setActivityPage(1)
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  range === opt.key
                    ? 'bg-[#5E121B] text-[#FAF6EE] shadow-2xs'
                    : 'text-[#5A3A1E] hover:bg-[#F4EBDC]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {range === 'custom' && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                aria-label="From date"
                className="h-8 px-2.5 rounded-lg border border-[#E6DAC4] text-xs text-[#3D0D14] bg-[#FAF6EE]"
              />
              <span className="text-xs text-[#7A5C38]">to</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                aria-label="To date"
                className="h-8 px-2.5 rounded-lg border border-[#E6DAC4] text-xs text-[#3D0D14] bg-[#FAF6EE]"
              />
            </div>
          )}
        </section>

        {/* Demo / Historical Coverage Notice */}
        {data && data.dataMode === 'demo' ? (
          <div className="rounded-xl border border-amber-300 bg-amber-50/90 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
            <div className="flex items-start gap-2">
              <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                <strong>DEMO DATA:</strong> Showing synthetic sample analytics across all 3 graphs because live storefront traffic events are not yet sufficient.
                {data.realSummary
                  ? ` Actual database records (${data.realSummary.orders} orders · ${formatInr(data.realSummary.revenue)}) are kept separate and never mixed.`
                  : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMode('real')}
              className="text-xs font-semibold text-[#5E121B] underline underline-offset-2 cursor-pointer shrink-0"
            >
              View Live Only
            </button>
          </div>
        ) : data && !hasTrafficData ? (
          <div className="rounded-xl border border-[#D4A853]/50 bg-[#F4EBDC]/75 px-4 py-2.5 flex items-start gap-2.5 text-xs text-[#5A3A1E]">
            <Info className="w-4 h-4 text-[#9E6822] shrink-0 mt-0.5" />
            <span>
              {data.meta.earliestTrafficIst
                ? `Live traffic tracking data is available starting ${data.meta.earliestTrafficIst} (IST). Earlier traffic is not fabricated.`
                : 'No live storefront traffic events are recorded in this range yet (localhost, bots, and admin traffic are excluded). Order & revenue metrics reflect actual MongoDB orders.'}
            </span>
          </div>
        ) : null}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-center justify-between gap-3 text-xs text-red-700">
            <span>{error}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void loadAnalytics()}
              className="h-7 text-xs border-red-200 bg-white text-red-700"
            >
              Retry
            </Button>
          </div>
        )}

        {loading && !data ? (
          <div className="space-y-6" aria-busy="true">
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="h-28 rounded-2xl border border-[#E6DAC4] bg-white p-4 animate-pulse" />
              ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 h-80 rounded-2xl border border-[#E6DAC4] bg-white animate-pulse" />
              <div className="h-80 rounded-2xl border border-[#E6DAC4] bg-white animate-pulse" />
            </div>
          </div>
        ) : data ? (
          <>
            {/* 1. Overview KPI Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
              {kpiList.map((card) => (
                <div
                  key={card.label}
                  className="relative overflow-hidden rounded-2xl border border-[#E6DAC4] bg-white p-4 shadow-2xs flex flex-col justify-between"
                >
                  <span className={`absolute inset-x-0 top-0 h-1 ${card.accent}`} aria-hidden="true" />
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-xs font-semibold text-[#7A5C38]">{card.label}</span>
                    <span className={`w-8 h-8 rounded-lg border flex items-center justify-center ${card.iconCls}`}>
                      <card.icon className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline justify-between gap-2">
                    <span className="text-xl font-bold text-[#3D0D14] tabular-nums">{card.value}</span>
                    <DeltaBadge pct={card.metric.changePct} />
                  </div>
                </div>
              ))}
            </section>

            {/* 2. Revenue Analytics + 3. Orders Analytics & Status Breakdown */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 rounded-2xl border border-[#E6DAC4] bg-white p-5 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-sm font-bold text-[#5E121B]">Revenue & Orders Analytics</h2>
                    <p className="text-xs text-[#7A5C38]">
                      Paid revenue (₹) and order trends over {data.meta.label.toLowerCase()} (IST)
                    </p>
                  </div>
                  <div className="inline-flex rounded-lg border border-[#E6DAC4] p-0.5 bg-[#FAF6EE] self-start">
                    {(['daily', 'weekly', 'monthly'] as Granularity[]).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGranularity(g)}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize transition-colors cursor-pointer ${
                          granularity === g ? 'bg-[#5E121B] text-[#FAF6EE] shadow-2xs' : 'text-[#5A3A1E] hover:text-[#5E121B]'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>

                {hasOrderSeries ? (
                  <div className="h-72 w-full min-h-[280px]">
                    <ResponsiveContainer width="100%" height={280}>
                      <ComposedChart data={data.series} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E6DAC4" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: CHART_FONT_SIZE, fill: '#7A5C38' }} axisLine={false} tickLine={false} />
                        <YAxis
                          yAxisId="rev"
                          tick={{ fontSize: CHART_FONT_SIZE, fill: '#7A5C38' }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `₹${v}`}
                        />
                        <YAxis
                          yAxisId="ord"
                          orientation="right"
                          allowDecimals={false}
                          tick={{ fontSize: CHART_FONT_SIZE, fill: '#7A5C38' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '12px',
                            border: '1px solid #E6DAC4',
                            backgroundColor: '#FFFDF5',
                            fontSize: CHART_FONT_SIZE,
                          }}
                          formatter={(value: number, name: string) =>
                            name === 'Revenue' ? [formatInr(value), name] : [value, name]
                          }
                        />
                        <Bar yAxisId="rev" dataKey="revenue" name="Revenue" fill="#5E121B" radius={[6, 6, 0, 0]} maxBarSize={36} />
                        <Line
                          yAxisId="ord"
                          type="monotone"
                          dataKey="orders"
                          name="Orders"
                          stroke="#B88A3B"
                          strokeWidth={2.5}
                          dot={{ r: 3.5, fill: '#B88A3B' }}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <EmptyChartState
                    title="No paid orders in this date range"
                    subtitle="Revenue and order trends will appear here once paid orders are recorded."
                  />
                )}
              </div>

              {/* Orders Status Breakdown */}
              <div className="rounded-2xl border border-[#E6DAC4] bg-white p-5 shadow-2xs flex flex-col justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[#5E121B]">Order Status Breakdown</h2>
                  <p className="text-xs text-[#7A5C38] mb-4">All orders by fulfillment stage</p>
                  <div className="space-y-2.5">
                    {data.orderStatusBreakdown.map((item) => (
                      <div
                        key={item.status}
                        className="flex items-center justify-between rounded-xl border border-[#E6DAC4]/75 bg-[#FAF6EE]/60 px-3 py-2.5 text-xs"
                      >
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            STATUS_STYLE[item.status] || 'bg-white text-[#5E121B] border-[#E6DAC4]'
                          }`}
                        >
                          {item.status}
                        </span>
                        <div className="text-right tabular-nums">
                          <span className="font-bold text-[#3D0D14]">{item.count}</span>
                          <span className="text-[#7A5C38] ml-2">{formatInr(item.revenue)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <p className="text-[11px] text-[#7A5C38] mt-4 pt-3 border-t border-[#E6DAC4]/60">
                  Cancelled & refunded orders are excluded from Total Revenue & AOV.
                </p>
              </div>
            </section>

            {/* 4. Website Traffic + 7. Device Analytics */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 rounded-2xl border border-[#E6DAC4] bg-white p-5 shadow-2xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-[#5E121B]">Website Traffic</h2>
                    <p className="text-xs text-[#7A5C38]">Daily page views, unique visitors, sessions & bounce rate</p>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-[#5A3A1E]">
                    <span>New: <strong className="text-[#3D0D14]">{data.traffic.newVisitors}</strong></span>
                    <span>Returning: <strong className="text-[#3D0D14]">{data.traffic.returningVisitors}</strong></span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl bg-[#FAF6EE] border border-[#E6DAC4]/80 p-3">
                    <p className="text-[11px] text-[#7A5C38]">Total Sessions</p>
                    <p className="text-base font-bold text-[#3D0D14] mt-0.5 tabular-nums">{data.traffic.totalSessions}</p>
                  </div>
                  <div className="rounded-xl bg-[#FAF6EE] border border-[#E6DAC4]/80 p-3">
                    <p className="text-[11px] text-[#7A5C38]">Avg Session Duration</p>
                    <p className="text-base font-bold text-[#3D0D14] mt-0.5 tabular-nums flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#9E6822]" />
                      {formatDuration(data.traffic.avgSessionDurationSec)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#FAF6EE] border border-[#E6DAC4]/80 p-3">
                    <p className="text-[11px] text-[#7A5C38]">Bounce Rate</p>
                    <p className="text-base font-bold text-[#3D0D14] mt-0.5 tabular-nums">{data.traffic.bounceRate}%</p>
                  </div>
                  <div className="rounded-xl bg-[#FAF6EE] border border-[#E6DAC4]/80 p-3">
                    <p className="text-[11px] text-[#7A5C38]">Pages / Session</p>
                    <p className="text-base font-bold text-[#3D0D14] mt-0.5 tabular-nums">
                      {data.traffic.totalSessions > 0
                        ? (data.traffic.pageViews / data.traffic.totalSessions).toFixed(1)
                        : '0.0'}
                    </p>
                  </div>
                </div>

                {hasTrafficData ? (
                  <div className="h-64 w-full min-h-[250px]">
                    <ResponsiveContainer width="100%" height={250}>
                      <AreaChart data={data.series} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E6DAC4" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: CHART_FONT_SIZE, fill: '#7A5C38' }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: CHART_FONT_SIZE, fill: '#7A5C38' }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #E6DAC4', backgroundColor: '#FFFDF5', fontSize: CHART_FONT_SIZE }} />
                        <Area type="monotone" dataKey="pageViews" name="Page Views" stroke="#B88A3B" fill="#D4A853" fillOpacity={0.22} strokeWidth={2.5} />
                        <Area type="monotone" dataKey="visitors" name="Unique Visitors" stroke="#5E121B" fill="#5E121B" fillOpacity={0.12} strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <EmptyChartState
                    title="No traffic events recorded yet"
                    subtitle="Live storefront visits (excluding localhost, bots, and admin traffic) will populate this chart."
                  />
                )}
              </div>

              {/* 7. Device Analytics */}
              <div className="rounded-2xl border border-[#E6DAC4] bg-white p-5 shadow-2xs flex flex-col justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[#5E121B]">Device Analytics</h2>
                  <p className="text-xs text-[#7A5C38]">Session breakdown by device category</p>
                </div>

                {hasTrafficData ? (
                  <>
                    <div className="h-44 w-full my-2">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={data.devices}
                            dataKey="sessions"
                            nameKey="name"
                            innerRadius={45}
                            outerRadius={70}
                            paddingAngle={3}
                          >
                            {data.devices.map((d) => (
                              <Cell key={d.name} fill={DEVICE_COLORS[d.name] || '#7A5C38'} />
                            ))}
                          </Pie>
                          <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #E6DAC4', backgroundColor: '#FFFDF5', fontSize: CHART_FONT_SIZE }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-2">
                      {data.devices.map((d) => {
                        const Icon = d.name === 'Mobile' ? Smartphone : d.name === 'Tablet' ? Tablet : Laptop
                        return (
                          <div key={d.name} className="flex items-center justify-between text-sm">
                            <span className="flex items-center gap-2 text-[#5A3A1E] font-medium">
                              <Icon className="w-4 h-4 text-[#9E6822]" />
                              {d.name}
                            </span>
                            <span className="tabular-nums text-[#7A5C38]">
                              <strong className="text-[#3D0D14]">{d.sessions}</strong> ({d.share}%)
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  </>
                ) : (
                  <EmptyChartState title="No device data" subtitle="Device breakdown will appear as visitors browse." />
                )}
              </div>
            </section>

            {/* 5. Top Pages + 6. Traffic Sources */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-2xl border border-[#E6DAC4] bg-white p-5 shadow-2xs">
                <h2 className="text-sm font-bold text-[#5E121B]">Top Pages</h2>
                <p className="text-xs text-[#7A5C38] mb-4">Most visited pages ranked by page views</p>
                {data.topPages.length > 0 ? (
                  <div className="h-64 w-full min-h-[256px]">
                    <ResponsiveContainer width="100%" height={256}>
                      <BarChart
                        data={data.topPages.map(p => ({ ...p, displayPath: p.path === '/' ? 'Home' : p.path }))}
                        layout="vertical"
                        margin={{ top: 0, right: 16, left: 10, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E6DAC4" horizontal={false} />
                        <XAxis type="number" allowDecimals={false} tick={{ fontSize: CHART_FONT_SIZE, fill: '#7A5C38' }} axisLine={false} tickLine={false} />
                        <YAxis type="category" dataKey="displayPath" width={120} tick={{ fontSize: CHART_FONT_SIZE, fill: '#3D0D14' }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{ borderRadius: '10px', border: '1px solid #E6DAC4', backgroundColor: '#FFFDF5', fontSize: CHART_FONT_SIZE }}
                          formatter={(val: number, _name: string, item: { payload?: { uniqueVisitors: number; share: number } }) => [
                            `${val} views · ${item.payload?.uniqueVisitors ?? 0} unique (${item.payload?.share ?? 0}%)`,
                            'Traffic',
                          ]}
                        />
                        <Bar dataKey="views" fill="#D4A853" radius={[0, 6, 6, 0]} barSize={18} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <EmptyChartState title="No page views yet" subtitle="Top visited pages will rank here." />
                )}
              </div>

              <div className="rounded-2xl border border-[#E6DAC4] bg-white p-5 shadow-2xs">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-sm font-bold text-[#5E121B]">Traffic Sources</h2>
                    <p className="text-xs text-[#7A5C38]">Session attribution across channels</p>
                  </div>
                  <Globe className="w-4 h-4 text-[#9E6822]" />
                </div>
                <div className="space-y-3.5">
                  {data.sources.map((src) => (
                    <div key={src.name} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-[#3D0D14]">{src.name}</span>
                        <span className="tabular-nums text-[#7A5C38]">
                          <strong className="text-[#5E121B]">{src.sessions}</strong> sessions ({src.share}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#F4EBDC] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#5E121B] to-[#B88A3B] transition-all"
                          style={{ width: `${Math.max(src.share, src.sessions > 0 ? 3 : 0)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* 8. E-commerce Funnel + 9. Product Analytics */}
            <section className="rounded-2xl border border-[#E6DAC4] bg-white p-5 shadow-2xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#5E121B]">E-commerce Funnel & Product Analytics</h2>
                  <p className="text-xs text-[#7A5C38]">Shopping funnel and best-selling products by revenue</p>
                </div>
                <ShoppingCart className="w-4 h-4 text-[#9E6822]" />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { label: 'Product Views', val: data.ecommerce.productViews },
                  { label: 'Add to Cart', val: data.ecommerce.addToCart },
                  { label: 'Checkout Initiated', val: data.ecommerce.checkoutInitiated },
                  { label: 'Purchases', val: data.ecommerce.purchases },
                  { label: 'Cart Abandonment', val: `${data.ecommerce.cartAbandonmentRate}%` },
                  { label: 'Product Conversion', val: `${data.ecommerce.productConversionRate}%` },
                ].map((m) => (
                  <div key={m.label} className="rounded-xl border border-[#E6DAC4]/80 bg-[#FAF6EE] p-3">
                    <p className="text-xs text-[#7A5C38]">{m.label}</p>
                    <p className="text-lg font-bold text-[#5E121B] mt-0.5 tabular-nums">{m.val}</p>
                  </div>
                ))}
              </div>

              {/* Product Inventory & Sold-Out Analytics */}
              {data.ecommerce.inventory && (
                <div className="rounded-xl border border-[#E6DAC4] bg-[#FAF6EE]/65 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#5E121B]">
                        Product Stock &amp; Sold-Out Breakdown
                      </h3>
                      <p className="text-xs text-[#7A5C38]">
                        Live catalog availability across all products
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                        data.ecommerce.inventory.soldOutCount > 0
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {data.ecommerce.inventory.soldOutCount} Sold Out
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl border border-[#E6DAC4]/80 bg-white p-3">
                      <p className="text-xs text-[#7A5C38]">Total Products</p>
                      <p className="text-lg font-bold text-[#5E121B] mt-0.5 tabular-nums">
                        {data.ecommerce.inventory.totalProducts}
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-200/80 bg-white p-3">
                      <p className="text-xs text-[#7A5C38]">In Stock</p>
                      <p className="text-lg font-bold text-emerald-700 mt-0.5 tabular-nums">
                        {data.ecommerce.inventory.inStockCount}
                      </p>
                    </div>
                    <div className="rounded-xl border border-amber-200/80 bg-white p-3">
                      <p className="text-xs text-[#7A5C38]">Low Stock (&lt; 20)</p>
                      <p className="text-lg font-bold text-amber-700 mt-0.5 tabular-nums">
                        {data.ecommerce.inventory.lowStockCount}
                      </p>
                    </div>
                    <div className="rounded-xl border border-red-200/80 bg-white p-3">
                      <p className="text-xs text-[#7A5C38]">Sold Out</p>
                      <p
                        className={`text-lg font-bold mt-0.5 tabular-nums ${
                          data.ecommerce.inventory.soldOutCount > 0 ? 'text-red-600' : 'text-[#5E121B]'
                        }`}
                      >
                        {data.ecommerce.inventory.soldOutCount}
                      </p>
                    </div>
                  </div>

                  {data.ecommerce.inventory.soldOutProducts.length > 0 ||
                  data.ecommerce.inventory.lowStockProducts.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="rounded-xl border border-[#E6DAC4] bg-white p-3.5">
                        <p className="text-xs font-bold text-red-700 mb-2">
                          Sold Out Products ({data.ecommerce.inventory.soldOutCount})
                        </p>
                        {data.ecommerce.inventory.soldOutProducts.length > 0 ? (
                          <div className="space-y-2">
                            {data.ecommerce.inventory.soldOutProducts.map((sp) => (
                              <div
                                key={`soldout-${sp.id}-${sp.name}`}
                                className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-[#E6DAC4]/50 last:border-b-0"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-[#3D0D14] truncate">{sp.name}</p>
                                  <p className="text-[11px] text-[#7A5C38]">
                                    {sp.category} · {sp.sales} total sold
                                  </p>
                                </div>
                                <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200">
                                  Sold Out
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-emerald-700">
                            0 products sold out — all items have stock available.
                          </p>
                        )}
                      </div>

                      <div className="rounded-xl border border-[#E6DAC4] bg-white p-3.5">
                        <p className="text-xs font-bold text-amber-800 mb-2">
                          Low Stock Products ({data.ecommerce.inventory.lowStockCount})
                        </p>
                        {data.ecommerce.inventory.lowStockProducts.length > 0 ? (
                          <div className="space-y-2">
                            {data.ecommerce.inventory.lowStockProducts.map((lp) => (
                              <div
                                key={`lowstock-${lp.id}-${lp.name}`}
                                className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-[#E6DAC4]/50 last:border-b-0"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-[#3D0D14] truncate">{lp.name}</p>
                                  <p className="text-[11px] text-[#7A5C38]">
                                    {lp.category} · {lp.sales} total sold
                                  </p>
                                </div>
                                <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 tabular-nums">
                                  {lp.stock} left
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-[#7A5C38]">No low-stock products right now.</p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-emerald-700 font-medium">
                      All {data.ecommerce.inventory.totalProducts} catalog products are currently well stocked (0 sold out).
                    </p>
                  )}
                </div>
              )}

              {data.ecommerce.bestSellingProducts.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#E6DAC4] bg-[#F4EBDC]/65 text-left text-xs font-semibold uppercase tracking-wider text-[#5E121B]">
                        <th className="py-2.5 px-3">Product</th>
                        <th className="py-2.5 px-3">Stock</th>
                        <th className="py-2.5 px-3 text-right">Views</th>
                        <th className="py-2.5 px-3 text-right">Units Sold</th>
                        <th className="py-2.5 px-3 text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6DAC4]/60">
                      {data.ecommerce.bestSellingProducts.map((p) => (
                        <tr key={`${p.id}-${p.name}`} className="hover:bg-[#FAF6EE]/80">
                          <td className="py-2.5 px-3 font-semibold text-[#3D0D14] flex items-center gap-2">
                            <Package className="w-4 h-4 text-[#9E6822] shrink-0" />
                            <span className="truncate max-w-[260px]">{p.name}</span>
                          </td>
                          <td className="py-2.5 px-3">
                            {p.stockStatus === 'Sold Out' ? (
                              <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200">
                                Sold Out
                              </span>
                            ) : p.stockStatus === 'Low Stock' ? (
                              <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 tabular-nums">
                                Low ({p.stock})
                              </span>
                            ) : p.stockStatus === 'In Stock' ? (
                              <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums">
                                In Stock ({p.stock})
                              </span>
                            ) : (
                              <span className="text-xs text-[#7A5C38]">—</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-[#7A5C38]">{p.views}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-[#5A3A1E] font-medium">{p.units}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums font-bold text-[#5E121B]">
                            {formatInr(p.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyChartState
                  title="No product sales in this period"
                  subtitle="Best-selling products and revenue by product will appear here."
                />
              )}
            </section>

            {/* 10. Recent Activity (Anonymized) */}
            <section className="rounded-2xl border border-[#E6DAC4] bg-white p-5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-sm font-bold text-[#5E121B]">Recent Activity</h2>
                  <p className="text-xs text-[#7A5C38]">
                    Recent order and conversion activity (customer personal details omitted)
                  </p>
                </div>
                <span className="text-xs text-[#7A5C38] tabular-nums">
                  {data.recentActivity.totalItems} total orders
                </span>
              </div>

              {data.recentActivity.items.length > 0 ? (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[#E6DAC4] bg-[#F4EBDC]/65 text-left text-xs font-semibold uppercase tracking-wider text-[#5E121B]">
                          <th className="py-2.5 px-3">Order Ref</th>
                          <th className="py-2.5 px-3">Region</th>
                          <th className="py-2.5 px-3 text-right">Items</th>
                          <th className="py-2.5 px-3">Payment</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Amount</th>
                          <th className="py-2.5 px-3 text-right">Time (IST)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6DAC4]/60">
                        {data.recentActivity.items.map((item) => (
                          <tr key={item.orderId} className="hover:bg-[#FAF6EE]/80">
                            <td className="py-2.5 px-3 font-semibold text-[#5E121B]">{item.orderId}</td>
                            <td className="py-2.5 px-3 text-[#5A3A1E]">{item.region}</td>
                            <td className="py-2.5 px-3 text-right tabular-nums text-[#5A3A1E]">{item.itemsCount}</td>
                            <td className="py-2.5 px-3 text-[#7A5C38]">{item.payment}</td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${
                                  STATUS_STYLE[item.status] || 'bg-[#FAF6EE] text-[#5E121B] border-[#E6DAC4]'
                                }`}
                              >
                                {item.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums font-bold text-[#3D0D14]">
                              {formatInr(item.total)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-[#7A5C38] whitespace-nowrap">
                              {formatIstDateTime(item.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {data.recentActivity.totalPages > 1 && (
                    <div className="mt-4 pt-3 border-t border-[#E6DAC4]/60 flex items-center justify-between text-xs text-[#7A5C38]">
                      <span>
                        Page {data.recentActivity.page} of {data.recentActivity.totalPages}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={data.recentActivity.page <= 1}
                          onClick={() => setActivityPage((p) => Math.max(1, p - 1))}
                          className="h-7 px-2 text-xs border-[#E6DAC4] bg-white text-[#5E121B]"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={data.recentActivity.page >= data.recentActivity.totalPages}
                          onClick={() => setActivityPage((p) => p + 1)}
                          className="h-7 px-2 text-xs border-[#E6DAC4] bg-white text-[#5E121B]"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <EmptyChartState
                  title="No orders in this date range"
                  subtitle="Recent conversion activity will appear here."
                />
              )}
            </section>
          </>
        ) : null}
      </main>
    </div>
  )
}
