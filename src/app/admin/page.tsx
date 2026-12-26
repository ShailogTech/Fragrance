'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import './admin-suite.css'
import Image from 'next/image'
import Link from 'next/link'
import { ProductImage } from '@/components/ProductImage'
import CategoriesTab from './_components/CategoriesTab'
import InventoryTab from './_components/InventoryTab'
import CouponsTab from './_components/CouponsTab'
import ReviewsTab from './_components/ReviewsTab'
import ReportsTab from './_components/ReportsTab'
import OrderStatusControl, { RefundDueBadge, SettleControl, type TrackingInput } from './_components/OrderStatusControl'
import EmailSettingsCard from './_components/EmailSettingsCard'
import { downloadCsv } from './_components/csv'
import { useRouter } from 'next/navigation'
import { useToast } from '@/hooks/use-toast'
import {
  ensureAdminSeed,
  getSession,
  logout as authLogout,
  subscribeAuth,
  type Session,
} from '@/lib/auth'
import { authHeaders } from '@/lib/client-auth'
import {
  fetchAllOrdersResult,
  updateOrderStatusOnServer,
  type StoredOrder,
} from '@/lib/orders'
import {
  BRAND_LOGO_URL,
  MAIN_CATEGORIES,
  isProductBestSeller,
  isProductVisible,
  resolveProductImage,
  resolveProductImages,
  type AdminProduct,
} from '@/lib/catalog-data'
import {
  createProduct,
  deleteProduct,
  fetchAdminCatalog,
  updateProduct,
  type ProductChanges,
} from '@/lib/catalog'
import { LOW_STOCK_THRESHOLD, effectiveStatus, validateProduct } from '@/lib/catalog-validation'
import { ORDER_STATUSES, countsAsRevenue } from '@/lib/order-status'
import { MIN_ORDER_VALUE } from '@/lib/constants'
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ComposedChart,
  Legend,
} from 'recharts'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Package,
  ShoppingCart,
  Users,
  BarChart3,
  Settings,
  Menu,
  X,
  Bell,
  Search,
  TrendingUp,
  IndianRupee,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Home,
  Plus,
  Edit3,
  Trash2,
  Star,
  Clock,
  CheckCircle2,
  XCircle,
  Truck,
  AlertCircle,
  RefreshCw,
  Download,
  Upload,
  Save,
  Mail,
  Phone,
  Shield,
  Lock,
  Globe,
  LogOut,
  Boxes,
  ExternalLink,
  Sun,
  Moon,
  Ticket,
  FileBarChart2,
  Zap,
  Calendar,
  Trophy,
  MoreVertical,
  ArrowRight,
  Store,
  LayoutGrid,
} from 'lucide-react'

// ====== TYPES ======

interface AdminCustomer {
  id: string
  name: string
  email: string
  phone: string
  role: string
  addressCount: number
  createdAt: string
}

interface AdminActivityItem {
  id: string
  type: 'order' | 'product' | 'inventory' | 'review' | 'status' | 'customer'
  label: string
  detail?: string
  target: AdminSection
  createdAt: string
}

type AdminSection =
  | 'dashboard'
  | 'products'
  | 'categories'
  | 'orders'
  | 'customers'
  | 'inventory'
  | 'coupons'
  | 'reviews'
  | 'reports'
  | 'analytics'
  | 'settings'
type AnalyticsRange = '7d' | '14d' | '30d' | '90d' | 'custom'
type DashboardRange = 'today' | '7d' | '30d' | '90d' | 'custom'

interface AdminAnalyticsOverview {
  ok: boolean
  kpis: {
    revenue: { value: number }
    orders: { value: number }
    aov: { value: number }
    pageViews: { value: number }
    uniqueVisitors: { value: number }
  }
  series: Array<{
    key: string
    label: string
    revenue: number
    orders: number
    pageViews: number
    visitors: number
  }>
  topPages: Array<{ path: string; views: number; uniqueVisitors: number; share: number }>
}

const NAV_ITEMS: Array<{
  key: AdminSection
  label: string
  icon: React.ComponentType<{ className?: string }>
}> = [
  { key: 'dashboard', label: 'Dashboard', icon: Home },
  { key: 'products', label: 'Products', icon: Package },
  { key: 'categories', label: 'Categories', icon: LayoutGrid },
  { key: 'orders', label: 'Orders', icon: ShoppingCart },
  { key: 'customers', label: 'Customers', icon: Users },
  { key: 'inventory', label: 'Inventory', icon: Boxes },
  { key: 'coupons', label: 'Coupons & Offers', icon: Ticket },
  { key: 'reviews', label: 'Reviews', icon: Star },
  { key: 'reports', label: 'Reports', icon: FileBarChart2 },
  { key: 'analytics', label: 'Analytics', icon: BarChart3 },
  { key: 'settings', label: 'Settings', icon: Settings },
]

const SECTION_META: Record<AdminSection, { title: string; subtitle: string }> = {
  dashboard: { title: 'Dashboard', subtitle: 'Overview of store sales, orders, inventory, and customers' },
  products: { title: 'Products', subtitle: 'Manage your fragrance catalog, pricing, stock, and status' },
  categories: { title: 'Categories', subtitle: 'Organize product categories, visibility, and descriptions' },
  orders: { title: 'Orders', subtitle: 'Review orders, verify payments, and update fulfillment status' },
  customers: { title: 'Customers', subtitle: 'View registered customers and their order history' },
  inventory: { title: 'Inventory', subtitle: 'Monitor stock levels, alerts, and apply stock adjustments' },
  coupons: { title: 'Coupons & Offers', subtitle: 'Create and manage discount codes and promotional offers' },
  reviews: { title: 'Reviews', subtitle: 'View and moderate customer product ratings and reviews' },
  reports: { title: 'Reports', subtitle: 'Download sales, order, product, and inventory reports' },
  analytics: { title: 'Analytics', subtitle: 'Sales, order trends, and product performance' },
  settings: { title: 'Settings', subtitle: 'Store rules and admin security' },
}

const parsePriceNum = (price: string | number): number => {
  if (typeof price === 'number') return Number.isFinite(price) ? price : 0
  const n = Number.parseInt(String(price || '0').replace(/[^\d]/g, ''), 10)
  return Number.isFinite(n) ? n : 0
}

const formatCurrency = (amount: number) => `₹${Math.round(amount).toLocaleString('en-IN')}`

const formatShortINR = (value: number): string => {
  const n = Math.round(Number(value) || 0)
  if (n >= 100000) {
    const l = n / 100000
    return `₹${l % 1 === 0 ? l.toFixed(0) : l.toFixed(1)}L`
  }
  if (n >= 1000) {
    const k = n / 1000
    return `₹${k >= 10 || k % 1 === 0 ? Math.round(k) : k.toFixed(1)}K`
  }
  return `₹${n}`
}

const formatRelativeTime = (isoOrDate: string): string => {
  const ts = Date.parse(isoOrDate)
  if (!Number.isFinite(ts)) return isoOrDate
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000))
  if (diffSec < 60) return 'Just now'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin} min ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  const diffDays = Math.floor(diffHr / 24)
  if (diffDays < 30) return `${diffDays}d ago`
  return new Date(ts).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })
}

const formatOrderDisplayDate = (order: StoredOrder): string => {
  const ts = order.createdAt || Date.parse(order.date)
  if (Number.isFinite(ts) && ts > 0) {
    return new Date(ts).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  }
  return order.date || '—'
}

/** Start of a picked day in the admin's own time zone (a bare date means UTC). */
const dayStartMs = (ymd: string): number => new Date(`${ymd}T00:00:00`).getTime()

const paymentLabel = (order: StoredOrder): string => {
  const method = !order.payment || order.payment === 'online' ? 'Online' : order.payment.toUpperCase()
  const state = { created: 'awaiting payment', paid: 'paid', failed: 'failed' }[order.paymentInfo?.status ?? '']
  return state ? `${method} · ${state}` : method
}

const EMPTY_PRODUCT_DRAFT = {
  name: '',
  category: 'Agarbathis',
  subcategory: '',
  price: '',
  mrp: '',
  stock: '0',
  numberOfSticks: '',
  status: 'Active',
  description: '',
  images: [] as string[],
  visible: true,
  showOnHomepage: false,
  isBestSeller: false,
}
type ProductDraft = typeof EMPTY_PRODUCT_DRAFT

/** The form as catalog fields; empty optional fields are null (= cleared). */
const draftToFields = (d: ProductDraft): ProductChanges => ({
  name: d.name.trim(),
  category: d.category.trim(),
  subcategory: d.subcategory.trim() || null,
  price: d.price.trim(),
  mrp: d.mrp.trim() || null,
  stock: d.stock.trim() === '' ? Number.NaN : Number(d.stock),
  numberOfSticks: d.numberOfSticks.trim() ? Number(d.numberOfSticks) : null,
  status: d.status,
  description: d.description.trim() || null,
  images: d.images.filter(Boolean).slice(0, 4),
  visible: d.visible,
  showOnHomepage: d.showOnHomepage,
  isBestSeller: d.isBestSeller,
})

const deriveInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || 'SF'

// ====== BADGES ======

function OrderStatusBadge({ status, compact = false }: { status: string; compact?: boolean }) {
  if (compact) {
    const cls =
      status === 'Delivered'
        ? 'bg-[#DDF5E5] text-[#1D7A3F] border-[#C3EBD0]'
        : status === 'Shipped'
          ? 'bg-[#DCEEFF] text-[#1B6EB8] border-[#C2E0FC]'
          : status === 'Processing'
            ? 'bg-[#FFF1D6] text-[#B86E00] border-[#FBE2B0]'
            : status === 'Pending Payment'
              ? 'bg-slate-100 text-slate-700 border-slate-300'
            : status === 'Confirmed'
              ? 'bg-[#EAE4FF] text-[#4C3AA8] border-[#D4C9FC]'
              : status === 'Cancelled' || status === 'Returned'
                ? 'bg-[#FDE4E4] text-[#B91C1C] border-[#F8C6C6]'
                : 'bg-[#F4EBDC] text-[#5E121B] border-[#E6DAC4]'
    return (
      <span className={`inline-flex items-center justify-center rounded-md border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${cls}`}>
        {status}
      </span>
    )
  }
  switch (status) {
    case 'Delivered':
      return (
        <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs">
          <CheckCircle2 className="w-3 h-3 mr-1" />
          Delivered
        </Badge>
      )
    case 'Shipped':
      return (
        <Badge className="bg-sky-50 text-sky-700 border-sky-200 text-xs">
          <Truck className="w-3 h-3 mr-1" />
          Shipped
        </Badge>
      )
    case 'Processing':
      return (
        <Badge className="bg-amber-50 text-amber-800 border-amber-200 text-xs">
          <Clock className="w-3 h-3 mr-1" />
          Processing
        </Badge>
      )
    case 'Confirmed':
      return (
        <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 text-xs">
          <CheckCircle2 className="w-3 h-3 mr-1" />
          Confirmed
        </Badge>
      )
    case 'Cancelled':
      return (
        <Badge className="bg-red-50 text-red-700 border-red-200 text-xs">
          <XCircle className="w-3 h-3 mr-1" />
          Cancelled
        </Badge>
      )
    default:
      return <Badge variant="outline" className="text-xs">{status}</Badge>
  }
}

function ProductStatusBadge({ status }: { status: string }) {
  if (status === 'Active') {
    return <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs">Active</Badge>
  }
  if (status === 'Low Stock') {
    return <Badge className="bg-amber-50 text-amber-800 border-amber-200 text-xs">Low Stock</Badge>
  }
  if (status === 'Out of Stock') {
    return <Badge className="bg-red-50 text-red-700 border-red-200 text-xs">Out of Stock</Badge>
  }
  return <Badge variant="outline" className="text-xs">{status}</Badge>
}

// ====== REAL DATA SVG CHART ======

