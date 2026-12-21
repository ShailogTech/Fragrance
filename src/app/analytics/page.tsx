'use client'

import React, { useCallback, useEffect, useState } from 'react'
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

interface KpiMetric {
  value: number
  prev: number
  changePct: number | null
}

interface OverviewResponse {
  ok: boolean
  meta: {
    range: RangeKey
    granularity: Granularity
    label: string
    fromIst: string
    toIst: string
    timezone: string
    currency: string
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
    bestSellingProducts: Array<{ id: number; name: string; units: number; revenue: number; views: number }>
  }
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
  { key: '7d', label: 'Last 7 Days' },
  { key: '30d', label: 'Last 30 Days' },
  { key: '90d', label: 'Last 90 Days' },
  { key: 'this_month', label: 'This Month' },
  { key: 'last_month', label: 'Last Month' },
  { key: 'custom', label: 'Custom' },
]

const DEVICE_COLORS: Record<string, string> = {
  Mobile: '#4f46e5',
  Desktop: '#0ea5e9',
  Tablet: '#10b981',
}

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
    return <span className="text-[11px] font-medium text-slate-400">No prior data</span>
  }
  const positive = pct >= 0
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
        positive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
      }`}
    >
      {positive ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
      {Math.abs(pct)}%
    </span>
  )
}

function EmptyChartState({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center">
      <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mb-2.5">
        <BarChart3 className="w-5 h-5" />
      </div>
      <p className="text-sm font-medium text-slate-700">{title}</p>
      <p className="text-xs text-slate-500 mt-0.5 max-w-xs">{subtitle}</p>
    </div>
  )
}

export default function StandaloneAnalyticsPage() {
  const router = useRouter()
  const [session, setSession] = useState<Session | null>(null)
  const [authChecked, setAuthChecked] = useState(false)

  const [range, setRange] = useState<RangeKey>('30d')
  const [granularity, setGranularity] = useState<Granularity>('daily')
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
  }, [activityPage, customFrom, customTo, granularity, range, router, session])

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
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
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
          color: 'text-indigo-600 bg-indigo-50',
        },
        {
          label: 'Total Orders',
          value: data.kpis.orders.value.toLocaleString('en-IN'),
          metric: data.kpis.orders,
          icon: ShoppingBag,
          color: 'text-emerald-600 bg-emerald-50',
        },
        {
          label: 'Avg Order Value',
          value: formatInr(data.kpis.aov.value),
          metric: data.kpis.aov,
          icon: TrendingUp,
          color: 'text-sky-600 bg-sky-50',
        },
        {
          label: 'Total Page Views',
          value: data.kpis.pageViews.value.toLocaleString('en-IN'),
          metric: data.kpis.pageViews,
          icon: Eye,
          color: 'text-violet-600 bg-violet-50',
        },
        {
          label: 'Unique Visitors',
          value: data.kpis.uniqueVisitors.value.toLocaleString('en-IN'),
          metric: data.kpis.uniqueVisitors,
          icon: Users,
          color: 'text-amber-600 bg-amber-50',
        },
        {
          label: 'Conversion Rate',
          value: `${data.kpis.conversionRate.value}%`,
          metric: data.kpis.conversionRate,
          icon: Activity,
          color: 'text-teal-600 bg-teal-50',
        },
      ]
    : []

  const hasTrafficData = (data?.traffic.pageViews ?? 0) > 0 || (data?.traffic.totalSessions ?? 0) > 0
  const hasOrderSeries = (data?.series.some((s) => s.revenue > 0 || s.orders > 0) ?? false)

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 leading-tight">
                Shri Fragrance Analytics
              </h1>
              <p className="text-xs text-slate-500">
                {data?.meta ? `${data.meta.fromIst} to ${data.meta.toIst} · ${data.meta.timezone}` : 'IST (Asia/Kolkata) · INR (₹)'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadAnalytics()}
              disabled={loading}
              className="h-8 px-3 text-xs border-slate-200 bg-white text-slate-700 hover:bg-slate-50 gap-1.5"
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
              className="h-8 px-3 text-xs text-slate-600 hover:text-rose-600 hover:bg-rose-50 gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Date Range Filter Bar */}
        <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            <Calendar className="w-4 h-4 text-slate-400 shrink-0 mr-1" />
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setRange(opt.key)
                  setActivityPage(1)
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  range === opt.key
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100'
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
                className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs text-slate-700 bg-white"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                aria-label="To date"
                className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs text-slate-700 bg-white"
              />
            </div>
          )}
        </section>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-center justify-between gap-3 text-xs text-rose-700">
            <span>{error}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void loadAnalytics()}
              className="h-7 text-xs border-rose-200 bg-white text-rose-700"
            >
              Retry
            </Button>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading && !data ? (
          <div className="space-y-6" aria-busy="true">
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="h-28 rounded-2xl border border-slate-200 bg-white p-4 animate-pulse" />
              ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 h-80 rounded-2xl border border-slate-200 bg-white animate-pulse" />
              <div className="h-80 rounded-2xl border border-slate-200 bg-white animate-pulse" />
            </div>
          </div>
        ) : data ? (
          <>
            {/* A. Overview KPI Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
              {kpiList.map((card) => (
                <div
                  key={card.label}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500">{card.label}</span>
                    <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${card.color}`}>
                      <card.icon className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline justify-between gap-2">
                    <span className="text-xl font-bold text-slate-900 tabular-nums">{card.value}</span>
                    <DeltaBadge pct={card.metric.changePct} />
                  </div>
                </div>
              ))}
            </section>

            {/* B. Revenue & Orders Combined Chart */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Revenue & Orders Analytics</h2>
                  <p className="text-xs text-slate-500">
                    Paid revenue (₹) and order count over {data.meta.label.toLowerCase()} (IST)
                  </p>
                </div>
                <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 self-start">
                  {(['daily', 'weekly', 'monthly'] as Granularity[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGranularity(g)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                        granularity === g ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              {hasOrderSeries ? (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={data.series} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis
                        yAxisId="rev"
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `₹${v}`}
                      />
                      <YAxis
                        yAxisId="ord"
                        orientation="right"
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #e2e8f0',
                          fontSize: '12px',
                        }}
                        formatter={(value: number, name: string) =>
                          name === 'Revenue' ? [formatInr(value), name] : [value, name]
                        }
                      />
                      <Bar yAxisId="rev" dataKey="revenue" name="Revenue" fill="#4f46e5" radius={[6, 6, 0, 0]} maxBarSize={36} />
                      <Line
                        yAxisId="ord"
                        type="monotone"
                        dataKey="orders"
                        name="Orders"
                        stroke="#10b981"
                        strokeWidth={2.5}
                        dot={{ r: 3 }}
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
            </section>

            {/* C. Website Traffic Analytics + F. Device Analytics */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">Website Traffic Analytics</h2>
                    <p className="text-xs text-slate-500">
                      Page views, unique visitors, sessions, and engagement
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-600">
                    <span>New: <strong className="text-slate-900">{data.traffic.newVisitors}</strong></span>
                    <span>Returning: <strong className="text-slate-900">{data.traffic.returningVisitors}</strong></span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                    <p className="text-[11px] text-slate-500">Total Sessions</p>
                    <p className="text-base font-bold text-slate-900 mt-0.5 tabular-nums">{data.traffic.totalSessions}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                    <p className="text-[11px] text-slate-500">Avg Session Duration</p>
                    <p className="text-base font-bold text-slate-900 mt-0.5 tabular-nums flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {formatDuration(data.traffic.avgSessionDurationSec)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                    <p className="text-[11px] text-slate-500">Bounce Rate</p>
                    <p className="text-base font-bold text-slate-900 mt-0.5 tabular-nums">{data.traffic.bounceRate}%</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                    <p className="text-[11px] text-slate-500">Pages / Session</p>
                    <p className="text-base font-bold text-slate-900 mt-0.5 tabular-nums">
                      {data.traffic.totalSessions > 0
                        ? (data.traffic.pageViews / data.traffic.totalSessions).toFixed(1)
                        : '0.0'}
                    </p>
                  </div>
                </div>

                {hasTrafficData ? (
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={data.series} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                        <Area type="monotone" dataKey="pageViews" name="Page Views" stroke="#6366f1" fill="#6366f1" fillOpacity={0.14} strokeWidth={2} />
                        <Area type="monotone" dataKey="visitors" name="Unique Visitors" stroke="#0ea5e9" fill="#0ea5e9" fillOpacity={0.1} strokeWidth={2} />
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

              {/* F. Device Analytics */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs flex flex-col justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Device Analytics</h2>
                  <p className="text-xs text-slate-500">Session breakdown by device category</p>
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
                              <Cell key={d.name} fill={DEVICE_COLORS[d.name] || '#64748b'} />
                            ))}
                          </Pie>
                          <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-2">
                      {data.devices.map((d) => {
                        const Icon = d.name === 'Mobile' ? Smartphone : d.name === 'Tablet' ? Tablet : Laptop
                        return (
                          <div key={d.name} className="flex items-center justify-between text-xs">
                            <span className="flex items-center gap-2 text-slate-700 font-medium">
                              <Icon className="w-3.5 h-3.5 text-slate-400" />
                              {d.name}
                            </span>
                            <span className="tabular-nums text-slate-600">
                              <strong className="text-slate-900">{d.sessions}</strong> ({d.share}%)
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

            {/* D. Top Pages + E. Traffic Sources */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <h2 className="text-sm font-semibold text-slate-900">Top Pages</h2>
                <p className="text-xs text-slate-500 mb-4">Most visited storefront routes and traffic share</p>
                {data.topPages.length > 0 ? (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={data.topPages}
                        layout="vertical"
                        margin={{ top: 0, right: 16, left: 10, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                        <YAxis type="category" dataKey="path" width={120} tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                          formatter={(val: number, _name: string, item: { payload?: { uniqueVisitors: number; share: number } }) => [
                            `${val} views · ${item.payload?.uniqueVisitors ?? 0} unique (${item.payload?.share ?? 0}%)`,
                            'Traffic',
                          ]}
                        />
                        <Bar dataKey="views" fill="#4f46e5" radius={[0, 6, 6, 0]} barSize={18} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <EmptyChartState title="No page views yet" subtitle="Top visited pages will rank here." />
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">Traffic Sources</h2>
                    <p className="text-xs text-slate-500">Session attribution across channels</p>
                  </div>
                  <Globe className="w-4 h-4 text-slate-400" />
                </div>
                <div className="space-y-3.5">
                  {data.sources.map((src) => (
                    <div key={src.name} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">{src.name}</span>
                        <span className="tabular-nums text-slate-600">
                          <strong className="text-slate-900">{src.sessions}</strong> sessions ({src.share}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-indigo-600 transition-all"
                          style={{ width: `${Math.max(src.share, src.sessions > 0 ? 3 : 0)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* G. E-commerce Analytics */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">E-commerce Funnel & Product Performance</h2>
                  <p className="text-xs text-slate-500">Conversion funnel and best-selling products by revenue</p>
                </div>
                <ShoppingCart className="w-4 h-4 text-slate-400" />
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
                  <div key={m.label} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <p className="text-[11px] text-slate-500">{m.label}</p>
                    <p className="text-lg font-bold text-slate-900 mt-0.5 tabular-nums">{m.val}</p>
                  </div>
                ))}
              </div>

              {data.ecommerce.bestSellingProducts.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-2.5 pr-4">Product</th>
                        <th className="py-2.5 px-3 text-right">Views</th>
                        <th className="py-2.5 px-3 text-right">Units Sold</th>
                        <th className="py-2.5 pl-3 text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.ecommerce.bestSellingProducts.map((p) => (
                        <tr key={`${p.id}-${p.name}`} className="hover:bg-slate-50/80">
                          <td className="py-2.5 pr-4 font-medium text-slate-800 flex items-center gap-2">
                            <Package className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate max-w-[260px]">{p.name}</span>
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-slate-600">{p.views}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-slate-700 font-medium">{p.units}</td>
                          <td className="py-2.5 pl-3 text-right tabular-nums font-semibold text-slate-900">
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

            {/* H. Recent Analytics Activity (Anonymized, no PII) */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Recent Conversion Activity</h2>
                  <p className="text-xs text-slate-500">
                    Anonymized recent orders (customer personal data omitted)
                  </p>
                </div>
                <span className="text-xs text-slate-500 tabular-nums">
                  {data.recentActivity.totalItems} total orders
                </span>
              </div>

              {data.recentActivity.items.length > 0 ? (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          <th className="py-2.5 pr-4">Order Ref</th>
                          <th className="py-2.5 px-3">Region</th>
                          <th className="py-2.5 px-3 text-right">Items</th>
                          <th className="py-2.5 px-3">Payment</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Amount</th>
                          <th className="py-2.5 pl-3 text-right">Time (IST)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.recentActivity.items.map((item) => (
                          <tr key={item.orderId} className="hover:bg-slate-50/80">
                            <td className="py-2.5 pr-4 font-semibold text-slate-800">{item.orderId}</td>
                            <td className="py-2.5 px-3 text-slate-600">{item.region}</td>
                            <td className="py-2.5 px-3 text-right tabular-nums text-slate-700">{item.itemsCount}</td>
                            <td className="py-2.5 px-3 text-slate-600">{item.payment}</td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                  item.status === 'Cancelled' || item.status === 'Failed'
                                    ? 'bg-rose-50 text-rose-700'
                                    : item.status === 'Delivered'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-indigo-50 text-indigo-700'
                                }`}
                              >
                                {item.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-slate-900">
                              {formatInr(item.total)}
                            </td>
                            <td className="py-2.5 pl-3 text-right text-slate-500 whitespace-nowrap">
                              {formatIstDateTime(item.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {data.recentActivity.totalPages > 1 && (
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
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
                          className="h-7 px-2 text-xs border-slate-200"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={data.recentActivity.page >= data.recentActivity.totalPages}
                          onClick={() => setActivityPage((p) => p + 1)}
                          className="h-7 px-2 text-xs border-slate-200"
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