function RevenueBarChart({
  buckets,
  showMonthlyLabels = false,
}: {
  buckets: Array<{ label: string; value: number; orders: number }>
  showMonthlyLabels?: boolean
}) {
  if (buckets.length === 0) {
    return (
      <div className="h-[260px] flex flex-col items-center justify-center text-center border border-dashed border-[#EADCCF] rounded-xl bg-[#FAF6EE]/60 p-6">
        <BarChart3 className="w-8 h-8 text-[#7D142A]/50 mb-2" />
        <p className="text-sm font-semibold text-[#5E121B]">No order revenue recorded yet</p>
        <p className="text-xs text-[#7A5C38] mt-1">
          Sales bars appear once customers have paid for orders.
        </p>
      </div>
    )
  }

  if (showMonthlyLabels) {
    const maxVal = Math.max(...buckets.map((b) => b.value), 0)
    const niceMax = maxVal === 0 ? 1000 : Math.ceil((maxVal * 1.18) / (maxVal >= 10000 ? 25000 : maxVal >= 1000 ? 1000 : 200)) * (maxVal >= 10000 ? 25000 : maxVal >= 1000 ? 1000 : 200)
    return (
      <div className="h-[260px] w-full min-h-[260px]" role="img" aria-label="Revenue analytics bar chart">
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={buckets} margin={{ top: 26, right: 12, left: 0, bottom: 4 }} barCategoryGap="24%">
            <defs>
              <linearGradient id="sadhnaRevGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7C1125" stopOpacity={1} />
                <stop offset="55%" stopColor="#AA3E56" stopOpacity={0.92} />
                <stop offset="100%" stopColor="#E6C5CC" stopOpacity={0.85} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#EFE4D6" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 12, fill: '#3D2B24', fontWeight: 500 }}
              axisLine={{ stroke: '#E6D8C5' }}
              tickLine={false}
              dy={6}
            />
            <YAxis
              domain={[0, niceMax]}
              tickCount={5}
              tick={{ fontSize: 12, fill: '#6E5A4E' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => formatShortINR(v)}
              width={52}
            />
            <Tooltip
              cursor={{ fill: 'rgba(124, 17, 37, 0.05)' }}
              contentStyle={{
                borderRadius: '12px',
                border: '1px solid #EADCCF',
                backgroundColor: '#FFFDF9',
                boxShadow: '0 8px 24px -6px rgba(94, 18, 27, 0.14)',
                fontSize: '12px',
              }}
              formatter={(val: number, _name: string, props: { payload?: { orders?: number } }) => [
                `${formatCurrency(val)}${props?.payload?.orders ? ` (${props.payload.orders} order${props.payload.orders === 1 ? '' : 's'})` : ''}`,
                'Revenue',
              ]}
            />
            <Bar
              dataKey="value"
              name="Revenue"
              fill="url(#sadhnaRevGrad)"
              radius={[6, 6, 0, 0]}
              maxBarSize={58}
            >
              <LabelList
                dataKey="value"
                position="top"
                offset={8}
                formatter={(v: number) => (v > 0 ? formatShortINR(v) : '')}
                style={{ fill: '#2D1410', fontSize: 11, fontWeight: 700 }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    )
  }

  return (
    <div className="h-64 w-full min-h-[256px]" role="img" aria-label="Revenue and orders trend chart">
      <ResponsiveContainer width="100%" height={256}>
        <ComposedChart data={buckets} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="adminRevGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#5E121B" stopOpacity={0.95} />
              <stop offset="100%" stopColor="#8A2430" stopOpacity={0.75} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#E6DAC4" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: '#7A5C38' }}
            axisLine={{ stroke: '#E6DAC4' }}
            tickLine={false}
          />
          <YAxis
            yAxisId="rev"
            tick={{ fontSize: 11, fill: '#7A5C38' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v: number) => (v >= 1000 ? `₹${(v / 1000).toFixed(1)}k` : `₹${v}`)}
          />
          <YAxis
            yAxisId="ord"
            orientation="right"
            allowDecimals={false}
            tick={{ fontSize: 11, fill: '#7A5C38' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              borderRadius: '12px',
              border: '1px solid #E6DAC4',
              backgroundColor: '#FFFDF5',
              boxShadow: '0 8px 24px -6px rgba(94, 18, 27, 0.12)',
              fontSize: '12px',
            }}
            formatter={(val: number, name: string) =>
              name === 'Revenue' ? [formatCurrency(val), name] : [val, name]
            }
          />
          <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
          <Bar
            yAxisId="rev"
            dataKey="value"
            name="Revenue"
            fill="url(#adminRevGrad)"
            radius={[6, 6, 0, 0]}
            maxBarSize={26}
          />
          <Line
            yAxisId="ord"
            type="monotone"
            dataKey="orders"
            name="Orders"
            stroke="#16A34A"
            strokeWidth={2.5}
            dot={{ r: 3.5, fill: '#16A34A', stroke: '#FFFDF5', strokeWidth: 1.5 }}
            activeDot={{ r: 5, fill: '#16A34A' }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

// ====== MAIN ADMIN DASHBOARD ======

export default function AdminDashboard() {
  const { toast } = useToast()
  const router = useRouter()

  const [session, setSession] = useState<Session | null>(null)
  const [authChecked, setAuthChecked] = useState(false)

  // Responsive sidebar state (desktop starts open, mobile starts closed so no overlap on load)
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [suiteTheme, setSuiteTheme] = useState<'light' | 'dark'>('light')
  const isDark = suiteTheme === 'dark'

  useEffect(() => {
    document.body.classList.toggle('suite-dark', isDark)
    return () => {
      document.body.classList.remove('suite-dark')
    }
  }, [isDark])
  const [greetingText, setGreetingText] = useState<string>(() => {
    const hour = new Date().getHours()
    if (hour >= 5 && hour < 12) return 'Good Morning'
    if (hour >= 12 && hour < 17) return 'Good Afternoon'
    if (hour >= 17 && hour < 21) return 'Good Evening'
    return 'Good Night'
  })

  useEffect(() => {
    const timer = window.setInterval(() => {
      const hour = new Date().getHours()
      const next =
        hour >= 5 && hour < 12
          ? 'Good Morning'
          : hour >= 12 && hour < 17
            ? 'Good Afternoon'
            : hour >= 17 && hour < 21
              ? 'Good Evening'
              : 'Good Night'
      setGreetingText(next)
    }, 30_000)
    return () => window.clearInterval(timer)
  }, [])
  const [activeNav, setActiveNav] = useState<AdminSection>('dashboard')
  const [profileOpen, setProfileOpen] = useState(false)
  const [globalSearch, setGlobalSearch] = useState('')

  // Real data states (start empty so hard refresh never flashes stale seed counts)
  const [catalog, setCatalog] = useState<AdminProduct[]>([])
  const [categoryNames, setCategoryNames] = useState<string[]>([])
  const [adminOrders, setAdminOrders] = useState<StoredOrder[]>([])
  const [customers, setCustomers] = useState<AdminCustomer[]>([])
  const [activityItems, setActivityItems] = useState<AdminActivityItem[]>([])
  const [openProductMenuId, setOpenProductMenuId] = useState<number | null>(null)
  const [dataLoading, setDataLoading] = useState(true)
  const [initialDataLoaded, setInitialDataLoaded] = useState(false)
  const [dataError, setDataError] = useState<string | null>(null)

  // Filters & interactive state
  const [productCategoryFilter, setProductCategoryFilter] = useState('All')
  const [productStatusFilter, setProductStatusFilter] = useState('All')
  const [productPage, setProductPage] = useState(1)
  const [orderStatusFilter, setOrderStatusFilter] = useState('All')
  const [dashboardRange, setDashboardRange] = useState<DashboardRange>('30d')
  const [dashboardCustomFrom, setDashboardCustomFrom] = useState('')
  const [dashboardCustomTo, setDashboardCustomTo] = useState('')
  const [analyticsRange, setAnalyticsRange] = useState<AnalyticsRange>('30d')
  const [analyticsCustomFrom, setAnalyticsCustomFrom] = useState('')
  const [analyticsCustomTo, setAnalyticsCustomTo] = useState('')
  const [analyticsShowDatePicker, setAnalyticsShowDatePicker] = useState(false)
  const [analyticsOverview, setAnalyticsOverview] = useState<AdminAnalyticsOverview | null>(null)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)
  const [analyticsError, setAnalyticsError] = useState<string | null>(null)

  // Product dialogs
  const [productDialogOpen, setProductDialogOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null)
  const [viewingProduct, setViewingProduct] = useState<AdminProduct | null>(null)
  const [viewingImageIdx, setViewingImageIdx] = useState(0)
  const [deletingProduct, setDeletingProduct] = useState<AdminProduct | null>(null)
  const [savingProduct, setSavingProduct] = useState(false)
  const [productDraft, setProductDraft] = useState(EMPTY_PRODUCT_DRAFT)
  const [initialDraft, setInitialDraft] = useState(EMPTY_PRODUCT_DRAFT)

  // Order & Customer detail modals
  const [orderDetail, setOrderDetail] = useState<StoredOrder | null>(null)
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null)
  const [selectedCustomer, setSelectedCustomer] = useState<AdminCustomer | null>(null)

  // Settings states (persisted cleanly via /api/admin/settings & /api/auth/change-password)
  const [minOrderValue, setMinOrderValue] = useState<string>(String(MIN_ORDER_VALUE))
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(LOW_STOCK_THRESHOLD)
  // Apply this admin's own low-stock limit instead of the server default.
  const products = useMemo(
    () => catalog.map((p) => ({ ...p, status: effectiveStatus(p.stock, p.status, lowStockThreshold) })),
    [catalog, lowStockThreshold],
  )
  const [savingStoreConfig, setSavingStoreConfig] = useState(false)
  const [storeConfigMsg, setStoreConfigMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [pwdBusy, setPwdBusy] = useState(false)

  // ====== SERVER-SIDE ADMIN AUTH CHECK ======
  useEffect(() => {
    ensureAdminSeed()
    let active = true
    const refresh = async () => {
      const s = getSession()
      if (!s) {
        if (active) {
          setSession(null)
          setAuthChecked(true)
        }
        router.replace('/login?next=/admin')
        return
      }
      if (s.role !== 'admin') {
        if (active) {
          setSession(null)
          setAuthChecked(true)
        }
        router.replace('/dashboard?access=denied')
        return
      }
      try {
        const res = await fetch('/api/auth/me', { headers: await authHeaders() })
        const data = (await res.json()) as { ok?: boolean; session?: { role?: string } }
        if (res.status === 401) {
          await authLogout()
          if (active) {
            setSession(null)
            setAuthChecked(true)
          }
          router.replace('/login?next=/admin')
          return
        }
        if (!res.ok || !data.ok || data.session?.role !== 'admin') {
          if (active) {
            setSession(null)
            setAuthChecked(true)
          }
          router.replace('/dashboard?access=denied')
          return
        }
      } catch {
        // Offline tolerance; API routes still enforce requireAdmin
      }
      if (active) {
        setSession(s)
        setAuthChecked(true)
      }
    }
    void refresh()
    const unsub = subscribeAuth(() => {
      void refresh()
    })
    return () => {
      active = false
      unsub()
    }
  }, [router])

  // ====== DATA LOADERS ======
  const loadCustomersFromServer = useCallback(async (): Promise<AdminCustomer[]> => {
    const res = await fetch('/api/admin/customers', {
      headers: await authHeaders(),
      cache: 'no-store',
    })
    const data = (await res.json()) as { ok?: boolean; error?: string; customers?: AdminCustomer[] }
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Could not load registered customers.')
    }
    return Array.isArray(data.customers) ? data.customers : []
  }, [])

  const loadActivityFromServer = useCallback(async (): Promise<AdminActivityItem[]> => {
    const res = await fetch('/api/admin/activity?limit=6', {
      headers: await authHeaders(),
      cache: 'no-store',
    })
    const data = (await res.json()) as { ok?: boolean; items?: AdminActivityItem[] }
    if (!res.ok || !data.ok) return []
    return Array.isArray(data.items) ? data.items : []
  }, [])

  const loadCategoryNames = useCallback(async (): Promise<string[]> => {
    const res = await fetch('/api/admin/categories', { headers: await authHeaders(), cache: 'no-store' })
    const data = (await res.json()) as { ok?: boolean; categories?: Array<{ name: string }> }
    if (!res.ok || !data.ok || !data.categories) throw new Error('Could not load categories.')
    return data.categories.map((c) => c.name)
  }, [])

  const loadAllDashboardData = useCallback(async () => {
    setDataLoading(true)
    setDataError(null)
    try {
      const [catalogRes, ordersRes, customersRes, activityRes, categoriesRes] = await Promise.allSettled([
        fetchAdminCatalog(),
        fetchAllOrdersResult(),
        loadCustomersFromServer(),
        loadActivityFromServer(),
        loadCategoryNames(),
      ])
      const errors: string[] = []
      if (catalogRes.status === 'fulfilled') setCatalog(catalogRes.value)
      else errors.push('Could not load products.')
      if (ordersRes.status === 'fulfilled' && ordersRes.value.ok) setAdminOrders(ordersRes.value.orders)
      else errors.push('Could not load orders.')
      if (customersRes.status === 'fulfilled') setCustomers(customersRes.value)
      else errors.push('Could not load customers.')
      if (activityRes.status === 'fulfilled') setActivityItems(activityRes.value)
      if (categoriesRes.status === 'fulfilled') setCategoryNames(categoriesRes.value)
      // Never let a failed request pass for "no orders" or "₹0 revenue".
      if (errors.length > 0) setDataError(`${errors.join(' ')} The numbers below may be incomplete. Please refresh.`)
    } finally {
      setDataLoading(false)
      setInitialDataLoaded(true)
    }
  }, [loadCustomersFromServer, loadActivityFromServer, loadCategoryNames])

  useEffect(() => {
    if (!session || session.role !== 'admin') return
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) void loadAllDashboardData()
    })
    return () => {
      cancelled = true
    }
  }, [session, loadAllDashboardData])

  const loadAdminAnalytics = useCallback(async () => {
    if (!session || session.role !== 'admin') return
    if (analyticsRange === 'custom' && (!analyticsCustomFrom || !analyticsCustomTo)) return
    setAnalyticsLoading(true)
    try {
      const params = new URLSearchParams({ range: analyticsRange, granularity: 'daily' })
      if (analyticsRange === 'custom') {
        params.set('from', analyticsCustomFrom)
        params.set('to', analyticsCustomTo)
      }
      const res = await fetch(`/api/analytics/overview?${params.toString()}`, {
        headers: await authHeaders(),
        cache: 'no-store',
      })
      const json = (await res.json()) as AdminAnalyticsOverview & { error?: string }
      if (!res.ok || !json.ok) throw new Error(json.error || 'Could not load analytics.')
      setAnalyticsOverview(json)
      setAnalyticsError(null)
    } catch (e) {
      setAnalyticsOverview(null)
      setAnalyticsError(e instanceof Error ? e.message : 'Could not load analytics.')
    } finally {
      setAnalyticsLoading(false)
    }
  }, [analyticsCustomFrom, analyticsCustomTo, analyticsRange, session])

  useEffect(() => {
    if (activeNav !== 'analytics') return
    let active = true
    queueMicrotask(() => {
      if (active) void loadAdminAnalytics()
    })
    return () => {
      active = false
    }
  }, [activeNav, loadAdminAnalytics])

  // Load Store Settings from /api/admin/settings & local preference defaults
  useEffect(() => {
    if (!session || session.role !== 'admin') return
    let active = true
    try {
      const savedThreshold = localStorage.getItem('shri:admin:low_stock_threshold')
      if (savedThreshold) {
        const parsed = Number.parseInt(savedThreshold, 10)
        if (Number.isFinite(parsed) && parsed > 0) queueMicrotask(() => setLowStockThreshold(parsed))
      }
    } catch {
      /* ignore */
    }

    void (async () => {
      try {
        const res = await fetch('/api/admin/settings', { headers: await authHeaders() })
        const data = await res.json()
        if (!active || !res.ok || !data.ok) return
        if (typeof data.settings?.minOrderValue === 'number') {
          setMinOrderValue(String(data.settings.minOrderValue))
        }
      } catch {
        /* ignore */
      }
    })()
    return () => {
      active = false
    }
  }, [session])

  const handleLogout = useCallback(() => {
    void authLogout()
    router.replace('/login')
  }, [router])

  // ====== PRODUCT CRUD ======
  const openProductDialog = useCallback((product: AdminProduct | null, draft: ProductDraft) => {
    setEditingProduct(product)
    setProductDraft(draft)
    setInitialDraft(draft)
    setProductDialogOpen(true)
  }, [])

  // No photo is pre-selected: another product's image would mismatch the name.
  const openAddProduct = useCallback(
    () => openProductDialog(null, { ...EMPTY_PRODUCT_DRAFT, stock: '50' }),
    [openProductDialog],
  )

  const openEditProduct = useCallback((p: AdminProduct) => {
    const merged: string[] = []
    const seen = new Set<string>()
    const addUrl = (url: unknown) => {
      if (typeof url !== 'string') return
      const trimmed = url.trim()
      if (!trimmed || trimmed === BRAND_LOGO_URL || seen.has(trimmed)) return
      seen.add(trimmed)
      merged.push(trimmed)
    }
    if (Array.isArray(p.images)) {
      for (const img of p.images) addUrl(img)
    }
    addUrl(p.image)
    if (merged.length === 0) {
      for (const img of resolveProductImages(p)) addUrl(img)
    }
    const initialImages = merged.slice(0, 4)
    openProductDialog(p, {
      name: p.name,
      category: p.category || 'Agarbathis',
      subcategory: p.subcategory || '',
      price: String(p.price),
      mrp: p.mrp ? String(p.mrp) : '',
      stock: String(p.stock),
      numberOfSticks: p.numberOfSticks ? String(p.numberOfSticks) : '',
      // Out of stock with units left means the admin paused sales on purpose.
      status: p.stock > 0 && p.status === 'Out of Stock' ? 'Out of Stock' : 'Active',
      description: p.description || '',
      images: initialImages,
      visible: p.visible !== false,
      showOnHomepage: p.showOnHomepage === true,
      isBestSeller: isProductBestSeller(p),
    })
  }, [openProductDialog])

  const handleImageUpload = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return
      const list = Array.from(files)
      const invalid = list.find((f) => !f.type.startsWith('image/'))
      if (invalid) {
        toast({ title: 'Invalid file', description: 'Please select image files only.', variant: 'destructive' })
        return
      }
      for (const file of list) {
        const reader = new FileReader()
        const failed = () =>
          toast({ title: 'Photo could not be read', description: file.name, variant: 'destructive' })
        reader.onerror = failed
        reader.onload = () => {
          const img = new window.Image()
          img.onerror = failed
          img.onload = () => {
            const max = 480
            const scale = Math.min(1, max / Math.max(img.width, img.height))
            const w = Math.max(1, Math.round(img.width * scale))
            const h = Math.max(1, Math.round(img.height * scale))
            const canvas = document.createElement('canvas')
            canvas.width = w
            canvas.height = h
            const ctx = canvas.getContext('2d')
            if (!ctx) return
            ctx.fillStyle = '#FFFFFF'
            ctx.fillRect(0, 0, w, h)
            ctx.drawImage(img, 0, 0, w, h)
            const dataUrl = canvas.toDataURL('image/jpeg', 0.85)
            setProductDraft((d) => {
              if (d.images.length >= 4) return d
              return { ...d, images: [...d.images, dataUrl].slice(0, 4) }
            })
          }
          img.src = String(reader.result || '')
        }
        reader.readAsDataURL(file)
      }
    },
    [toast],
  )

  const handleSaveProduct = useCallback(async () => {
    const fields = draftToFields(productDraft)
    const check = validateProduct(fields)
    if (!check.ok) {
      toast({ title: 'Please check the product', description: check.error, variant: 'destructive' })
      return
    }

    setSavingProduct(true)
    let result: Awaited<ReturnType<typeof updateProduct>>
    if (editingProduct) {
      // Send only what this admin changed, so nothing else can be overwritten.
      const before = draftToFields(initialDraft)
      const changes = Object.fromEntries(
        Object.entries(fields).filter(
          ([key, value]) => JSON.stringify(value) !== JSON.stringify(before[key as keyof ProductChanges]),
        ),
      ) as ProductChanges
      // Restocking a sold-out product puts it back on sale.
      if (changes.stock !== undefined && editingProduct.stock === 0) changes.status = fields.status
      result =
        Object.keys(changes).length === 0
          ? { ok: true }
          : await updateProduct(editingProduct.id, changes, editingProduct.stock)
    } else {
      result = await createProduct(fields)
    }
    setSavingProduct(false)

    if (!result.ok) {
      if (typeof result.stock === 'number') {
        // Keep the form open and compare the next save with the new number.
        const stock = result.stock
        setEditingProduct((p) => (p ? { ...p, stock } : p))
      }
      toast({ title: 'Product was not saved', description: result.error, variant: 'destructive' })
      return
    }
    setProductDialogOpen(false)
    toast({
      title: editingProduct ? 'Product updated' : 'Product added',
      description: productDraft.visible
        ? `${fields.name} is live on the storefront.`
        : `${fields.name} is saved and hidden from the storefront.`,
    })
    await loadAllDashboardData()
  }, [editingProduct, initialDraft, loadAllDashboardData, productDraft, toast])

  const handleConfirmDeleteProduct = useCallback(async () => {
    if (!deletingProduct) return
    setSavingProduct(true)
    const result = await deleteProduct(deletingProduct.id)
    setSavingProduct(false)
    if (!result.ok) {
      toast({ title: 'Delete failed', description: result.error, variant: 'destructive' })
      return
    }
    setCatalog((prev) => prev.filter((p) => p.id !== deletingProduct.id))
    toast({ title: 'Product deleted', description: `${deletingProduct.name} removed from catalog.` })
    setDeletingProduct(null)
  }, [deletingProduct, toast])

  const handleAdjustStock = useCallback(
    async (product: AdminProduct, stock: number): Promise<boolean> => {
      const paused = product.stock > 0 && product.status === 'Out of Stock'
      const result = await updateProduct(
        product.id,
        paused ? { stock } : { stock, status: 'Active' },
        product.stock,
      )
      const actual = result.ok ? stock : result.stock
      if (actual !== undefined) {
        setCatalog((prev) =>
          prev.map((p) =>
            p.id === product.id ? { ...p, stock: actual, status: paused ? 'Out of Stock' : 'Active' } : p,
          ),
        )
      }
      if (!result.ok) toast({ title: 'Stock was not changed', description: result.error, variant: 'destructive' })
      return result.ok
    },
    [toast],
  )

  // ====== ORDER STATUS UPDATE ======
  const reloadOrders = useCallback(async () => {
    const latest = await fetchAllOrdersResult()
    if (!latest.ok) return
    setAdminOrders(latest.orders)
    setOrderDetail((prev) => (prev ? (latest.orders.find((o) => o.id === prev.id) ?? prev) : prev))
  }, [])

  const handleUpdateOrderStatus = useCallback(
    async (orderId: string, nextStatus: string, tracking?: TrackingInput): Promise<boolean> => {
      setUpdatingOrderId(orderId)
      const res = await updateOrderStatusOnServer(orderId, nextStatus, tracking)
      // Either way show what the server has now: a refusal usually means the
      // order moved on, and cancelling also sets refund details.
      const latest = await fetchAllOrdersResult()
      setUpdatingOrderId(null)
      if (latest.ok) {
        setAdminOrders(latest.orders)
        setOrderDetail((prev) => (prev ? (latest.orders.find((o) => o.id === prev.id) ?? prev) : prev))
      } else if (res.ok) {
        const patch = (o: StoredOrder) => (o.id === orderId ? { ...o, status: nextStatus } : o)
        setAdminOrders((prev) => prev.map(patch))
        setOrderDetail((prev) => (prev ? patch(prev) : prev))
      }
      toast(
        res.ok
          ? { title: 'Order updated', description: `Order ${orderId} is now ${nextStatus}.` }
          : { title: 'Order was not changed', description: res.error, variant: 'destructive' },
      )
      return res.ok
    },
    [toast],
  )

  // ====== SETTINGS HANDLERS ======
  const saveStoreConfig = useCallback(async () => {
    const parsedMin = minOrderValue.trim() === '' ? Number.NaN : Number(minOrderValue)
    if (!Number.isInteger(parsedMin) || parsedMin < 0) {
      setStoreConfigMsg({ ok: false, text: 'Enter the minimum order value in whole rupees (0 or more).' })
      toast({ title: 'Invalid minimum order amount', variant: 'destructive' })
      return
    }
    setSavingStoreConfig(true)
    setStoreConfigMsg(null)
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: await authHeaders(),
        body: JSON.stringify({ minOrderValue: parsedMin }),
      })
      const data = (await res.json()) as { ok?: boolean; error?: string }
      if (!res.ok || !data.ok) throw new Error(data.error || 'Could not update settings.')
      try {
        localStorage.setItem('shri:admin:low_stock_threshold', String(lowStockThreshold))
      } catch {
        /* ignore */
      }
      setStoreConfigMsg({ ok: true, text: 'Store settings saved.' })
      toast({ title: 'Store settings saved', description: 'Checkout minimum order value and preferences updated.' })
    } catch (e) {
      setStoreConfigMsg({ ok: false, text: (e as Error).message })
      toast({ title: 'Save failed', description: (e as Error).message, variant: 'destructive' })
    } finally {
      setSavingStoreConfig(false)
    }
  }, [lowStockThreshold, minOrderValue, toast])

  const updateAdminPassword = useCallback(async () => {
    const { currentPassword, newPassword, confirmPassword } = pwd
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast({ title: 'All password fields are required', variant: 'destructive' })
      return
    }
    if (newPassword !== confirmPassword) {
      toast({ title: 'Passwords do not match', variant: 'destructive' })
      return
    }
    if (newPassword.length < 8 || !/[a-zA-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      toast({
        title: 'Weak password',
        description: 'Use at least 8 characters with both letters and numbers.',
        variant: 'destructive',
      })
      return
    }
    setPwdBusy(true)
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      const data = (await res.json()) as { ok?: boolean; error?: string }
      if (!res.ok || !data.ok) {
        toast({ title: 'Update failed', description: data.error || 'Could not update password.', variant: 'destructive' })
        return
      }
      setPwd({ currentPassword: '', newPassword: '', confirmPassword: '' })
      toast({ title: 'Password updated', description: 'Please sign in again with your new password.' })
      void authLogout()
      router.replace('/login?next=/admin')
    } catch {
      toast({ title: 'Network error', variant: 'destructive' })
    } finally {
      setPwdBusy(false)
    }
  }, [pwd, router, toast])

  // ====== REAL DERIVED METRICS & FILTERS ======
  const searchLower = globalSearch.trim().toLowerCase()

  const categoryOptions = useMemo(() => {
    const set = new Set<string>([...MAIN_CATEGORIES, ...categoryNames])
    for (const p of products) {
      if (p.category) set.add(p.category)
    }
    return Array.from(set)
  }, [categoryNames, products])

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (productCategoryFilter !== 'All' && p.category !== productCategoryFilter) return false
      if (productStatusFilter !== 'All' && p.status !== productStatusFilter) return false
      if (!searchLower) return true
      return (
        p.name.toLowerCase().includes(searchLower) ||
        p.category.toLowerCase().includes(searchLower) ||
        (p.subcategory || '').toLowerCase().includes(searchLower)
      )
    })
  }, [products, productCategoryFilter, productStatusFilter, searchLower])

  const PRODUCTS_PER_PAGE = 15
  const totalProductPages = Math.max(1, Math.ceil(filteredProducts.length / PRODUCTS_PER_PAGE))
  const safeProductPage = Math.min(productPage, totalProductPages)
  const paginatedProducts = useMemo(() => {
    const start = (safeProductPage - 1) * PRODUCTS_PER_PAGE
    return filteredProducts.slice(start, start + PRODUCTS_PER_PAGE)
  }, [filteredProducts, safeProductPage])

  useEffect(() => {
    queueMicrotask(() => setProductPage(1))
  }, [productCategoryFilter, productStatusFilter, globalSearch])

  const filteredOrders = useMemo(() => {
    return adminOrders.filter((o) => {
      if (orderStatusFilter !== 'All' && o.status !== orderStatusFilter) return false
      if (!searchLower) return true
      return (
        o.id.toLowerCase().includes(searchLower) ||
        (o.customer?.name || '').toLowerCase().includes(searchLower) ||
        (o.customer?.email || '').toLowerCase().includes(searchLower) ||
        o.items.some((i) => i.name.toLowerCase().includes(searchLower))
      )
    })
  }, [adminOrders, orderStatusFilter, searchLower])

  const customerOrderMap = useMemo(() => {
    const map = new Map<string, { orders: StoredOrder[]; spent: number }>()
    for (const o of adminOrders) {
      const email = (o.customer?.email || o.userEmail || '').trim().toLowerCase()
      if (!email) continue
      const cur = map.get(email) ?? { orders: [], spent: 0 }
      cur.orders.push(o)
      if (countsAsRevenue(o.status)) cur.spent += Number(o.total) || 0
      map.set(email, cur)
    }
    return map
  }, [adminOrders])

  const filteredCustomers = useMemo(() => {
    if (!searchLower) return customers
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(searchLower) ||
        c.email.toLowerCase().includes(searchLower) ||
        (c.phone || '').toLowerCase().includes(searchLower),
    )
  }, [customers, searchLower])

  const overviewMetrics = useMemo(() => {
    const activeProducts = products.filter(
      (p) => p.status !== 'Out of Stock' && p.stock > 0,
    ).length
    const lowStockProducts = products.filter(
      (p) => p.status === 'Low Stock' || p.status === 'Out of Stock' || p.stock < lowStockThreshold,
    ).length
        const processingCount = adminOrders.filter((o) => o.status === 'Processing').length
    const confirmedCount = adminOrders.filter((o) => o.status === 'Confirmed').length
    const shippedCount = adminOrders.filter((o) => o.status === 'Shipped').length
    const deliveredCount = adminOrders.filter((o) => o.status === 'Delivered').length

    return {
      totalProducts: products.length,
      activeProducts,
      lowStockProducts,
      totalOrders: adminOrders.length,
      totalCustomers: customers.length,
      processingCount,
      confirmedCount,
      shippedCount,
      deliveredCount,
    }
  }, [adminOrders, customers.length, lowStockThreshold, products])

  const analyticsFilteredOrders = useMemo(() => {
    if (analyticsRange === 'custom') {
      const fromMs = analyticsCustomFrom ? dayStartMs(analyticsCustomFrom) : 0
      const toMs = analyticsCustomTo ? dayStartMs(analyticsCustomTo) + 86400000 - 1 : Number.MAX_SAFE_INTEGER
      return adminOrders.filter((o) => {
        const t = o.createdAt || 0
        return t >= fromMs && t <= toMs
      })
    }
    const days = analyticsRange === '7d' ? 7 : analyticsRange === '14d' ? 14 : analyticsRange === '30d' ? 30 : 90
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000
    return adminOrders.filter((o) => (o.createdAt || 0) >= cutoff)
  }, [adminOrders, analyticsCustomFrom, analyticsCustomTo, analyticsRange])

  const analyticsMetrics = useMemo(() => {
    const valid = analyticsFilteredOrders.filter((o) => countsAsRevenue(o.status))
    const revenue = valid.reduce((s, o) => s + (Number(o.total) || 0), 0)
    const aov = valid.length > 0 ? Math.round(revenue / valid.length) : 0

    // Real category performance from ordered items matched against catalog
    const productById = new Map(products.map((p) => [p.id, p]))
    const catTotals = new Map<string, { revenue: number; units: number }>()
    const prodPerformance = new Map<string, { name: string; units: number; revenue: number }>()

    for (const o of valid) {
      for (const it of o.items) {
        const matched = it.id ? productById.get(it.id) : undefined
        const cat = matched?.category || 'Others'
        const qty = Number(it.quantity) || 1
        const lineRev = (Number(it.price) || 0) * qty
        const prevCat = catTotals.get(cat) ?? { revenue: 0, units: 0 }
        catTotals.set(cat, { revenue: prevCat.revenue + lineRev, units: prevCat.units + qty })

        const prevProd = prodPerformance.get(it.name) ?? { name: it.name, units: 0, revenue: 0 }
        prodPerformance.set(it.name, {
          name: it.name,
          units: prevProd.units + qty,
          revenue: prevProd.revenue + lineRev,
        })
      }
    }

    return {
      revenue,
      orderCount: valid.length,
      aov,
      categories: Array.from(catTotals.entries())
        .map(([category, v]) => ({ category, ...v }))
        .sort((a, b) => b.revenue - a.revenue),
      topSellingFromOrders: Array.from(prodPerformance.values())
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 6),
    }
  }, [analyticsFilteredOrders, products])

  const liveNotifications = useMemo(() => {
    const items: Array<{ title: string; detail: string; target: AdminSection; tone: 'order' | 'stock' }> = []
    for (const o of adminOrders.filter((o) => o.status === 'Processing').slice(0, 4)) {
      items.push({
        title: `To confirm: order ${o.id}`,
        detail: `${o.customer?.name || 'Customer'} · ${formatCurrency(o.total)}`,
        target: 'orders',
        tone: 'order',
      })
    }
    for (const p of products
      .filter((p) => p.stock === 0 || p.stock < lowStockThreshold || p.status !== 'Active')
      .slice(0, 4)) {
      items.push({
        title: p.stock === 0 ? `Out of Stock: ${p.name}` : `Low Stock (${p.stock}): ${p.name}`,
        detail: `${p.category} · ${p.price}`,
        target: 'products',
        tone: 'stock',
      })
    }
    return items
  }, [adminOrders, lowStockThreshold, products])

  // ====== SECTION RENDERERS ======

  const renderDashboard = () => {
    const nowMs = Date.now()
    let windowMs = 30 * 86400000
    let startMs = nowMs - windowMs
    let endMs = nowMs

    if (dashboardRange === 'today') {
      const d = new Date()
      d.setHours(0, 0, 0, 0)
      startMs = d.getTime()
      windowMs = Math.max(1, nowMs - startMs)
    } else if (dashboardRange === '7d') {
      windowMs = 7 * 86400000
      startMs = nowMs - windowMs
    } else if (dashboardRange === '30d') {
      windowMs = 30 * 86400000
      startMs = nowMs - windowMs
    } else if (dashboardRange === '90d') {
      windowMs = 90 * 86400000
      startMs = nowMs - windowMs
    } else if (dashboardRange === 'custom') {
      const f = dashboardCustomFrom ? dayStartMs(dashboardCustomFrom) : 0
      const t = dashboardCustomTo ? dayStartMs(dashboardCustomTo) + 86399999 : nowMs
      if (f > 0) startMs = f
      if (t > 0) endMs = t
      windowMs = Math.max(86400000, endMs - startMs)
    }

    const prevEndMs = startMs - 1
    const prevStartMs = prevEndMs - windowMs

    const currPeriodOrders = adminOrders.filter((o) => {
      const ts = o.createdAt || 0
      return ts >= startMs && ts <= endMs
    })
    const prevPeriodOrders = adminOrders.filter((o) => {
      const ts = o.createdAt || 0
      return ts >= prevStartMs && ts <= prevEndMs
    })

    const currValidOrders = currPeriodOrders.filter((o) => countsAsRevenue(o.status))
    const prevValidOrders = prevPeriodOrders.filter((o) => countsAsRevenue(o.status))

    const currRevenue = currValidOrders.reduce((s, o) => s + (o.total || 0), 0)
    const prevRevenue = prevValidOrders.reduce((s, o) => s + (o.total || 0), 0)

    const revChangePct =
      prevRevenue > 0 ? Math.round(((currRevenue - prevRevenue) / prevRevenue) * 1000) / 10 : null
    const ordChangePct =
      prevValidOrders.length > 0
        ? Math.round(((currValidOrders.length - prevValidOrders.length) / prevValidOrders.length) * 1000) / 10
        : null

    // Build 6-month vertical revenue bars (ending in current month) from real orders
    const monthBuckets = (() => {
      const now = new Date()
      const map = new Map<string, { label: string; value: number; orders: number; sortKey: number }>()
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
        const key = `${d.getFullYear()}-${d.getMonth()}`
        map.set(key, {
          label: d.toLocaleDateString('en-US', { month: 'short' }),
          value: 0,
          orders: 0,
          sortKey: d.getTime(),
        })
      }
      for (const o of adminOrders) {
        if (!countsAsRevenue(o.status)) continue
        const ts = o.createdAt || Date.parse(o.date)
        if (!Number.isFinite(ts) || ts <= 0) continue
        const d = new Date(ts)
        const key = `${d.getFullYear()}-${d.getMonth()}`
        const slot = map.get(key)
        if (slot) {
          slot.value += Number(o.total) || 0
          slot.orders += 1
        }
      }
      return Array.from(map.values()).sort((a, b) => a.sortKey - b.sortKey)
    })()

    const primaryKpiCards = [
      {
        label: 'Total Revenue',
        value: formatCurrency(currRevenue),
        changePct: revChangePct,
        hint: revChangePct === null ? `${currValidOrders.length} paid orders` : 'vs previous period',
        icon: IndianRupee,
        target: 'analytics' as AdminSection,
      },
      {
        label: 'Paid Orders',
        value: String(currValidOrders.length),
        changePct: ordChangePct,
        hint:
          ordChangePct === null
            ? `${overviewMetrics.processingCount} to confirm · ${overviewMetrics.confirmedCount} to ship`
            : 'vs previous period',
        icon: ShoppingCart,
        target: 'orders' as AdminSection,
      },
      {
        label: 'Products',
        value: String(overviewMetrics.totalProducts),
        changePct: null,
        hint: `${overviewMetrics.activeProducts} in stock`,
        icon: Package,
        target: 'products' as AdminSection,
      },
      {
        label: 'Customers',
        value: String(overviewMetrics.totalCustomers),
        changePct: null,
        hint: 'Registered accounts',
        icon: Users,
        target: 'customers' as AdminSection,
      },
    ]

    const salesByProduct = new Map<string, { id: number; name: string; units: number; revenue: number; price: string; image: string }>()
    for (const o of adminOrders) {
      if (!countsAsRevenue(o.status)) continue
      for (const item of o.items || []) {
        const key = item.name || `Product #${item.id}`
        const matched = products.find((p) => p.id === item.id || p.name.toLowerCase() === key.toLowerCase())
        const cur = salesByProduct.get(key) ?? {
          id: matched?.id ?? item.id ?? 0,
          name: key,
          units: 0,
          revenue: 0,
          price: matched?.price || formatCurrency(item.price || 0),
          image: matched ? resolveProductImage(matched) : '',
        }
        cur.units += Number(item.quantity) || 1
        cur.revenue += (Number(item.price) || 0) * (Number(item.quantity) || 1)
        salesByProduct.set(key, cur)
      }
    }
    const top3Products = Array.from(salesByProduct.values())
      .sort((a, b) => b.units - a.units || b.revenue - a.revenue)
      .slice(0, 3)

    const recentActivities: Array<{ label: string; time: string; tone: string; target: AdminSection }> = []
    if (activityItems.length > 0) {
      for (const act of activityItems.slice(0, 3)) {
        const tone =
          act.type === 'order'
            ? 'bg-[#22A06B]'
            : act.type === 'product' || act.type === 'inventory'
              ? 'bg-[#2E86DE]'
              : act.type === 'review'
                ? 'bg-[#F59E0B]'
                : act.type === 'customer'
                  ? 'bg-[#7C1125]'
                  : 'bg-[#6E5A4E]'
        recentActivities.push({
          label: act.label,
          time: formatRelativeTime(act.createdAt),
          tone,
          target: act.target,
        })
      }
    } else {
      for (const o of adminOrders.slice(0, 2)) {
        recentActivities.push({
          label: `New order #${o.id}`,
          time: formatRelativeTime(o.createdAt ? new Date(o.createdAt).toISOString() : o.date),
          tone: o.status === 'Cancelled' || o.status === 'Returned' ? 'bg-red-500' : 'bg-[#22A06B]',
          target: 'orders',
        })
      }
      for (const c of customers.slice(0, 1)) {
        recentActivities.push({
          label: `Customer joined: ${c.name}`,
          time: formatRelativeTime(c.createdAt),
          tone: 'bg-[#2E86DE]',
          target: 'customers',
        })
      }
    }

    const downloadQuickReport = () => {
      downloadCsv(`shri-fragrance-report-${dashboardRange}.csv`, [
        ['Order ID', 'Date', 'Customer', 'Status', 'Payment', 'Total (INR)'],
        ...currPeriodOrders.map((o) => [
          o.id, o.date, o.customer?.name || 'Guest', o.status, paymentLabel(o), o.total,
        ]),
      ])
    }

    const adminDisplayName = session?.name?.trim() || 'Admin'

    return (
      <div className="space-y-5">
        {/* Welcome Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#5D0D1C] leading-tight">
              {greetingText}, {adminDisplayName} <span className="inline-block" aria-hidden="true">👋</span>
            </h2>
            <p className="text-sm text-[#4B3832] mt-0.5">
              Here&apos;s what&apos;s happening with your store today
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-xl border border-[#E6D8C5] bg-white px-3.5 py-2 shadow-[0_1px_2px_rgba(93,13,28,0.04)]">
              <Calendar className="w-4 h-4 text-[#5D0D1C]" />
              <select
                value={dashboardRange}
                onChange={(e) => setDashboardRange(e.target.value as DashboardRange)}
                aria-label="Dashboard date range"
                className="bg-transparent text-xs sm:text-[13px] font-medium text-[#2D1410] focus:outline-none cursor-pointer pr-1"
              >
                <option value="today">Today</option>
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
                <option value="90d">Last 90 Days</option>
                <option value="custom">Custom Date Range</option>
              </select>
            </div>
            {dashboardRange === 'custom' && (
              <div className="flex items-center gap-1.5">
                <Input
                  type="date"
                  aria-label="Dashboard from date"
                  value={dashboardCustomFrom}
                  onChange={(e) => setDashboardCustomFrom(e.target.value)}
                  className="h-9 text-xs border-[#E6D8C5] w-32 bg-white rounded-xl"
                />
                <span className="text-xs text-[#7A5C38]">to</span>
                <Input
                  type="date"
                  aria-label="Dashboard to date"
                  value={dashboardCustomTo}
                  onChange={(e) => setDashboardCustomTo(e.target.value)}
                  className="h-9 text-xs border-[#E6D8C5] w-32 bg-white rounded-xl"
                />
              </div>
            )}
          </div>
        </div>

        {/* 4 Primary Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {primaryKpiCards.map((card) => (
            <button
              key={card.label}
              type="button"
              onClick={() => setActiveNav(card.target)}
              className="group relative overflow-hidden text-left rounded-2xl border border-[#ECE0D1] bg-[#FFFDF9] px-5 py-4 shadow-[0_2px_10px_-4px_rgba(93,13,28,0.08)] hover:shadow-[0_6px_18px_-6px_rgba(93,13,28,0.14)] hover:border-[#D9C0A3] transition-all cursor-pointer flex items-center gap-4 min-h-[108px]"
            >
              <div className="w-[54px] h-[54px] rounded-full bg-[#680F20] text-white flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform">
                <card.icon className="w-6 h-6" />
              </div>
              <div className="min-w-0 flex-1 z-10">
                <p className="text-[13px] font-medium text-[#3D2B24] leading-snug">{card.label}</p>
                <p className="text-[26px] font-extrabold text-[#1F1215] tabular-nums tracking-tight leading-tight mt-0.5 truncate">
                  {card.value}
                </p>
                <p className="text-[11px] mt-1 truncate">
                  {card.changePct !== null ? (
                    <span className={card.changePct >= 0 ? 'text-[#1D7A3F] font-semibold' : 'text-red-600 font-semibold'}>
                      {card.changePct >= 0 ? `↑ ${card.changePct}%` : `↓ ${Math.abs(card.changePct)}%`}{' '}
                      <span className="text-[#6E5A4E] font-normal">{card.hint}</span>
                    </span>
                  ) : (
                    <span className="text-[#6E5A4E]">{card.hint}</span>
                  )}
                </p>
              </div>
              <card.icon className="w-12 h-12 text-[#680F20]/[0.09] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            </button>
          ))}
        </div>

        {/* Row 2: Revenue Analytics Bar Chart (7 cols) + Recent Orders Table (5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-7 rounded-2xl border-[#ECE0D1] bg-[#FFFDF9] shadow-[0_2px_10px_-4px_rgba(93,13,28,0.08)]">
            <CardHeader className="px-5 pt-4 pb-3 flex flex-row items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <BarChart3 className="w-5 h-5 text-[#680F20]" />
                <CardTitle className="text-[17px] font-bold text-[#1F1215]">Revenue Analytics</CardTitle>
              </div>
              <button
                type="button"
                onClick={() => setActiveNav('analytics')}
                className="text-xs font-semibold text-[#680F20] hover:text-[#9E6822] inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>View Detailed Report</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </CardHeader>
            <CardContent className="px-4 pb-4 pt-1">
              <RevenueBarChart buckets={monthBuckets} showMonthlyLabels />
            </CardContent>
          </Card>

          <Card className="lg:col-span-5 rounded-2xl border-[#ECE0D1] bg-[#FFFDF9] shadow-[0_2px_10px_-4px_rgba(93,13,28,0.08)] overflow-hidden">
            <CardHeader className="px-5 pt-4 pb-3 flex flex-row items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <ShoppingCart className="w-5 h-5 text-[#680F20]" />
                <CardTitle className="text-[17px] font-bold text-[#1F1215]">Recent Orders</CardTitle>
              </div>
              <button
                type="button"
                onClick={() => setActiveNav('orders')}
                className="text-xs font-semibold text-[#680F20] hover:text-[#9E6822] inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </CardHeader>
            <CardContent className="px-4 pb-4 pt-0">
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="border-b border-[#EFE4D6] text-left text-[12px] font-semibold text-[#3D2B24] bg-[#FBF6EE]">
                      <th className="px-2.5 py-2.5 rounded-l-lg">Order ID</th>
                      <th className="px-2.5 py-2.5">Customer</th>
                      <th className="px-2.5 py-2.5">Amount</th>
                      <th className="px-2.5 py-2.5">Status</th>
                      <th className="px-2.5 py-2.5 rounded-r-lg hidden sm:table-cell">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adminOrders.slice(0, 5).map((order) => (
                      <tr
                        key={order.id}
                        onClick={() => setOrderDetail(order)}
                        className="border-b border-[#F2E9DC] last:border-b-0 hover:bg-[#FAF4EA] transition-colors cursor-pointer"
                      >
                        <td className="px-2.5 py-3 font-medium text-[#1F1215] whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setOrderDetail(order)
                            }}
                            className="underline-offset-2 hover:underline cursor-pointer"
                          >
                            #{order.id.replace(/^ORD-/, '')}
                          </button>
                        </td>
                        <td className="px-2.5 py-3 text-[#2D1410] truncate max-w-[115px]">
                          {order.customer?.name || 'Customer'}
                        </td>
                        <td className="px-2.5 py-3 font-medium text-[#1F1215] tabular-nums whitespace-nowrap">
                          {formatCurrency(order.total)}
                        </td>
                        <td className="px-2.5 py-3">
                          <OrderStatusBadge status={order.status} compact />
                        </td>
                        <td className="px-2.5 py-3 text-[#3D2B24] hidden sm:table-cell whitespace-nowrap text-[12px]">
                          {formatOrderDisplayDate(order)}
                        </td>
                      </tr>
                    ))}
                    {adminOrders.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-10 text-center text-xs text-[#7A5C38]">
                          No orders placed yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Row 3: Product Management (5 cols) | Top Selling Products (4 cols) | Quick Actions + Recent Activity (3 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <Card className="lg:col-span-5 rounded-2xl border-[#ECE0D1] bg-[#FFFDF9] shadow-[0_2px_10px_-4px_rgba(93,13,28,0.08)] flex flex-col">
            <CardHeader className="px-5 pt-4 pb-3 flex flex-row items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Package className="w-5 h-5 text-[#680F20]" />
                <CardTitle className="text-[17px] font-bold text-[#1F1215]">Product Management</CardTitle>
              </div>
              <button
                type="button"
                onClick={() => setActiveNav('products')}
                className="text-xs font-semibold text-[#680F20] hover:text-[#9E6822] inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>View All Products</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </CardHeader>
            <CardContent className="px-5 pb-4 pt-1 flex-1 flex flex-col justify-between divide-y divide-[#F2E9DC]">
              {products.slice(0, 4).map((p) => {
                const isOut = p.stock <= 0 || p.status === 'Out of Stock'
                const isLow = !isOut && (p.stock < lowStockThreshold || p.status === 'Low Stock')
                const menuOpen = openProductMenuId === p.id
                return (
                  <div
                    key={p.id}
                    className="relative flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <div
                      onClick={() => {
                        setViewingImageIdx(0)
                        setViewingProduct(p)
                      }}
                      className="flex items-center gap-3 min-w-0 cursor-pointer group"
                    >
                      <div className="relative w-12 h-12 rounded-lg overflow-hidden border border-[#ECE0D1] bg-[#FAF6EE] shrink-0 p-0.5">
                        <ProductImage src={resolveProductImage(p)} alt={p.name} sizes="48px" fit="contain" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-[#1F1215] group-hover:text-[#680F20] truncate transition-colors">
                          {p.name}
                        </p>
                        <p className="text-[11px] text-[#6E5A4E] truncate">{p.category}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap ${
                          isOut
                            ? 'bg-[#FDE4E4] text-[#B91C1C] border-[#F8C6C6]'
                            : isLow
                              ? 'bg-[#FFF1D6] text-[#B86E00] border-[#FBE2B0]'
                              : 'bg-[#DDF5E5] text-[#1D7A3F] border-[#C3EBD0]'
                        }`}
                      >
                        {isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock'}
                      </span>
                      <span className="text-[13px] font-semibold text-[#1F1215] tabular-nums min-w-[44px] text-right">
                        {p.price}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditProduct(p)}
                        className="h-7 px-3 text-xs font-medium border-[#E2D4C3] bg-white text-[#1F1215] hover:bg-[#FAF4EA] rounded-md"
                      >
                        Edit
                      </Button>
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setOpenProductMenuId(menuOpen ? null : p.id)}
                          aria-label={`More actions for ${p.name}`}
                          className="p-1 rounded-md text-[#6E5A4E] hover:bg-[#FAF4EA] hover:text-[#680F20] cursor-pointer"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                        {menuOpen && (
                          <>
                            <div className="fixed inset-0 z-30" onClick={() => setOpenProductMenuId(null)} />
                            <div className="absolute right-0 top-7 w-36 rounded-xl border border-[#ECE0D1] bg-white shadow-lg py-1 z-40 text-xs">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenProductMenuId(null)
                                  setViewingImageIdx(0)
                                  setViewingProduct(p)
                                }}
                                className="w-full text-left px-3 py-1.5 hover:bg-[#FAF4EA] text-[#2D1410] flex items-center gap-2 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5 text-[#680F20]" /> View Details
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenProductMenuId(null)
                                  openEditProduct(p)
                                }}
                                className="w-full text-left px-3 py-1.5 hover:bg-[#FAF4EA] text-[#2D1410] flex items-center gap-2 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-[#9E6822]" /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenProductMenuId(null)
                                  setDeletingProduct(p)
                                }}
                                className="w-full text-left px-3 py-1.5 hover:bg-red-50 text-red-700 flex items-center gap-2 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Delete
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
              {products.length === 0 && (
                <p className="text-xs text-[#7A5C38] py-8 text-center">No products in catalog yet.</p>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-4 rounded-2xl border-[#ECE0D1] bg-[#FFFDF9] shadow-[0_2px_10px_-4px_rgba(93,13,28,0.08)] flex flex-col">
            <CardHeader className="px-5 pt-4 pb-3 flex flex-row items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Trophy className="w-5 h-5 text-[#D99B00]" />
                <CardTitle className="text-[17px] font-bold text-[#1F1215]">Top Selling Products</CardTitle>
              </div>
              <button
                type="button"
                onClick={() => setActiveNav('reports')}
                className="text-xs font-semibold text-[#680F20] hover:text-[#9E6822] inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>View Report</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </CardHeader>
            <CardContent className="px-4 pb-4 pt-1 flex-1 flex items-center">
              {top3Products.length === 0 ? (
                <p className="text-xs text-[#7A5C38] py-8 w-full text-center">No sales data available yet.</p>
              ) : (
                <div className="grid grid-cols-3 gap-3 w-full">
                  {top3Products.map((tp) => (
                    <button
                      type="button"
                      key={`${tp.id}-${tp.name}`}
                      onClick={() => {
                        const full = products.find((p) => p.id === tp.id)
                        if (full) {
                          setViewingImageIdx(0)
                          setViewingProduct(full)
                        }
                      }}
                      className="rounded-xl border border-[#EFE4D6] bg-white p-2.5 flex flex-col items-center text-center shadow-[0_1px_4px_rgba(93,13,28,0.04)] hover:border-[#D9C0A3] hover:shadow-md transition-all cursor-pointer"
                    >
                      <div className="relative w-full aspect-square rounded-lg overflow-hidden bg-[#FAF6EE] mb-2.5 p-1">
                        {tp.image ? (
                          <ProductImage src={tp.image} alt={tp.name} sizes="140px" fit="contain" />
                        ) : (
                          <Package className="w-7 h-7 text-[#9E6822] m-auto mt-6" />
                        )}
                      </div>
                      <p className="text-[12px] font-semibold text-[#1F1215] line-clamp-2 leading-tight min-h-[30px]">
                        {tp.name}
                      </p>
                      <p className="text-[13px] font-bold text-[#1F1215] mt-1.5 tabular-nums">{tp.price}</p>
                      <p className="text-[11px] text-[#6E5A4E] tabular-nums mt-0.5">{tp.units} sold</p>
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="lg:col-span-3 flex flex-col gap-4">
            <Card className="rounded-2xl border-[#ECE0D1] bg-[#FFFDF9] shadow-[0_2px_10px_-4px_rgba(93,13,28,0.08)]">
              <CardHeader className="px-4 pt-3.5 pb-2.5">
                <CardTitle className="text-[15px] font-bold text-[#1F1215] flex items-center gap-2">
                  <Zap className="w-4 h-4 text-[#D99B00] fill-[#D99B00]" />
                  <span>Quick Actions</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4 pt-0 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={openAddProduct}
                  className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl border border-[#ECE0D1] bg-[#FBF8F3] hover:bg-[#680F20] hover:text-white hover:border-[#680F20] text-[#1F1215] text-[11px] font-semibold transition-all cursor-pointer group"
                >
                  <Plus className="w-4 h-4 text-[#680F20] group-hover:text-white transition-colors" />
                  <span className="leading-tight text-center">Add Product</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNav('coupons')}
                  className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl border border-[#ECE0D1] bg-[#FBF8F3] hover:bg-[#680F20] hover:text-white hover:border-[#680F20] text-[#1F1215] text-[11px] font-semibold transition-all cursor-pointer group"
                >
                  <Ticket className="w-4 h-4 text-[#680F20] group-hover:text-white transition-colors" />
                  <span className="leading-tight text-center">Create Coupon</span>
                </button>
                <button
                  type="button"
                  onClick={downloadQuickReport}
                  className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl border border-[#ECE0D1] bg-[#FBF8F3] hover:bg-[#680F20] hover:text-white hover:border-[#680F20] text-[#1F1215] text-[11px] font-semibold transition-all cursor-pointer group"
                >
                  <Download className="w-4 h-4 text-[#680F20] group-hover:text-white transition-colors" />
                  <span className="leading-tight text-center">Download Report</span>
                </button>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-[#ECE0D1] bg-[#FFFDF9] shadow-[0_2px_10px_-4px_rgba(93,13,28,0.08)] flex-1">
              <CardHeader className="px-4 pt-3.5 pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-[15px] font-bold text-[#1F1215] flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#680F20]" />
                  <span>Recent Activity</span>
                </CardTitle>
                <button
                  type="button"
                  onClick={() => setActiveNav('orders')}
                  className="text-[11px] font-semibold text-[#680F20] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </CardHeader>
              <CardContent className="px-4 pb-3.5 pt-1 space-y-2.5">
                {recentActivities.length === 0 ? (
                  <p className="text-xs text-[#7A5C38] text-center py-3">No recent activity yet.</p>
                ) : (
                  recentActivities.map((act, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setActiveNav(act.target)}
                      className="w-full text-left flex items-center justify-between gap-2 text-[12px] hover:bg-[#FAF4EA] py-1 px-1.5 -mx-1.5 rounded-lg transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${act.tone}`} />
                        <span className="text-[#2D1410] truncate">{act.label}</span>
                      </span>
                      <span className="text-[10.5px] text-[#6E5A4E] shrink-0 whitespace-nowrap">{act.time}</span>
                    </button>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Bottom Promotional Banner */}
        <div className="relative rounded-2xl overflow-hidden bg-gradient-to-r from-[#38060F] via-[#5E0E1D] to-[#470915] text-[#FAF6EE] border border-[#D4A853]/30 shadow-[0_6px_20px_-6px_rgba(56,6,15,0.4)] min-h-[86px] flex flex-col md:flex-row items-center justify-between gap-5 px-6 sm:px-8 py-4">
          {/* Decorative incense visual on left fading into maroon */}
          <div className="absolute left-0 top-0 bottom-0 w-72 pointer-events-none hidden md:block">
            <img
              src="/images/product1.png"
              alt=""
              className="w-full h-full object-cover opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#480915]/75 to-[#5E0E1D]" />
          </div>

          <div className="relative z-10 md:pl-28 flex-1 text-center md:text-left">
            <h3 className="font-serif text-xl sm:text-2xl font-medium tracking-wide text-[#F3D8A8] leading-snug">
              Bringing Positivity
              <br className="hidden sm:block" /> to Every Home
            </h3>
          </div>

          <div className="relative z-10 hidden md:block h-12 w-px bg-[#D4A853]/45" />

          <div className="relative z-10 flex items-center gap-3 shrink-0">
            <div className="w-10 h-10 rounded-full bg-[#FAF6EE] p-1 border border-[#E5B85B]/80 flex items-center justify-center shrink-0">
              <Image
                src={BRAND_LOGO_URL}
                alt="SRI FRAGRANCE"
                width={36}
                height={36}
                className="w-full h-full object-contain rounded-full"
              />
            </div>
            <div className="text-center md:text-left">
              <p className="font-serif text-lg font-semibold tracking-[0.12em] text-[#EBC06F] leading-none">
                SRI FRAGRANCE
              </p>
              <p className="text-[11px] text-[#F3EAD8]/85 mt-1 tracking-wide">
                Sacred Temple Aroma
              </p>
            </div>
          </div>

          <Link
            href="/"
            className="relative z-10 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E9B454] hover:bg-[#DFA33B] text-[#3B0811] text-xs sm:text-[13px] font-bold shrink-0 shadow-sm transition-colors"
          >
            <span>Visit Store</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    )
  }

  const renderProducts = () => (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#5E121B]">Products</h2>
          <p className="text-xs sm:text-sm text-[#7A5C38] mt-0.5">
            {products.length} products synchronized with the storefront
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadCsv('shri-products.csv', [
                ['ID', 'Name', 'Category', 'Subcategory', 'Price', 'MRP', 'Stock', 'Status', 'Sales'],
                ...products.map((p) => [
                  p.id,
                  p.name,
                  p.category,
                  p.subcategory || '',
                  p.price,
                  p.mrp || '',
                  p.stock,
                  p.status,
                  p.sales,
                ]),
              ])
            }
            className="text-xs gap-1.5 border-[#E6DAC4] bg-white text-[#5E121B] hover:bg-[#FAF6EE] h-9"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </Button>
          <Button
            size="sm"
            onClick={openAddProduct}
            className="text-xs gap-1.5 bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] h-9"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Product</span>
          </Button>
        </div>
      </div>

      {/* Category & Status Filters */}
      <Card className="border-[#E6DAC4] bg-white shadow-xs">
        <CardContent className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {['All', ...categoryOptions].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setProductCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  productCategoryFilter === cat
                    ? 'bg-[#5E121B] text-[#FAF6EE]'
                    : 'bg-[#FAF6EE] text-[#5A3A1E] border border-[#E6DAC4] hover:border-[#B88A3B]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="prod-status-filter" className="text-xs font-medium text-[#7A5C38] shrink-0">
              Status:
            </label>
            <select
              id="prod-status-filter"
              value={productStatusFilter}
              onChange={(e) => setProductStatusFilter(e.target.value)}
              className="h-9 px-3 rounded-lg border border-[#E6DAC4] bg-[#FAF6EE] text-xs font-medium text-[#3D0D14]"
            >
              {['All', 'Active', 'Low Stock', 'Out of Stock'].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Catalog Table */}
      <Card className="border-[#E6DAC4] bg-white shadow-xs">
        <CardContent className="px-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6DAC4] text-left text-[11px] font-semibold text-[#5E121B] uppercase tracking-wider bg-[#F4EBDC]/80">
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Price / MRP</th>
                  <th className="px-5 py-3">Stock</th>
                  <th className="px-5 py-3 hidden md:table-cell">Sales</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedProducts.map((product) => (
                  <tr
                    key={product.id}
                    onClick={() => {
                      setViewingImageIdx(0)
                      setViewingProduct(product)
                    }}
                    className="group cursor-pointer border-b border-[#E6DAC4]/60 even:bg-[#FAF6EE]/65 hover:bg-[#EFE4D2]/55 transition-colors"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <div className="relative w-10 h-10 rounded-lg bg-[#FAF6EE] border border-[#E6DAC4] shrink-0 overflow-hidden p-0.5">
                          <ProductImage src={resolveProductImage(product)} alt={product.name} sizes="40px" fit="contain" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#3D0D14] group-hover:text-[#5E121B] truncate max-w-[240px] transition-colors">
                            {product.name}
                          </p>
                          {product.subcategory && (
                            <p className="text-[11px] text-[#7A5C38] truncate">{product.subcategory}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-xs font-medium text-[#5A3A1E]">{product.category}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-baseline gap-2">
                        <span className="font-semibold text-[#5E121B] tabular-nums">{product.price}</span>
                        {parsePriceNum(product.mrp || '') > parsePriceNum(product.price) && (
                          <span className="text-[11px] text-[#7A5C38] line-through tabular-nums">{product.mrp}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3 tabular-nums">
                      <span
                        className={`font-semibold ${
                          product.stock === 0
                            ? 'text-red-600'
                            : product.stock < lowStockThreshold
                              ? 'text-amber-700'
                              : 'text-[#3D0D14]'
                        }`}
                      >
                        {product.stock}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-[#7A5C38] hidden md:table-cell tabular-nums">
                      {product.sales}
                    </td>
                    <td className="px-5 py-3">
                      <ProductStatusBadge status={product.status} />
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation()
                            setViewingImageIdx(0)
                            setViewingProduct(product)
                          }}
                          title={`View ${product.name}`}
                          className="h-8 px-2.5 gap-1 text-xs text-[#5E121B] hover:bg-[#FAF6EE]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation()
                            openEditProduct(product)
                          }}
                          title={`Edit ${product.name}`}
                          className="h-8 px-2.5 gap-1 text-xs text-[#9E6822] hover:bg-[#FAF6EE]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation()
                            setDeletingProduct(product)
                          }}
                          title={`Delete ${product.name}`}
                          className="h-8 px-2.5 gap-1 text-xs text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredProducts.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-xs text-[#7A5C38]">
                      No products match the current search or filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {filteredProducts.length > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3.5 border-t border-[#E6DAC4] bg-[#FAF6EE]/60">
              <p className="text-xs text-[#7A5C38] tabular-nums">
                Showing{' '}
                <span className="font-semibold text-[#5E121B]">
                  {(safeProductPage - 1) * PRODUCTS_PER_PAGE + 1}–
                  {Math.min(safeProductPage * PRODUCTS_PER_PAGE, filteredProducts.length)}
                </span>{' '}
                of <span className="font-semibold text-[#5E121B]">{filteredProducts.length}</span> products
                {' · '}Page {safeProductPage} of {totalProductPages}
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safeProductPage <= 1}
                  onClick={() => {
                    setProductPage((p) => Math.max(1, p - 1))
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                  className="h-8 px-2.5 text-xs border-[#E6DAC4] bg-white text-[#5E121B] hover:bg-[#FAF6EE] disabled:opacity-45"
                >
                  <ChevronLeft className="w-3.5 h-3.5 mr-0.5" />
                  Prev
                </Button>
                {Array.from({ length: totalProductPages }, (_, i) => i + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => {
                      setProductPage(pageNum)
                      window.scrollTo({ top: 0, behavior: 'smooth' })
                    }}
                    aria-label={`Page ${pageNum}`}
                    aria-current={pageNum === safeProductPage ? 'page' : undefined}
                    className={`h-8 min-w-8 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      pageNum === safeProductPage
                        ? 'bg-[#5E121B] text-[#FAF6EE] shadow-xs'
                        : 'bg-white text-[#5E121B] border border-[#E6DAC4] hover:border-[#B88A3B] hover:bg-[#FAF6EE]'
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safeProductPage >= totalProductPages}
                  onClick={() => {
                    setProductPage((p) => Math.min(totalProductPages, p + 1))
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                  className="h-8 px-2.5 text-xs border-[#E6DAC4] bg-white text-[#5E121B] hover:bg-[#FAF6EE] disabled:opacity-45"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )

  const renderOrders = () => (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#5E121B]">Orders</h2>
          <p className="text-xs sm:text-sm text-[#7A5C38] mt-0.5">
            {adminOrders.length} orders
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadCsv('shri-orders.csv', [
                ['Order ID', 'Customer', 'Email', 'Phone', 'Payment', 'Total', 'Status', 'Date', 'Shipping Address'],
                ...adminOrders.map((o) => [
                  o.id,
                  o.customer?.name || '',
                  o.customer?.email || '',
                  o.customer?.phone || '',
                  paymentLabel(o),
                  o.total,
                  o.status,
                  o.date,
                  o.shipment
                    ? `${o.shipment.address}, ${o.shipment.city}, ${o.shipment.state} - ${o.shipment.pincode}`
                    : '',
                ]),
              ])
            }
            className="text-xs gap-1.5 border-[#E6DAC4] bg-white text-[#5E121B] hover:bg-[#FAF6EE] h-9"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </Button>
          <Button
            size="sm"
            onClick={() => void loadAllDashboardData()}
            className="text-xs gap-1.5 bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] h-9"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {['All', ...ORDER_STATUSES].map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setOrderStatusFilter(status)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              orderStatusFilter === status
                ? 'bg-[#5E121B] text-[#FAF6EE]'
                : 'bg-white text-[#5A3A1E] border border-[#E6DAC4] hover:border-[#B88A3B]'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      <Card className="border-[#E6DAC4] bg-white shadow-xs">
        <CardContent className="px-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6DAC4] text-left text-[11px] font-semibold text-[#5E121B] uppercase tracking-wider bg-[#F4EBDC]/80">
                  <th className="px-5 py-3">Order ID</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3 hidden md:table-cell">Items</th>
                  <th className="px-5 py-3">Payment</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="border-b border-[#E6DAC4]/60 even:bg-[#FAF6EE]/65 hover:bg-[#EFE4D2]/55 transition-colors"
                  >
                    <td className="px-5 py-3">
                      <p className="font-semibold text-[#5E121B]">{order.id}</p>
                      <p className="text-[11px] text-[#7A5C38]">{order.date}</p>
                    </td>
                    <td className="px-5 py-3">
                      <p className="font-medium text-[#3D0D14]">{order.customer?.name || '—'}</p>
                      <p className="text-[11px] text-[#7A5C38]">{order.customer?.email || ''}</p>
                    </td>
                    <td className="px-5 py-3 text-xs text-[#5A3A1E] hidden md:table-cell max-w-[220px] truncate">
                      {order.items.map((i) => `${i.name} ×${i.quantity}`).join(', ')}
                    </td>
                    <td className="px-5 py-3 text-xs font-medium text-[#7A5C38]">
                      {paymentLabel(order)}
                    </td>
                    <td className="px-5 py-3 font-semibold text-[#3D0D14] tabular-nums">
                      {formatCurrency(order.total)}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <OrderStatusBadge status={order.status} compact />
                        <RefundDueBadge order={order} />
                        <SettleControl order={order} onChanged={reloadOrders} />
                        <OrderStatusControl
                          order={order}
                          busy={updatingOrderId === order.id}
                          onUpdate={(status, tracking) => handleUpdateOrderStatus(order.id, status, tracking)}
                        />
                      </div>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setOrderDetail(order)}
                        className="h-8 px-2.5 gap-1 text-xs text-[#5E121B] hover:bg-[#FAF6EE]"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </Button>
                    </td>
                  </tr>
                ))}
                {filteredOrders.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-xs text-[#7A5C38]">
                      No orders found matching your filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )

  const renderCustomers = () => (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#5E121B]">Customers</h2>
          <p className="text-xs sm:text-sm text-[#7A5C38] mt-0.5">
            {customers.length} registered customer accounts
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadCsv('shri-customers.csv', [
                ['Name', 'Email', 'Phone', 'Registered', 'Total Orders', 'Total Spent'],
                ...customers.map((c) => {
                  const st = customerOrderMap.get(c.email.toLowerCase())
                  return [
                    c.name,
                    c.email,
                    c.phone || '',
                    new Date(c.createdAt).toLocaleDateString('en-IN'),
                    st?.orders.length ?? 0,
                    st?.spent ?? 0,
                  ]
                }),
              ])
            }
            className="text-xs gap-1.5 border-[#E6DAC4] bg-white text-[#5E121B] hover:bg-[#FAF6EE] h-9"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </Button>
          <Button
            size="sm"
            onClick={() => void loadAllDashboardData()}
            className="text-xs gap-1.5 bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] h-9"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      <Card className="border-[#E6DAC4] bg-white shadow-xs">
        <CardContent className="px-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6DAC4] text-left text-[11px] font-semibold text-[#5E121B] uppercase tracking-wider bg-[#F4EBDC]/80">
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Mobile</th>
                  <th className="px-5 py-3 hidden md:table-cell">Registered</th>
                  <th className="px-5 py-3">Orders</th>
                  <th className="px-5 py-3">Spent</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map((c) => {
                  const stats = customerOrderMap.get(c.email.toLowerCase())
                  const orderCount = stats?.orders.length ?? 0
                  const spent = stats?.spent ?? 0
                  return (
                    <tr
                      key={c.id}
                      className="border-b border-[#E6DAC4]/60 even:bg-[#FAF6EE]/65 hover:bg-[#EFE4D2]/55 transition-colors"
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-[#5E121B] text-[#FAF6EE] flex items-center justify-center text-xs font-bold shrink-0">
                            {deriveInitials(c.name)}
                          </div>
                          <span className="font-semibold text-[#3D0D14]">{c.name}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-xs text-[#5A3A1E]">{c.email}</td>
                      <td className="px-5 py-3 text-xs text-[#7A5C38]">{c.phone || '—'}</td>
                      <td className="px-5 py-3 text-xs text-[#7A5C38] hidden md:table-cell">
                        {new Date(c.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="px-5 py-3 font-semibold text-[#3D0D14] tabular-nums">{orderCount}</td>
                      <td className="px-5 py-3 font-semibold text-[#5E121B] tabular-nums">
                        {formatCurrency(spent)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedCustomer(c)}
                            className="h-8 px-2.5 gap-1 text-xs text-[#5E121B] hover:bg-[#FAF6EE]"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Details</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              window.location.href = `mailto:${c.email}`
                            }}
                            className="h-8 px-2.5 gap-1 text-xs text-[#9E6822] hover:bg-[#FAF6EE]"
                          >
                            <Mail className="w-3.5 h-3.5" />
                            <span>Email</span>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
                {filteredCustomers.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-xs text-[#7A5C38]">
                      {customers.length === 0
                        ? 'No customers registered yet.'
                        : 'No customers match your search query.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )

  const renderAnalytics = () => {
    const periodLabel =
      analyticsRange === '7d'
        ? 'Last 7 days'
        : analyticsRange === '14d'
          ? 'Last 14 days'
          : analyticsRange === '30d'
            ? 'Last 30 days'
            : analyticsRange === '90d'
              ? 'Last 90 days'
              : analyticsRange === 'custom' && analyticsCustomFrom && analyticsCustomTo
                ? `${analyticsCustomFrom} to ${analyticsCustomTo}`
                : 'Selected range'

    const revVal = analyticsOverview?.kpis.revenue.value ?? analyticsMetrics.revenue
    const ordVal = analyticsOverview?.kpis.orders.value ?? analyticsMetrics.orderCount
    const aovVal = analyticsOverview?.kpis.aov.value ?? analyticsMetrics.aov
    const viewsVal = analyticsOverview?.kpis.pageViews.value
    const visitorsVal = analyticsOverview?.kpis.uniqueVisitors.value
    const topPagePath = analyticsOverview?.topPages[0]?.path || '—'
    const series = analyticsOverview?.series ?? []
    const topPages = analyticsOverview?.topPages ?? []

    return (
      <div className="space-y-5">
        {/* Header & Range Controls (matching reference layout) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl sm:text-2xl font-bold text-[#5E121B]">Analytics</h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={analyticsLoading}
              onClick={() => void loadAdminAnalytics()}
              className="h-8 px-3 text-xs border-[#E6DAC4] bg-white text-[#5E121B] hover:bg-[#FAF6EE] gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${analyticsLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </Button>
            {(
              [
                { key: '7d', label: '7d' },
                { key: '14d', label: '14d' },
                { key: '30d', label: '30d' },
                { key: '90d', label: '90d' },
              ] as const
            ).map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => {
                  setAnalyticsRange(r.key)
                  setAnalyticsShowDatePicker(false)
                }}
                className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  analyticsRange === r.key
                    ? 'bg-[#D4A853] text-[#3D0D14] shadow-2xs'
                    : 'bg-white text-[#5A3A1E] border border-[#E6DAC4] hover:border-[#B88A3B]'
                }`}
              >
                {r.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setAnalyticsRange('custom')
                setAnalyticsShowDatePicker((v) => !v)
              }}
              className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                analyticsRange === 'custom'
                  ? 'bg-[#5E121B] text-[#FAF6EE]'
                  : 'bg-white text-[#5A3A1E] border border-[#E6DAC4] hover:border-[#B88A3B]'
              }`}
            >
              <span>Pick date(s)</span>
            </button>
          </div>
        </div>

        {analyticsShowDatePicker && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E6DAC4] bg-white p-3">
            <span className="text-xs font-medium text-[#7A5C38]">Date range:</span>
            <input
              type="date"
              value={analyticsCustomFrom}
              onChange={(e) => setAnalyticsCustomFrom(e.target.value)}
              aria-label="Analytics from date"
              className="h-8 px-2.5 rounded-lg border border-[#E6DAC4] text-xs text-[#3D0D14] bg-[#FAF6EE]"
            />
            <span className="text-xs text-[#7A5C38]">to</span>
            <input
              type="date"
              value={analyticsCustomTo}
              onChange={(e) => setAnalyticsCustomTo(e.target.value)}
              aria-label="Analytics to date"
              className="h-8 px-2.5 rounded-lg border border-[#E6DAC4] text-xs text-[#3D0D14] bg-[#FAF6EE]"
            />
          </div>
        )}

        {analyticsError ? (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
            {analyticsError}
          </p>
        ) : analyticsOverview && analyticsOverview.kpis.pageViews.value === 0 ? (
          <p className="rounded-xl border border-[#E6DAC4] bg-[#FAF6EE] px-4 py-2.5 text-xs text-[#7A5C38]">
            No storefront visits were recorded in this period. Revenue and orders come from paid orders.
          </p>
        ) : null}

        {/* Row 1: Revenue, Orders, Avg Order Value */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: 'Revenue', value: formatCurrency(revVal), sub: periodLabel, icon: IndianRupee },
            { label: 'Orders', value: String(ordVal), sub: periodLabel, icon: ShoppingCart },
            { label: 'Avg Order Value', value: formatCurrency(aovVal), sub: periodLabel, icon: TrendingUp },
          ].map((item) => (
            <Card key={item.label} className="border-[#E6DAC4] bg-white shadow-xs">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#5A3A1E]">{item.label}</span>
                  <item.icon className="w-4 h-4 text-[#7A5C38]" />
                </div>
                <p className="mt-3 text-2xl font-bold text-[#3D0D14] tabular-nums">{item.value}</p>
                <p className="mt-1 text-[11px] text-[#7A5C38]">{item.sub}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Graph 1: Revenue & Orders */}
        <Card className="border-[#E6DAC4] bg-white shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-[#5E121B] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#B88A3B]" />
              <span>Revenue &amp; Orders</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full min-h-[256px]">
              <ResponsiveContainer width="100%" height={256}>
                <ComposedChart data={series} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6DAC4" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#7A5C38' }} />
                  <YAxis
                    yAxisId="ord"
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#7A5C38' }}
                  />
                  <YAxis
                    yAxisId="rev"
                    orientation="right"
                    tick={{ fontSize: 11, fill: '#7A5C38' }}
                    tickFormatter={(v: number) => `₹${v}`}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E6DAC4',
                      backgroundColor: '#FFFDF5',
                      fontSize: '12px',
                    }}
                    formatter={(val: number, name: string) =>
                      name === 'revenue' ? [formatCurrency(val), 'Revenue'] : [val, 'Orders']
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    yAxisId="ord"
                    dataKey="orders"
                    name="orders"
                    fill="#5E121B"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={24}
                  />
                  <Line
                    yAxisId="rev"
                    type="monotone"
                    dataKey="revenue"
                    name="revenue"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: '#10b981' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Row 2: Total Page Views, Unique Visitors, Most Visited Page */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: 'Total Page Views', value: viewsVal?.toLocaleString('en-IN') ?? '—', sub: periodLabel, icon: Eye },
            { label: 'Unique Visitors', value: visitorsVal?.toLocaleString('en-IN') ?? '—', sub: periodLabel, icon: Users },
            { label: 'Most Visited Page', value: topPagePath, sub: periodLabel, icon: Globe },
          ].map((item) => (
            <Card key={item.label} className="border-[#E6DAC4] bg-white shadow-xs">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#5A3A1E]">{item.label}</span>
                  <item.icon className="w-4 h-4 text-[#7A5C38]" />
                </div>
                <p className="mt-3 text-xl sm:text-2xl font-bold text-[#3D0D14] tabular-nums truncate">
                  {item.value}
                </p>
                <p className="mt-1 text-[11px] text-[#7A5C38]">{item.sub}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Graph 2: Daily Page Views */}
        <Card className="border-[#E6DAC4] bg-white shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-[#5E121B]">Daily Page Views</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full min-h-[256px]">
              <ResponsiveContainer width="100%" height={256}>
                <LineChart data={series} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6DAC4" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#7A5C38' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#7A5C38' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E6DAC4',
                      backgroundColor: '#FFFDF5',
                      fontSize: '12px',
                    }}
                    formatter={(val: number) => [val, 'views']}
                  />
                  <Line
                    type="monotone"
                    dataKey="pageViews"
                    name="views"
                    stroke="#16A34A"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 5, fill: '#16A34A' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Graph 3: Top Pages */}
        <Card className="border-[#E6DAC4] bg-white shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-[#5E121B]">Top Pages</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full min-h-[280px]">
              <ResponsiveContainer width="100%" height={280}>
                <ComposedChart
                  data={topPages}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 16, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6DAC4" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#7A5C38' }} />
                  <YAxis
                    type="category"
                    dataKey="path"
                    width={130}
                    tick={{ fontSize: 11, fill: '#3D0D14' }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E6DAC4',
                      backgroundColor: '#FFFDF5',
                      fontSize: '12px',
                    }}
                    formatter={(val: number) => [val, 'views']}
                  />
                  <Bar
                    dataKey="views"
                    name="views"
                    fill="#16A34A"
                    radius={[0, 6, 6, 0]}
                    barSize={18}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Product Sales & Category Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="border-[#E6DAC4] bg-white shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold text-[#5E121B]">
                Product Sales in Period
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {analyticsMetrics.topSellingFromOrders.length === 0 ? (
                <p className="text-xs text-[#7A5C38] py-4 text-center">
                  No product sales recorded in this date window.
                </p>
              ) : (
                analyticsMetrics.topSellingFromOrders.map((p) => (
                  <div
                    key={p.name}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-[#E6DAC4] bg-[#FAF6EE]/40"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#3D0D14] truncate">{p.name}</p>
                      <p className="text-[11px] text-[#7A5C38] tabular-nums">{p.units} units sold</p>
                    </div>
                    <span className="text-sm font-bold text-[#5E121B] tabular-nums shrink-0">
                      {formatCurrency(p.revenue)}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="border-[#E6DAC4] bg-white shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold text-[#5E121B]">
                Category Revenue Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {analyticsMetrics.categories.length === 0 ? (
                <p className="text-xs text-[#7A5C38] py-4 text-center">
                  Category performance will display once orders arrive.
                </p>
              ) : (
                analyticsMetrics.categories.map((cat) => {
                  const share =
                    analyticsMetrics.revenue > 0
                      ? Math.round((cat.revenue / analyticsMetrics.revenue) * 100)
                      : 0
                  return (
                    <div key={cat.category} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#3D0D14]">{cat.category}</span>
                        <span className="text-[#5E121B] font-semibold tabular-nums">
                          {formatCurrency(cat.revenue)} ({share}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#FAF6EE] border border-[#E6DAC4] overflow-hidden">
                        <div className="h-full rounded-full bg-[#B88A3B]" style={{ width: `${share}%` }} />
                      </div>
                    </div>
                  )
                })
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  const renderSettings = () => (
    <div className="w-full max-w-4xl mx-auto space-y-5">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-[#5E121B]">Settings</h2>
        <p className="text-xs sm:text-sm text-[#7A5C38] mt-0.5">
          Store rules and admin security
        </p>
      </div>

      {/* Admin Profile */}
      <Card className="border-[#E6DAC4] bg-white shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold text-[#5E121B] flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#B88A3B]" />
            <span>Admin Profile</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-3 rounded-lg bg-[#FAF6EE] border border-[#D4A853]/50">
            <p className="text-[#7A5C38]">Name</p>
            <p className="font-semibold text-[#3D0D14] mt-0.5">{session?.name || 'Admin'}</p>
          </div>
          <div className="p-3 rounded-lg bg-[#FAF6EE] border border-[#D4A853]/50">
            <p className="text-[#7A5C38]">Email</p>
            <p className="font-semibold text-[#3D0D14] mt-0.5 truncate">{session?.email}</p>
          </div>
          <div className="p-3 rounded-lg bg-[#FAF6EE] border border-[#D4A853]/50">
            <p className="text-[#7A5C38]">Role</p>
            <p className="font-semibold text-[#5E121B] mt-0.5 uppercase">Administrator</p>
          </div>
        </CardContent>
      </Card>

      {/* Store & Order Rules */}
      <Card className="border-[#E6DAC4] bg-white shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold text-[#5E121B] flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#B88A3B]" />
            <span>Order & Stock Settings</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="admin-minimum-order-value" className="text-xs font-medium text-[#7A5C38] mb-1 block">
                Minimum Order Value (₹)
              </label>
              <Input
                id="admin-minimum-order-value"
                type="number"
                value={minOrderValue}
                onChange={(e) => setMinOrderValue(e.target.value)}
                className="h-9 text-sm border-[#E6DAC4]"
              />
            </div>
            <div>
              <label htmlFor="admin-low-stock-alert-below-units" className="text-xs font-medium text-[#7A5C38] mb-1 block">
                Low stock alert below (units, saved on this device)
              </label>
              <Input
                id="admin-low-stock-alert-below-units"
                type="number"
                min={1}
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(Math.max(1, Number.parseInt(e.target.value, 10) || 1))}
                className="h-9 text-sm border-[#E6DAC4]"
              />
            </div>
          </div>
          {storeConfigMsg && (
            <p className={`text-xs ${storeConfigMsg.ok ? 'text-emerald-700' : 'text-red-600'}`}>
              {storeConfigMsg.text}
            </p>
          )}
          <Button
            type="button"
            size="sm"
            onClick={() => void saveStoreConfig()}
            disabled={savingStoreConfig}
            className="text-xs gap-1.5 bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] h-9 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingStoreConfig ? 'Saving...' : 'Save Store Settings'}</span>
          </Button>
        </CardContent>
      </Card>

      <EmailSettingsCard />

      {/* Admin Password Change */}
      <Card className="border-[#E6DAC4] bg-white shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold text-[#5E121B] flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#B88A3B]" />
            <span>Password Management</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="admin-current-password" className="text-xs font-medium text-[#7A5C38] mb-1 block">Current Password</label>
              <Input
                id="admin-current-password"
                type="password"
                value={pwd.currentPassword}
                onChange={(e) => setPwd((p) => ({ ...p, currentPassword: e.target.value }))}
                className="h-9 text-sm border-[#E6DAC4]"
              />
            </div>
            <div>
              <label htmlFor="admin-new-password" className="text-xs font-medium text-[#7A5C38] mb-1 block">New Password</label>
              <Input
                id="admin-new-password"
                type="password"
                value={pwd.newPassword}
                onChange={(e) => setPwd((p) => ({ ...p, newPassword: e.target.value }))}
                className="h-9 text-sm border-[#E6DAC4]"
              />
            </div>
            <div>
              <label htmlFor="admin-confirm-password" className="text-xs font-medium text-[#7A5C38] mb-1 block">Confirm Password</label>
              <Input
                id="admin-confirm-password"
                type="password"
                value={pwd.confirmPassword}
                onChange={(e) => setPwd((p) => ({ ...p, confirmPassword: e.target.value }))}
                className="h-9 text-sm border-[#E6DAC4]"
              />
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={pwdBusy}
            onClick={() => void updateAdminPassword()}
            className="text-xs gap-1.5 border-[#E6DAC4] text-[#5E121B] hover:bg-[#FAF6EE] h-9"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{pwdBusy ? 'Updating...' : 'Update Password'}</span>
          </Button>
        </CardContent>
      </Card>
    </div>
  )

  if (!authChecked || !session || session.role !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF6EE]">
        <div className="text-center">
          <div className="w-10 h-10 rounded-full border-4 border-[#5E121B] border-t-transparent animate-spin mx-auto mb-4" />
          <p className="text-sm text-[#5E121B]/75">Verifying admin session...</p>
        </div>
      </div>
    )
  }

  const pendingNavCount = overviewMetrics.processingCount + overviewMetrics.confirmedCount

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full px-3.5 py-5 bg-gradient-to-b from-[#5A0A18] via-[#4E0714] to-[#3B050F] text-[#FAF6EE]">
      <div className="flex flex-col gap-5 min-h-0 overflow-y-auto pr-0.5">
        {/* Top Centered Official Sri Fragrance Logo & Brand */}
        <div className="relative flex flex-col items-center text-center pt-1 pb-2">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="Close menu"
            className="lg:hidden absolute right-0 top-0 p-1.5 rounded-full border border-[#D4A853]/40 bg-[#5E121B] text-[#FAF6EE]"
          >
            <X className="w-4 h-4" />
          </button>
          <Link href="/" className="flex flex-col items-center group">
            <div className="w-12 h-12 rounded-full bg-[#FAF6EE] border-2 border-[#E5B85B]/80 p-1 flex items-center justify-center shadow-md mb-2 group-hover:scale-105 transition-transform">
              <Image
                src={BRAND_LOGO_URL}
                alt="Sri Fragrance"
                width={44}
                height={44}
                className="w-full h-full object-contain rounded-full"
              />
            </div>
            <span className="font-serif text-[21px] font-semibold tracking-[0.1em] text-[#EBC06F] leading-none">
              SRI FRAGRANCE
            </span>
            <span className="text-[11px] font-normal text-[#F5E6CC]/90 mt-1.5 tracking-wide">
              Sacred Temple Aroma
            </span>
          </Link>
        </div>

        {/* 12-Module Sidebar Navigation */}
        <nav aria-label="Admin Navigation" className="flex flex-col gap-0.5">
          {NAV_ITEMS.map((item) => {
            const active = activeNav === item.key
            const showOrdersBadge = item.key === 'orders' && pendingNavCount > 0
            return (
              <button
                key={item.key}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  setActiveNav(item.key)
                  setMobileSidebarOpen(false)
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-[13.5px] transition-all cursor-pointer ${
                  active
                    ? 'bg-[#7A2030] text-white font-semibold shadow-xs'
                    : 'text-[#F5EAE0]/88 hover:bg-white/10 hover:text-white font-normal'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <item.icon
                    className={`w-[18px] h-[18px] shrink-0 ${
                      active ? 'text-white' : 'text-[#F3E2D4]/85'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {showOrdersBadge && (
                  <span className="inline-flex items-center justify-center min-w-[22px] h-[20px] px-1.5 rounded-full bg-[#E04343] text-white text-[11px] font-bold tabular-nums shadow-xs">
                    {pendingNavCount}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        {/* Promotional Fragrance Card */}
        <div className="relative rounded-xl overflow-hidden border border-[#D4A853]/30 mt-2 min-h-[168px] flex flex-col items-center justify-center text-center px-3 py-4 shadow-inner shrink-0">
          <img
            src="/images/product1.png"
            alt=""
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#4B0814]/80 via-[#5E0E1D]/65 to-[#33040D]/90" />
          <div className="relative z-10 flex flex-col items-center gap-2">
            <div className="w-9 h-9 rounded-full bg-[#FAF6EE]/95 p-0.5 border border-[#E5B85B]/80 flex items-center justify-center">
              <Image
                src={BRAND_LOGO_URL}
                alt="Sri Fragrance"
                width={32}
                height={32}
                className="w-full h-full object-contain rounded-full"
              />
            </div>
            <p className="font-serif text-[14px] leading-snug text-[#F7E5C4] font-medium drop-shadow-xs">
              Spreading
              <br />
              Positivity
              <br />
              Through Fragrance
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Version & Quick Sign-Out */}
      <div className="flex items-center justify-between gap-2 pt-3 mt-2 border-t border-[#D4A853]/15 px-1">
        <p className="text-[11px] text-[#F5EAE0]/60">Sri Fragrance Admin v1.0.0</p>
        <button
          type="button"
          onClick={handleLogout}
          title="Sign Out"
          aria-label="Sign Out"
          className="p-1.5 rounded-lg text-[#F5EAE0]/75 hover:bg-white/10 hover:text-white transition-colors cursor-pointer shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )

  return (
    <div
      className={`suite-root ${isDark ? 'suite-dark bg-[#120A0D] text-[#FAF6F0]' : 'bg-[#F8F1E5] text-[#2D1410]'} flex min-h-screen transition-colors duration-200`}
    >
      {/* Desktop Collapsible Deep Maroon Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 self-start sticky top-0 h-screen border-r border-[#3B050F] transition-all duration-200 overflow-hidden ${
          desktopSidebarOpen ? 'w-[248px]' : 'w-0 border-r-0'
        }`}
      >
        <div className="w-[248px] h-full">{sidebarContent}</div>
      </aside>

      {/* Mobile Collapsible Drawer */}
      <Dialog open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
        <DialogContent
          showCloseButton={false}
          aria-describedby={undefined}
          className="lg:hidden block left-0 top-0 h-dvh w-72 max-w-[85vw] sm:max-w-[85vw] translate-x-0 translate-y-0 rounded-none border-0 p-0"
        >
          <DialogTitle className="sr-only">Admin menu</DialogTitle>
          {sidebarContent}
        </DialogContent>
      </Dialog>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Header */}
        <header
          className={`sticky top-0 z-30 backdrop-blur-md border-b px-4 sm:px-6 h-[64px] flex items-center justify-between gap-4 ${
            isDark
              ? 'bg-[#1C1014]/95 border-[#3D232B]'
              : 'bg-[#FCF7EF]/95 border-[#EAE0D3]'
          }`}
        >
          <div className="flex items-center gap-3 flex-1 min-w-0 max-w-xl">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                  setMobileSidebarOpen(true)
                } else {
                  setDesktopSidebarOpen((v) => !v)
                }
              }}
              aria-label="Toggle sidebar menu"
              className={`lg:hidden h-9 w-9 p-0 rounded-xl shrink-0 ${
                isDark
                  ? 'border-[#3D232B] bg-[#26161B] text-[#FAF6F0] hover:bg-[#3D232B]'
                  : 'border-[#E6D8C5] bg-white text-[#5D0D1C] hover:bg-[#FAF4EA]'
              }`}
            >
              <Menu className="w-4 h-4" />
            </Button>

            {/* Wide Rounded Search Bar matching Reference */}
            <div className="relative flex-1 min-w-0">
              <Store
                className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none ${
                  isDark ? 'text-[#C8B6BC]' : 'text-[#5D0D1C]/70'
                }`}
              />
              <Input
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search products, orders..."
                aria-label="Search admin dashboard"
                className={`pl-10 pr-10 h-10 w-full rounded-xl text-[13.5px] shadow-[0_1px_2px_rgba(93,13,28,0.03)] ${
                  isDark
                    ? 'bg-[#26161B] border-[#3D232B] text-[#FAF6F0] placeholder:text-[#C8B6BC]'
                    : 'bg-[#FFFDF9] border-[#E4D7C5] text-[#1F1215] placeholder:text-[#7A685E]'
                }`}
              />
              {globalSearch ? (
                <button
                  type="button"
                  onClick={() => setGlobalSearch('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5C4D52] hover:text-[#5C0A1B] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : (
                <Search
                  className={`absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none ${
                    isDark ? 'text-[#C8B6BC]' : 'text-[#5C4D52]'
                  }`}
                />
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Compact Theme Toggle Icon */}
            <button
              type="button"
              onClick={() => setSuiteTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              aria-label="Toggle color mode"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className={`h-9 w-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                isDark
                  ? 'text-yellow-400 hover:bg-white/10'
                  : 'text-[#6E5A4E] hover:bg-[#EFE4D6]/60'
              }`}
            >
              {isDark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
            </button>

            {/* Notifications Bell with Red Badge */}
            <Dialog>
              <DialogTrigger asChild>
                <button
                  type="button"
                  aria-label="Notifications"
                  className={`relative h-9 w-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    isDark
                      ? 'text-[#FAF6F0] hover:bg-white/10'
                      : 'text-[#2D1410] hover:bg-[#EFE4D6]/60'
                  }`}
                >
                  <Bell className="w-[20px] h-[20px]" />
                  {liveNotifications.length > 0 && (
                    <span className="absolute top-0 right-0 min-w-[17px] h-[17px] px-1 rounded-full bg-[#E03131] text-white text-[10px] font-bold flex items-center justify-center tabular-nums ring-2 ring-[#FCF7EF]">
                      {liveNotifications.length}
                    </span>
                  )}
                </button>
              </DialogTrigger>
              <DialogContent className="bg-white border-[#E6DAC4]">
                <DialogTitle className="text-base font-bold text-[#5E121B]">
                  Live Store Alerts
                </DialogTitle>
                <DialogDescription className="text-xs text-[#7A5C38]">
                  Orders to confirm and products running low.
                </DialogDescription>
                <div className="space-y-2.5 mt-2 max-h-80 overflow-y-auto">
                  {liveNotifications.length === 0 ? (
                    <p className="text-xs text-[#7A5C38] py-4 text-center">
                      No alerts: no orders are waiting and stock is healthy.
                    </p>
                  ) : (
                    liveNotifications.map((n, idx) => (
                      <DialogClose asChild key={idx}>
                      <button
                        type="button"
                        onClick={() => setActiveNav(n.target)}
                        className="w-full text-left flex items-start gap-2.5 p-2.5 rounded-lg border border-[#E6DAC4] bg-[#FAF6EE]/60 hover:bg-[#FAF6EE] cursor-pointer"
                      >
                        <span
                          className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                            n.tone === 'stock' ? 'bg-amber-600' : 'bg-[#5E121B]'
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#3D0D14]">{n.title}</p>
                          <p className="text-[11px] text-[#7A5C38]">{n.detail}</p>
                        </div>
                      </button>
                      </DialogClose>
                    ))
                  )}
                </div>
              </DialogContent>
            </Dialog>

            {/* Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                aria-label="Admin profile menu"
                className="flex items-center gap-2 rounded-full py-1 pl-1 pr-1.5 hover:bg-[#EFE4D6]/50 transition-colors cursor-pointer"
              >
                <div className="w-9 h-9 rounded-full bg-[#2B1F21] text-white flex items-center justify-center text-sm font-semibold shadow-xs">
                  {(session.name || 'Admin').trim().slice(0, 1).toUpperCase()}
                </div>
                <span className={`hidden sm:inline text-[13.5px] font-medium ${isDark ? 'text-[#FAF6F0]' : 'text-[#1F1215]'}`}>
                  Admin
                </span>
                <ChevronDown className={`w-4 h-4 ${isDark ? 'text-[#C8B6BC]' : 'text-[#5C4D52]'}`} />
              </button>
              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 top-12 w-56 bg-white rounded-xl shadow-lg border border-[#E6DAC4] py-2 z-50">
                    <div className="px-4 pb-2 border-b border-[#E6DAC4]">
                      <p className="text-sm font-semibold text-[#5E121B] truncate">{session.name}</p>
                      <p className="text-[11px] text-[#7A5C38] truncate">{session.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false)
                        openAddProduct()
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-[#3D0D14] hover:bg-[#FAF6EE] flex items-center gap-2 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#680F20]" />
                      <span>Add Product</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false)
                        setActiveNav('settings')
                        window.scrollTo({ top: 0, behavior: 'smooth' })
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-[#3D0D14] hover:bg-[#FAF6EE] flex items-center gap-2 cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5 text-[#B88A3B]" />
                      <span>Store Settings</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false)
                        handleLogout()
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 px-4 sm:px-6 lg:px-7 py-5 max-w-[1440px] w-full mx-auto space-y-5">
          {dataError && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>{dataError}</span>
            </div>
          )}

          {/* Global search quick jump when searching from Overview */}
          {activeNav === 'dashboard' && searchLower && (
            <Card className="border-[#B88A3B]/50 bg-white">
              <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="font-medium text-[#3D0D14]">
                  Search matches for <strong>&ldquo;{globalSearch.trim()}&rdquo;</strong>:
                </span>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setActiveNav('products')}
                    className="h-7 text-xs border-[#E6DAC4] text-[#5E121B]"
                  >
                    {filteredProducts.length} Products
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setActiveNav('orders')}
                    className="h-7 text-xs border-[#E6DAC4] text-[#5E121B]"
                  >
                    {filteredOrders.length} Orders
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setActiveNav('customers')}
                    className="h-7 text-xs border-[#E6DAC4] text-[#5E121B]"
                  >
                    {filteredCustomers.length} Customers
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {!initialDataLoaded ? (
            <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard data">
              <div className="flex items-center justify-between">
                <div className="space-y-2">
                  <div className="h-7 w-36 rounded-lg bg-[#E6DAC4]/60 animate-pulse" />
                  <div className="h-4 w-56 rounded-md bg-[#E6DAC4]/40 animate-pulse" />
                </div>
                <div className="h-9 w-28 rounded-lg bg-[#E6DAC4]/50 animate-pulse" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-36 rounded-2xl border border-[#E6DAC4] bg-white p-4 space-y-3"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#F4EBDC] animate-pulse" />
                    <div className="h-7 w-16 rounded-md bg-[#E6DAC4]/60 animate-pulse" />
                    <div className="h-3.5 w-24 rounded bg-[#E6DAC4]/40 animate-pulse" />
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 h-64 rounded-2xl border border-[#E6DAC4] bg-white animate-pulse" />
                <div className="h-64 rounded-2xl border border-[#E6DAC4] bg-white animate-pulse" />
              </div>
            </div>
          ) : (
            <>
              {activeNav === 'dashboard' && renderDashboard()}
              {activeNav === 'products' && renderProducts()}
              {activeNav === 'categories' && <CategoriesTab globalSearch={globalSearch} onChanged={() => void loadAllDashboardData()} />}
              {activeNav === 'orders' && renderOrders()}
              {activeNav === 'customers' && renderCustomers()}
              {activeNav === 'inventory' && (
                <InventoryTab
                  products={products}
                  lowStockThreshold={lowStockThreshold}
                  globalSearch={globalSearch}
                  onAdjustStock={handleAdjustStock}
                />
              )}
              {activeNav === 'coupons' && <CouponsTab globalSearch={globalSearch} />}
              {activeNav === 'reviews' && <ReviewsTab globalSearch={globalSearch} />}
              {activeNav === 'reports' && (
                <ReportsTab
                  orders={adminOrders}
                  products={products}
                  lowStockThreshold={lowStockThreshold}
                />
              )}
              {activeNav === 'analytics' && renderAnalytics()}
              {activeNav === 'settings' && renderSettings()}
            </>
          )}
        </main>

        <footer className="bg-[#2E0810] text-[#F3EAD8]/85 border-t border-[#D4A853]/25 px-4 sm:px-6 py-3.5">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
            <p>© 2026 Shri Fragrance. All rights reserved.</p>
            <p className="text-[#E5C16C]/85">Store Management Suite · Private Admin Access</p>
          </div>
        </footer>
      </div>

      {/* ====== DIALOGS ====== */}

      {/* Add / Edit Product Dialog */}
      <Dialog open={productDialogOpen} onOpenChange={setProductDialogOpen}>
        <DialogContent className="bg-white border-[#E6DAC4] sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogTitle className="text-base font-bold text-[#5E121B]">
            {editingProduct ? 'Edit Product' : 'Add Product'}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#7A5C38]">
            Saved changes appear on the storefront right away.
          </DialogDescription>

          <div className="space-y-3 mt-2">
            <div>
              <label htmlFor="admin-product-name" className="text-xs font-medium text-[#7A5C38] mb-1 block">Product Name *</label>
              <Input
                id="admin-product-name"
                value={productDraft.name}
                onChange={(e) => setProductDraft((d) => ({ ...d, name: e.target.value }))}
                className="h-9 text-sm border-[#E6DAC4]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="admin-category" className="text-xs font-medium text-[#7A5C38] mb-1 block">Category</label>
                <select
                  id="admin-category"
                  value={productDraft.category}
                  onChange={(e) => setProductDraft((d) => ({ ...d, category: e.target.value }))}
                  className="w-full h-9 px-3 rounded-md border border-[#E6DAC4] bg-white text-sm text-[#3D0D14]"
                >
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="admin-subcategory" className="text-xs font-medium text-[#7A5C38] mb-1 block">Subcategory</label>
                <Input
                  id="admin-subcategory"
                  placeholder="Floral, Sandal, Javathu..."
                  value={productDraft.subcategory}
                  onChange={(e) => setProductDraft((d) => ({ ...d, subcategory: e.target.value }))}
                  className="h-9 text-sm border-[#E6DAC4]"
                />
              </div>
              <div>
                <label htmlFor="admin-selling-price" className="text-xs font-medium text-[#7A5C38] mb-1 block">Selling Price (₹) *</label>
                <Input
                  id="admin-selling-price"
                  placeholder="₹150"
                  value={productDraft.price}
                  onChange={(e) => setProductDraft((d) => ({ ...d, price: e.target.value }))}
                  className="h-9 text-sm border-[#E6DAC4]"
                />
                <p className="text-[10px] text-[#7A5C38]/80 mt-1">Used for billing and checkout</p>
              </div>
              <div>
                <label htmlFor="admin-mrp-actual-price" className="text-xs font-medium text-[#7A5C38] mb-1 block">MRP / Actual Price (₹)</label>
                <Input
                  id="admin-mrp-actual-price"
                  placeholder="₹210"
                  value={productDraft.mrp}
                  onChange={(e) => setProductDraft((d) => ({ ...d, mrp: e.target.value }))}
                  className="h-9 text-sm border-[#E6DAC4]"
                />
                <p className="text-[10px] text-[#7A5C38]/80 mt-1">Shown struck through on storefront</p>
              </div>
              <div>
                <label htmlFor="admin-stock-quantity" className="text-xs font-medium text-[#7A5C38] mb-1 block">Stock to sell (without units held by open orders)</label>
                <Input
                  id="admin-stock-quantity"
                  type="number"
                  min={0}
                  value={productDraft.stock}
                  onChange={(e) => setProductDraft((d) => ({ ...d, stock: e.target.value }))}
                  className="h-9 text-sm border-[#E6DAC4]"
                />
              </div>
              <div>
                <label htmlFor="admin-number-of-sticks-optional" className="text-xs font-medium text-[#7A5C38] mb-1 block">
                  Number of Sticks (optional)
                </label>
                <Input
                  id="admin-number-of-sticks-optional"
                  type="number"
                  min={1}
                  placeholder="e.g., 100"
                  value={productDraft.numberOfSticks}
                  onChange={(e) =>
                    setProductDraft((d) => ({ ...d, numberOfSticks: e.target.value }))
                  }
                  className="h-9 text-sm border-[#E6DAC4]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="admin-status" className="text-xs font-medium text-[#7A5C38] mb-1 block">Status</label>
              <select
                id="admin-status"
                value={productDraft.status}
                onChange={(e) => setProductDraft((d) => ({ ...d, status: e.target.value }))}
                className="w-full h-9 px-3 rounded-md border border-[#E6DAC4] bg-white text-sm text-[#3D0D14]"
              >
                <option value="Active">On sale while in stock</option>
                <option value="Out of Stock">Paused (shown as out of stock)</option>
              </select>
            </div>

            <fieldset className="flex flex-wrap gap-x-5 gap-y-2">
              <legend className="text-xs font-medium text-[#5E121B] mb-1">Storefront</legend>
              {(
                [
                  ['visible', 'Visible in store'],
                  ['showOnHomepage', 'Show on homepage'],
                  ['isBestSeller', 'Best seller section'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-xs text-[#3D0D14] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={productDraft[key]}
                    onChange={(e) => setProductDraft((d) => ({ ...d, [key]: e.target.checked }))}
                  />
                  {label}
                </label>
              ))}
            </fieldset>

            <div>
              <label htmlFor="admin-description" className="text-xs font-medium text-[#7A5C38] mb-1 block">Description</label>
              <textarea
                id="admin-description"
                rows={3}
                value={productDraft.description}
                onChange={(e) => setProductDraft((d) => ({ ...d, description: e.target.value }))}
                className="w-full rounded-md border border-[#E6DAC4] bg-white p-2.5 text-sm text-[#3D0D14] focus:outline-none focus:border-[#5E121B]"
                placeholder="Product aroma notes and details..."
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-xs font-medium text-[#7A5C38]">
                  Product Images ({productDraft.images.length}/4)
                </p>
                {productDraft.images.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setProductDraft((d) => ({ ...d, images: [] }))}
                    className="text-[11px] font-medium text-red-600 hover:underline cursor-pointer"
                  >
                    Clear all
                  </button>
                )}
              </div>

              <div className="grid grid-cols-4 gap-2.5">
                {productDraft.images.map((imgSrc, idx) => (
                  <div
                    key={`${idx}-${imgSrc.slice(0, 24)}`}
                    className="group relative aspect-square rounded-lg bg-[#FAF6EE] border border-[#E6DAC4] overflow-hidden p-1"
                  >
                    <ProductImage src={imgSrc} alt={`Preview ${idx + 1}`} sizes="80px" fit="contain" />
                    {idx === 0 ? (
                      <span className="absolute bottom-1 left-1 z-10 px-1.5 py-0.5 rounded bg-[#5E121B]/90 text-[#FAF6EE] text-[9px] font-semibold">
                        Main
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setProductDraft((d) => {
                            const next = [...d.images]
                            const [picked] = next.splice(idx, 1)
                            return { ...d, images: [picked, ...next] }
                          })
                        }
                        title="Set as main image"
                        className="absolute bottom-1 left-1 z-10 px-1.5 py-0.5 rounded bg-white/95 text-[#5E121B] border border-[#E6DAC4] text-[9px] font-semibold opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        Set Main
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setProductDraft((d) => ({
                          ...d,
                          images: d.images.filter((_, i) => i !== idx),
                        }))
                      }
                      aria-label={`Remove image ${idx + 1}`}
                      title="Remove image"
                      className="absolute top-1 right-1 z-10 w-5 h-5 rounded-full bg-white/95 text-red-600 border border-[#E6DAC4] flex items-center justify-center shadow-xs hover:bg-red-50 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}

                {productDraft.images.length < 4 && (
                  <button
                    type="button"
                    onClick={() => document.getElementById('admin-product-upload')?.click()}
                    className="aspect-square rounded-lg bg-[#FAF6EE] border border-dashed border-[#B88A3B]/60 hover:border-[#5E121B] hover:bg-[#F4EBDC]/60 flex flex-col items-center justify-center gap-1 text-[#5E121B] transition-colors cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-[#9E6822]" />
                    <span className="text-[10px] font-semibold">Add Photo</span>
                  </button>
                )}
              </div>

              <input
                id="admin-product-upload"
                type="file"
                aria-label="Upload product photos"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleImageUpload(e.target.files)
                  e.target.value = ''
                }}
              />
              <p className="text-[10px] text-[#7A5C38] mt-1.5">
                Upload up to 4 images. The first image is used as the main product photo.
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-4">
            <Button
              variant="outline"
              onClick={() => setProductDialogOpen(false)}
              className="text-xs h-9 border-[#E6DAC4]"
            >
              Cancel
            </Button>
            <Button
              onClick={() => void handleSaveProduct()}
              disabled={savingProduct}
              className="text-xs h-9 bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingProduct ? 'Saving...' : editingProduct ? 'Save Changes' : 'Add Product'}</span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Product Details Dialog */}
      <Dialog open={Boolean(viewingProduct)} onOpenChange={(open) => { if (!open) setViewingProduct(null) }}>
        <DialogContent className="bg-white border-[#E6DAC4] sm:max-w-2xl p-0 overflow-hidden shadow-2xl">
          {viewingProduct && (() => {
            const primaryImg = resolveProductImage(viewingProduct)
            const galleryImgs = Array.from(
              new Set([
                primaryImg,
                ...(Array.isArray(viewingProduct.images) ? viewingProduct.images.filter(Boolean) : []),
              ]),
            ).slice(0, 4)
            const activeImg = galleryImgs[viewingImageIdx] || primaryImg
            const sellNum = parsePriceNum(viewingProduct.price)
            const mrpNum = parsePriceNum(viewingProduct.mrp || '')
            const discountPct = mrpNum > sellNum ? Math.round(((mrpNum - sellNum) / mrpNum) * 100) : 0

            return (
              <div className="flex flex-col">
                {/* Champagne Header Band */}
                <div className="bg-[#FAF6EE] border-b border-[#E6DAC4] px-5 py-4 sm:px-6 pr-12">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-md bg-white border border-[#E6DAC4] px-2 py-0.5 text-[11px] font-semibold text-[#7A5C38] tabular-nums">
                      #{viewingProduct.id}
                    </span>
                    <ProductStatusBadge status={viewingProduct.status} />
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold border ${
                        !isProductVisible(viewingProduct)
                          ? 'bg-slate-50 text-slate-600 border-slate-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {!isProductVisible(viewingProduct) ? 'Hidden' : 'Live on Storefront'}
                    </span>
                  </div>
                  <DialogTitle className="text-lg sm:text-xl font-bold text-[#5E121B] leading-snug mt-2">
                    {viewingProduct.name}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-[#7A5C38] mt-0.5">
                    {viewingProduct.category || 'Uncategorized'}
                    {viewingProduct.subcategory ? ` · ${viewingProduct.subcategory}` : ''}
                  </DialogDescription>
                </div>

                {/* Body */}
                <div className="p-5 sm:p-6 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-stretch">
                    {/* Left: Interactive Image Gallery */}
                    <div className="sm:col-span-5 flex flex-col gap-2.5">
                      <div className="relative aspect-square w-full rounded-2xl bg-[#FAF6EE] border border-[#E6DAC4] overflow-hidden shadow-xs p-2">
                        <ProductImage src={activeImg} alt={viewingProduct.name} sizes="240px" fit="contain" />
                      </div>
                      {galleryImgs.length > 1 ? (
                        <div className="grid grid-cols-4 gap-2">
                          {galleryImgs.map((imgUrl, idx) => (
                            <button
                              key={`${idx}-${imgUrl.slice(0, 20)}`}
                              type="button"
                              onClick={() => setViewingImageIdx(idx)}
                              aria-label={`Preview photo ${idx + 1}`}
                              className={`relative aspect-square rounded-lg bg-[#FAF6EE] border-2 overflow-hidden transition-all cursor-pointer p-0.5 ${
                                idx === viewingImageIdx
                                  ? 'border-[#5E121B] shadow-xs'
                                  : 'border-[#E6DAC4] hover:border-[#B88A3B]'
                              }`}
                            >
                              <ProductImage src={imgUrl} alt={`${viewingProduct.name} ${idx + 1}`} sizes="64px" fit="contain" />
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    {/* Right: Pricing & Metrics */}
                    <div className="sm:col-span-7 flex flex-col justify-between gap-3">
                      <div className="rounded-xl border border-[#D4A853]/45 bg-gradient-to-r from-[#FAF6EE] to-white p-3.5 flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex flex-wrap items-baseline gap-2.5">
                          <span className="text-2xl font-bold text-[#5E121B] tabular-nums">
                            {viewingProduct.price}
                          </span>
                          {mrpNum > sellNum && (
                            <span className="text-sm text-[#7A5C38] line-through tabular-nums">
                              {viewingProduct.mrp}
                            </span>
                          )}
                        </div>
                        {discountPct > 0 && (
                          <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                            Save {discountPct}%
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 text-xs flex-1">
                        <div className="rounded-xl border border-[#E6DAC4] bg-white p-3 flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-lg bg-[#FEF9E7] border border-[#F5C518]/45 text-[#8A5A00] flex items-center justify-center shrink-0">
                            <Boxes className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[11px] text-[#7A5C38]">Stock</p>
                            <p className="text-sm font-bold text-[#3D0D14] tabular-nums whitespace-nowrap">
                              {viewingProduct.stock} units
                            </p>
                          </div>
                        </div>
                        <div className="rounded-xl border border-[#E6DAC4] bg-white p-3 flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-lg bg-[#FEF9E7] border border-[#F5C518]/45 text-[#8A5A00] flex items-center justify-center shrink-0">
                            <TrendingUp className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[11px] text-[#7A5C38]">Total Sales</p>
                            <p className="text-sm font-bold text-[#3D0D14] tabular-nums whitespace-nowrap">
                              {viewingProduct.sales ?? 0} sold
                            </p>
                          </div>
                        </div>
                        <div className="rounded-xl border border-[#E6DAC4] bg-white p-3 flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-lg bg-[#FEF9E7] border border-[#F5C518]/45 text-[#B88A3B] flex items-center justify-center shrink-0">
                            <Star className="w-4 h-4 fill-[#F5C518] text-[#D99B00]" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[11px] text-[#7A5C38]">Rating</p>
                            <p className="text-sm font-bold text-[#3D0D14] tabular-nums whitespace-nowrap">
                              {viewingProduct.rating > 0 ? `${viewingProduct.rating.toFixed(1)} / 5` : 'No ratings yet'}
                            </p>
                          </div>
                        </div>
                        <div className="rounded-xl border border-[#E6DAC4] bg-white p-3 flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-lg bg-[#FEF9E7] border border-[#F5C518]/45 text-[#8A5A00] flex items-center justify-center shrink-0">
                            <Package className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[11px] text-[#7A5C38]">Pack Size</p>
                            <p className="text-sm font-bold text-[#3D0D14] tabular-nums whitespace-nowrap">
                              {viewingProduct.numberOfSticks ? `${viewingProduct.numberOfSticks} sticks` : 'Standard'}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Full-width Description */}
                  <div className="rounded-xl border border-[#E6DAC4] bg-[#FAF6EE]/50 p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#7A5C38] mb-1">
                      Product Description
                    </p>
                    <p className="text-xs text-[#3D0D14] leading-relaxed">
                      {viewingProduct.description?.trim() || 'No product description added yet.'}
                    </p>
                  </div>
                </div>

                {/* Footer Action Bar */}
                <div className="bg-[#FAF6EE]/80 border-t border-[#E6DAC4] px-5 py-3.5 sm:px-6 flex flex-wrap items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setViewingProduct(null)}
                    className="text-xs h-9 border-[#E6DAC4] bg-white text-[#5A3A1E] hover:bg-[#FAF6EE]"
                  >
                    Close
                  </Button>
                  <Link
                    href={`/products/${viewingProduct.id}`}
                    target="_blank"
                    className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-md border border-[#E6DAC4] bg-white text-xs font-semibold text-[#5E121B] hover:bg-[#FAF6EE]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open on Storefront</span>
                  </Link>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      const p = viewingProduct
                      setViewingProduct(null)
                      openEditProduct(p)
                    }}
                    className="bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] text-xs h-9 px-4 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 mr-1.5" />
                    <span>Edit Product</span>
                  </Button>
                </div>
              </div>
            )
          })()}
        </DialogContent>
      </Dialog>

      {/* Delete Product Confirmation Dialog */}
      <Dialog open={Boolean(deletingProduct)} onOpenChange={(open) => { if (!open) setDeletingProduct(null) }}>
        <DialogContent className="bg-white border-red-200 sm:max-w-md">
          <DialogTitle className="text-base font-bold text-red-700 flex items-center gap-2">
            <Trash2 className="w-4 h-4" />
            <span>Delete Product</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-[#7A5C38]">
            Are you sure you want to remove <strong>{deletingProduct?.name}</strong> from the store catalog? This cannot be undone. To stop selling it for now, edit it and turn off “Visible in store”.
          </DialogDescription>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setDeletingProduct(null)} className="text-xs h-9 border-[#E6DAC4]">
              Cancel
            </Button>
            <Button
              onClick={() => void handleConfirmDeleteProduct()}
              disabled={savingProduct}
              className="text-xs h-9 bg-red-600 hover:bg-red-700 text-white"
            >
              {savingProduct ? 'Deleting...' : 'Confirm Delete'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Order Details Dialog */}
      <Dialog open={Boolean(orderDetail)} onOpenChange={(open) => { if (!open) setOrderDetail(null) }}>
        <DialogContent className="bg-white border-[#E6DAC4] sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          {orderDetail && (
            <>
              <DialogTitle className="text-base font-bold text-[#5E121B]">
                Order #{orderDetail.id}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#7A5C38]">
                Placed {orderDetail.date} · Payment: {paymentLabel(orderDetail)}
              </DialogDescription>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                <div className="p-3 rounded-xl border border-[#E6DAC4] bg-[#FAF6EE]/60">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9E6822] mb-1">
                    Customer
                  </p>
                  <p className="text-sm font-semibold text-[#3D0D14] mt-0.5">{orderDetail.customer?.name || '—'}</p>
                  <p className="text-xs text-[#7A5C38]">{orderDetail.customer?.email || ''}</p>
                  <p className="text-xs text-[#7A5C38]">{orderDetail.customer?.phone || ''}</p>
                </div>
                <div className="p-3 rounded-xl border border-[#E6DAC4] bg-[#FAF6EE]/60">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9E6822] mb-1">
                    Shipping Address
                  </p>
                  {orderDetail.shipment ? (
                    <>
                      <p className="text-xs text-[#3D0D14]">{orderDetail.shipment.address}</p>
                      <p className="text-xs text-[#7A5C38]">
                        {orderDetail.shipment.city}, {orderDetail.shipment.state} — {orderDetail.shipment.pincode}
                      </p>
                      {(orderDetail.shipping?.courierName || orderDetail.shipping?.awbCode) && (
                        <p className="text-[11px] font-medium text-[#5E121B] mt-1">
                          Shipped with {orderDetail.shipping.courierName || 'courier'}
                          {orderDetail.shipping.awbCode ? ` · Tracking ${orderDetail.shipping.awbCode}` : ''}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-[#7A5C38]">No shipping address recorded</p>
                  )}
                </div>
              </div>

              <div className="mt-3 rounded-xl border border-[#E6DAC4] overflow-hidden">
                <p className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#9E6822] bg-[#FAF6EE] border-b border-[#E6DAC4]">
                  Ordered Items
                </p>
                <ul className="divide-y divide-[#E6DAC4]">
                  {orderDetail.items.map((it, idx) => (
                    <li key={idx} className="px-4 py-2.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-[#3D0D14]">
                        {it.name} × {it.quantity}
                      </span>
                      <span className="font-semibold text-[#5E121B] tabular-nums">
                        {formatCurrency((Number(it.price) || 0) * (Number(it.quantity) || 1))}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="px-4 py-2.5 bg-[#FAF6EE] border-t border-[#E6DAC4] flex justify-between text-sm font-bold text-[#5E121B]">
                  <span>Total</span>
                  <span className="tabular-nums">{formatCurrency(orderDetail.total)}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 mt-4">
                <div className="flex items-center gap-2">
                  <OrderStatusBadge status={orderDetail.status} compact />
                  <RefundDueBadge order={orderDetail} />
                  <SettleControl order={orderDetail} onChanged={reloadOrders} />
                  <OrderStatusControl
                    order={orderDetail}
                    busy={updatingOrderId === orderDetail.id}
                    onUpdate={(status, tracking) => handleUpdateOrderStatus(orderDetail.id, status, tracking)}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/invoice/${encodeURIComponent(orderDetail.id)}`}
                    target="_blank"
                    className="inline-flex items-center px-3 h-8 rounded-md border border-[#E6DAC4] text-xs font-semibold text-[#5E121B] hover:bg-[#FAF6EE]"
                  >
                    View Invoice
                  </Link>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setOrderDetail(null)}
                    className="text-xs h-8 border-[#E6DAC4]"
                  >
                    Close
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Customer Details & Order History Dialog */}
      <Dialog open={Boolean(selectedCustomer)} onOpenChange={(open) => { if (!open) setSelectedCustomer(null) }}>
        <DialogContent className="bg-white border-[#E6DAC4] sm:max-w-2xl p-0 overflow-hidden shadow-2xl">
          {selectedCustomer && (() => {
            const custStats = customerOrderMap.get(selectedCustomer.email.toLowerCase())
            const custOrders = custStats?.orders ?? []
            const memberSince = new Date(selectedCustomer.createdAt).toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })

            return (
              <div className="flex flex-col max-h-[88vh]">
                {/* Champagne Header Band */}
                <div className="bg-[#FAF6EE] border-b border-[#E6DAC4] px-5 py-4 sm:px-6 pr-12 flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-full bg-[#5E121B] text-[#FAF6EE] flex items-center justify-center text-sm font-bold shrink-0 shadow-xs">
                    {deriveInitials(selectedCustomer.name)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <DialogTitle className="text-lg font-bold text-[#5E121B] truncate">
                        {selectedCustomer.name}
                      </DialogTitle>
                      <span className="inline-flex items-center rounded-full bg-white border border-[#D4A853]/60 px-2 py-0.5 text-[10px] font-semibold text-[#7A5C38]">
                        {custOrders.length} {custOrders.length === 1 ? 'order' : 'orders'}
                      </span>
                    </div>
                    <DialogDescription className="text-xs text-[#7A5C38] mt-0.5">
                      Registered customer · Member since {memberSince}
                    </DialogDescription>
                  </div>
                </div>

                {/* Scrollable Body */}
                <div className="p-5 sm:p-6 space-y-5 overflow-y-auto">
                  {/* 2x2 Contact & Summary Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-[#FAF6EE]/70 border border-[#E6DAC4] flex items-start gap-2.5">
                      <span className="w-8 h-8 rounded-lg bg-white border border-[#E6DAC4] text-[#5E121B] flex items-center justify-center shrink-0">
                        <Mail className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] text-[#7A5C38]">Email Address</p>
                        <p className="font-semibold text-[#3D0D14] mt-0.5 break-all">{selectedCustomer.email}</p>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#FAF6EE]/70 border border-[#E6DAC4] flex items-start gap-2.5">
                      <span className="w-8 h-8 rounded-lg bg-white border border-[#E6DAC4] text-[#5E121B] flex items-center justify-center shrink-0">
                        <Phone className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] text-[#7A5C38]">Mobile Number</p>
                        <p className="font-semibold text-[#3D0D14] mt-0.5 tabular-nums">
                          {selectedCustomer.phone || 'Not provided'}
                        </p>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#FAF6EE]/70 border border-[#E6DAC4] flex items-start gap-2.5">
                      <span className="w-8 h-8 rounded-lg bg-white border border-[#E6DAC4] text-[#5E121B] flex items-center justify-center shrink-0">
                        <IndianRupee className="w-4 h-4" />
                      </span>
                      <div>
                        <p className="text-[11px] text-[#7A5C38]">Total Spent</p>
                        <p className="text-sm font-bold text-[#5E121B] mt-0.5 tabular-nums">
                          {formatCurrency(custStats?.spent ?? 0)}
                        </p>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#FAF6EE]/70 border border-[#E6DAC4] flex items-start gap-2.5">
                      <span className="w-8 h-8 rounded-lg bg-white border border-[#E6DAC4] text-[#5E121B] flex items-center justify-center shrink-0">
                        <ShoppingCart className="w-4 h-4" />
                      </span>
                      <div>
                        <p className="text-[11px] text-[#7A5C38]">Orders &amp; Addresses</p>
                        <p className="text-sm font-bold text-[#3D0D14] mt-0.5 tabular-nums">
                          {custOrders.length} {custOrders.length === 1 ? 'order' : 'orders'} · {selectedCustomer.addressCount} saved
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Order History */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#5E121B]">
                        Order History
                      </p>
                      {custOrders.length > 0 && (
                        <span className="text-[11px] text-[#7A5C38]">Click an order to inspect</span>
                      )}
                    </div>
                    {custOrders.length === 0 ? (
                      <p className="text-xs text-[#7A5C38] py-6 text-center border border-dashed border-[#E6DAC4] rounded-xl bg-[#FAF6EE]/40">
                        No orders placed by this customer yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {custOrders.map((o) => {
                          const orderDate =
                            o.date ||
                            (o.createdAt
                              ? new Date(o.createdAt).toLocaleDateString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })
                              : 'Recent')
                          const itemQty = o.items.reduce((sum, it) => sum + (Number(it.quantity) || 1), 0)
                          return (
                            <button
                              key={o.id}
                              type="button"
                              onClick={() => {
                                setSelectedCustomer(null)
                                setOrderDetail(o)
                              }}
                              className="w-full text-left p-3.5 rounded-xl border border-[#E6DAC4] bg-white hover:border-[#B88A3B] hover:bg-[#FAF6EE]/50 transition-colors flex flex-wrap items-center justify-between gap-2 text-xs cursor-pointer"
                            >
                              <div>
                                <p className="font-bold text-[#5E121B]">{o.id}</p>
                                <p className="text-[11px] text-[#7A5C38] mt-0.5">
                                  {orderDate} · {itemQty} {itemQty === 1 ? 'item' : 'items'}
                                </p>
                              </div>
                              <div className="flex items-center gap-2.5">
                                <OrderStatusBadge status={o.status} />
                                <span className="font-bold text-sm text-[#3D0D14] tabular-nums">
                                  {formatCurrency(o.total)}
                                </span>
                                <ChevronRight className="w-4 h-4 text-[#B88A3B]" />
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer Bar */}
                <div className="bg-[#FAF6EE]/80 border-t border-[#E6DAC4] px-5 py-3 sm:px-6 flex justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedCustomer(null)}
                    className="text-xs h-8 px-4 border-[#E6DAC4] bg-white text-[#5E121B] hover:bg-[#FAF6EE]"
                  >
                    Close
                  </Button>
                </div>
              </div>
            )
          })()}
        </DialogContent>
      </Dialog>
    </div>
  )
}
