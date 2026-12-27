'use client'

import { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import Link from '@/components/ShopLink'
import { ProductImage } from '@/components/ProductImage'
import { useRouter } from 'next/navigation'
import {
  ensureAdminSeed,
  expireSession,
  getSession,
  logout as authLogout,
  subscribeAuth,
  updateSession,
  type Session,
} from '@/lib/auth'
import {
  ShoppingBag,
  Heart,
  MapPin,
  User,
  Settings,
  Package,
  CheckCircle2,
  Truck,
  ChevronDown,
  ChevronUp,
  Trash2,
  Plus,
  Edit3,
  Bell,
  Shield,
  Lock,
  Save,
  Eye,
  FileText,
  Download,
  Phone,
  Mail,
  CalendarDays,
  Home,
  LogOut,
  XCircle,
  AlertCircle,
  Clock,
  RefreshCw,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { cancelOrder, fetchMyOrdersResult, type StoredOrder } from '@/lib/orders'
import { canCustomerCancel } from '@/lib/order-status'
import { authHeaders } from '@/lib/client-auth'
import { isProductVisible, resolveProductDetails } from '@/lib/catalog-data'
import { Navbar } from '@/components/Navbar'
import { Footer } from '@/components/Footer'
import { ClientStateProvider, useClientState } from '@/lib/client-state'

// ====== TYPES ======

interface Address {
  id: number
  label: string
  name: string
  line1: string
  line2: string
  pincode: string
  phone: string
  isDefault: boolean
  city?: string
  state?: string
}

const EMPTY_ADDRESS = { label: '', name: '', line1: '', city: '', state: '', pincode: '', phone: '' }

/** Addresses saved before city and state were separate only have "City, State". */
function cityAndState(addr: Address): { city: string; state: string } {
  if (addr.city && addr.state) return { city: addr.city, state: addr.state }
  const parts = addr.line2.split(',').map((p) => p.trim()).filter(Boolean)
  if (parts.length > 2 && /^india$/i.test(parts[parts.length - 1])) parts.pop()
  return { city: parts[0] ?? '', state: parts.slice(1).join(', ') }
}

interface NotificationSettings {
  orderUpdates: boolean
  promoOffers: boolean
  priceDrop: boolean
  newArrivals: boolean
}

type DashboardSection = 'orders' | 'wishlist' | 'addresses' | 'settings'

const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  orderUpdates: true,
  promoOffers: false,
  priceDrop: false,
  newArrivals: false,
}

const deriveInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || 'U'

function formatMemberSince(iso?: string): string {
  const date = new Date(iso ?? '')
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
}

// ====== STATUS HELPER ======

const STATUS_STYLES: Record<string, { className: string; icon: React.ComponentType<{ className?: string }> }> = {
  'Pending Payment': { className: 'bg-amber-50 text-amber-900 border-amber-300', icon: Clock },
  Processing: { className: 'bg-amber-50 text-amber-800 border-amber-200', icon: Package },
  Confirmed: { className: 'bg-sky-50 text-sky-800 border-sky-200', icon: CheckCircle2 },
  Shipped: { className: 'bg-blue-50 text-blue-700 border-blue-200', icon: Truck },
  Delivered: { className: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2 },
  Cancelled: { className: 'bg-red-50 text-red-700 border-red-200', icon: XCircle },
  Returned: { className: 'bg-stone-50 text-stone-700 border-stone-200', icon: Package },
}

function StatusBadge({ status }: { status: string }) {
  const { className, icon: Icon } = STATUS_STYLES[status] ?? {
    className: 'bg-stone-50 text-stone-700 border-stone-200',
    icon: Package,
  }
  return (
    <Badge className={`text-xs ${className}`}>
      <Icon className="h-3 w-3 mr-1" />
      {status}
    </Badge>
  )
}

/** What the customer should know about the money, or null when it is settled. */
function paymentNote(order: StoredOrder): string | null {
  const { refundDue, refund } = order.paymentInfo ?? {}
  if (refundDue) {
    return `Refund due: this order was ${order.status === 'Returned' ? 'returned' : 'cancelled after you paid'}. ${refund ? `₹${refund.amount.toLocaleString('en-IN')} is already refunded, the rest will follow.` : 'The store will return your payment.'}`
  }
  if (refund) return `Refunded: ₹${refund.amount.toLocaleString('en-IN')}. Reference: ${refund.references.join(', ')}.`
  if (order.status === 'Pending Payment') {
    return order.paymentInfo?.status === 'failed'
      ? 'Payment was not completed. You have not been charged.'
      : 'Awaiting payment. You have not been charged for this order.'
  }
  if (order.status === 'Cancelled' && order.paymentInfo && order.paymentInfo.status !== 'paid') {
    return 'This order was cancelled before payment. You were not charged.'
  }
  return null
}

function isPaid(order: StoredOrder): boolean {
  if (order.paymentInfo) return order.paymentInfo.status === 'paid'
  return order.status !== 'Pending Payment' && order.status !== 'Cancelled'
}

const TRACKING_STEPS = [
  { label: 'Ordered', icon: Package },
  { label: 'Confirmed', icon: CheckCircle2 },
  { label: 'Shipped', icon: Truck },
  { label: 'Delivered', icon: Home },
]
const STEP_OF_STATUS: Record<string, number> = {
  'Pending Payment': 0,
  Processing: 0,
  Confirmed: 1,
  Shipped: 2,
  Delivered: 3,
}

function OrderTrackingSteps({ status }: { status: string }) {
  const current = STEP_OF_STATUS[status]
  if (current === undefined) return null
  return (
    <ol className="flex items-start w-full pt-2" aria-label="Order progress">
      {TRACKING_STEPS.map(({ label, icon: Icon }, i) => {
        const done = i <= current
        return (
          <li
            key={label}
            aria-current={i === current ? 'step' : undefined}
            className="relative flex-1 flex flex-col items-center"
          >
            {i > 0 && (
              <span
                aria-hidden="true"
                className={`absolute top-[15px] right-1/2 w-full h-[2px] ${done ? 'bg-[#B88A3B]' : 'bg-[#E6DAC4]'}`}
              />
            )}
            <span
              className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center border-2 ${
                done
                  ? 'bg-[#5E121B] border-[#5E121B] text-[#FAF6EE]'
                  : 'bg-[#FAF6EE] border-[#D9C7A8] text-[#7A5C38]'
              }`}
            >
              <Icon className="h-4 w-4" />
            </span>
            <span className={`text-xs mt-1 ${done ? 'font-semibold text-[#5E121B]' : 'text-[#7A5C38]'}`}>
              {label}
              <span className="sr-only">{done ? ' (done)' : ' (not yet)'}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function Spinner({ label }: { label: string }) {
  return (
    <Card className="border-[#E6DAC4] bg-white">
      <CardContent className="p-10 text-center" role="status">
        <div className="w-8 h-8 rounded-full border-3 border-[#5E121B] border-t-transparent animate-spin mx-auto" />
        <p className="text-xs text-[#7A5C38] mt-3">{label}</p>
      </CardContent>
    </Card>
  )
}

const inputClass = 'mt-1 h-11 text-base sm:text-sm border-[#CDB98F]'

function LabeledInput({ id, label, ...input }: React.ComponentProps<typeof Input> & { id: string; label: string }) {
  return (
    <div>
      <Label htmlFor={id} className="text-xs font-medium text-[#7A5C38]">
        {label}
      </Label>
      <Input {...input} id={id} className={inputClass} />
    </div>
  )
}

function DialogError({ children }: { children: string | null }) {
  return (
    <div role="alert">
      {children && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{children}</p>
      )}
    </div>
  )
}

// ====== MAIN DASHBOARD ======

function DashboardContent() {
  const { toast } = useToast()
  const router = useRouter()
  const {
    wishlistItems,
    wishlistLoading,
    catalogProducts,
    addToCart,
    removeWishlistItem,
  } = useClientState()

  const [session, setSession] = useState<Session | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [activeSection, setActiveSection] = useState<DashboardSection>('orders')
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null)
  const [accountLoading, setAccountLoading] = useState(true)
  const [accountError, setAccountError] = useState<string | null>(null)

  const panelRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get('tab')
    if (tab === 'orders' || tab === 'wishlist' || tab === 'addresses' || tab === 'settings') {
      queueMicrotask(() => setActiveSection(tab))
    }
  }, [])

  // Keeps the tab in the URL, so reloading or going back returns to it, and
  // moves to the panel, which on a phone is below the fold.
  const openSection = useCallback((section: DashboardSection) => {
    setActiveSection(section)
    const url = new URL(window.location.href)
    url.searchParams.set('tab', section)
    window.history.replaceState(window.history.state, '', url)
    requestAnimationFrame(() => {
      panelRef.current?.focus({ preventScroll: true })
      if (window.innerWidth < 1024) panelRef.current?.scrollIntoView({ block: 'start' })
    })
  }, [])

  const [trackingDialog, setTrackingDialog] = useState<{
    orderId: string
    loading: boolean
    error?: string
    currentStatus?: string
    courier?: string
    awb?: string
    activities?: Array<{ date: string; time?: string; location?: string; status: string; remark?: string }>
  } | null>(null)

  // Real Orders
  const [storedOrders, setStoredOrders] = useState<StoredOrder[]>([])
  const [ordersLoading, setOrdersLoading] = useState(true)
  const [ordersError, setOrdersError] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)

  // Real Addresses & Profile & Settings (persisted via /api/account)
  const [addresses, setAddresses] = useState<Address[]>([])
  const [addressDialogOpen, setAddressDialogOpen] = useState(false)
  const [editingAddress, setEditingAddress] = useState<Address | null>(null)
  const [addressDraft, setAddressDraft] = useState(EMPTY_ADDRESS)
  const [addressError, setAddressError] = useState<string | null>(null)
  const [addressSaving, setAddressSaving] = useState(false)
  const [addressToDelete, setAddressToDelete] = useState<Address | null>(null)

  const [profileForm, setProfileForm] = useState({
    name: '',
    email: '',
    phone: '',
    memberSince: '',
  })
  const [notifSettings, setNotifSettings] = useState<NotificationSettings>(DEFAULT_NOTIFICATIONS)
  const [settingsSaving, setSettingsSaving] = useState(false)
  const [savedEmail, setSavedEmail] = useState('')
  const [emailPassword, setEmailPassword] = useState('')
  const [passwordForm, setPasswordForm] = useState({ current: '', newPass: '', confirm: '' })
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false)
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [deleteAccountDialogOpen, setDeleteAccountDialogOpen] = useState(false)
  const [deletingAccount, setDeletingAccount] = useState(false)
  const [cancelOrderId, setCancelOrderId] = useState<string | null>(null)
  const [accessDeniedNotice, setAccessDeniedNotice] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    if (params.get('access') === 'denied') {
      queueMicrotask(() => setAccessDeniedNotice(true))
    }
  }, [])

  // Auth Guard
  useEffect(() => {
    ensureAdminSeed()
    const refresh = () => {
      const s = getSession()
      setSession(s)
      setAuthChecked(true)
      if (!s) {
        router.replace('/login?next=/dashboard')
      } else if (s.role === 'admin') {
        router.replace('/admin')
      }
    }
    refresh()
    return subscribeAuth(refresh)
  }, [router])

  // Load the account once per signed-in customer. Depending on the session
  // object would reload, and overwrite the form, after every save.
  const customer = session?.role === 'customer' ? session.email : null
  useEffect(() => {
    if (!customer) return
    let active = true
    const showSessionOnly = (error: string) => {
      const current = getSession()
      setProfileForm({ name: current?.name ?? '', email: current?.email ?? '', phone: '', memberSince: '' })
      setSavedEmail(current?.email ?? '')
      setAccountError(error)
    }
    void (async () => {
      setAccountLoading(true)
      setAccountError(null)
      try {
        const res = await fetch('/api/account', { headers: await authHeaders() })
        const data = (await res.json()) as {
          ok?: boolean
          error?: string
          profile?: {
            name: string
            email: string
            phone: string
            createdAt?: string
            addresses: Address[]
            notifications: NotificationSettings
          }
        }
        if (!active) return
        if (res.status === 401) {
          expireSession() // the auth guard then goes to sign-in
          return
        }
        if (!res.ok || !data.ok || !data.profile) {
          showSessionOnly(data.error || 'Could not load saved account details.')
          return
        }
        setProfileForm({
          name: data.profile.name,
          email: data.profile.email,
          phone: data.profile.phone,
          memberSince: formatMemberSince(data.profile.createdAt),
        })
        setSavedEmail(data.profile.email)
        setAddresses(Array.isArray(data.profile.addresses) ? data.profile.addresses : [])
        setNotifSettings({
          ...DEFAULT_NOTIFICATIONS,
          ...(data.profile.notifications ?? {}),
        })
      } catch {
        if (active) showSessionOnly('Could not load saved account details. Check your connection and reload.')
      } finally {
        if (active) setAccountLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [customer])

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true)
    setOrdersError(null)
    const result = await fetchMyOrdersResult()
    if (result.ok) setStoredOrders(result.orders)
    else setOrdersError(result.error || 'Could not load your orders.')
    setOrdersLoading(false)
  }, [])

  useEffect(() => {
    if (customer) queueMicrotask(() => void loadOrders())
  }, [customer, loadOrders])

  // Synchronized Wishlist hydrated against live catalog
  const hydratedWishlist = useMemo(() => {
    const byId = new Map(
      catalogProducts.map((p, idx) => [p.id, resolveProductDetails(p, idx)]),
    )
    return wishlistItems.map((entry) => {
      const live = byId.get(entry.id)
      return {
        id: entry.id,
        name: live?.name || entry.name,
        category: live?.parentCategory || entry.category || 'Agarbathis',
        subcategory: live?.subcategory || '',
        price: live?.price || entry.price,
        originalPrice: live?.originalPrice ?? live?.price ?? entry.price,
        image: live?.image || entry.image,
        inStock: live ? live.inStock : false,
      }
    })
  }, [catalogProducts, wishlistItems])

  const handleLogout = useCallback(() => {
    void authLogout()
    router.replace('/')
  }, [router])

  const openTracking = useCallback(async (orderId: string) => {
    setTrackingDialog({ orderId, loading: true })
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/tracking`, {
        headers: await authHeaders(),
      })
      const data = await res.json().catch(() => ({}))
      if (!data.ok) throw new Error(data.error || 'Tracking unavailable.')
      setTrackingDialog({
        orderId,
        loading: false,
        currentStatus: data.tracking?.currentStatus,
        courier: data.tracking?.courier,
        awb: data.tracking?.awb,
        activities: data.tracking?.activities ?? [],
      })
    } catch (e) {
      setTrackingDialog({ orderId, loading: false, error: (e as Error).message })
    }
  }, [])

  const handleToggleOrder = useCallback((orderId: string) => {
    setExpandedOrder((prev) => (prev === orderId ? null : orderId))
  }, [])

  const handleMoveToCart = useCallback(
    (item: { id: number; name: string; price: number; image: string; inStock: boolean }) => {
      if (!item.inStock) return
      const ok = addToCart({
        id: item.id,
        name: item.name,
        price: item.price,
        image: item.image,
      })
      if (ok) {
        removeWishlistItem(item.id)
      }
    },
    [addToCart, removeWishlistItem],
  )

  const handleConfirmCancel = useCallback(async () => {
    if (!cancelOrderId || cancelling) return
    setCancelling(true)
    const result = await cancelOrder(cancelOrderId)
    setCancelling(false)
    setCancelOrderId(null)
    if (result.ok) {
      toast({ title: 'Order cancelled', description: `Order #${cancelOrderId} has been cancelled.` })
    } else {
      toast({
        title: 'Order not cancelled',
        description: result.error || 'Could not cancel this order.',
        variant: 'destructive',
      })
    }
    // Either way the server knows best: a refund may be due, or the order may
    // have moved on while this page was open.
    void loadOrders()
  }, [cancelOrderId, cancelling, loadOrders, toast])

  // Reorder at today's price and stock, and say what could not be added.
  const handleReorder = useCallback(
    (order: StoredOrder) => {
      const added: string[] = []
      const skipped: string[] = []
      for (const line of order.items) {
        const product = catalogProducts.find((p) => p.id === line.id)
        const live = product && isProductVisible(product) ? resolveProductDetails(product) : null
        const ok =
          live?.inStock &&
          addToCart(
            { id: live.id, name: live.name, price: live.price, image: live.image },
            true,
            Math.min(line.quantity, live.stock),
          )
        ;(ok ? added : skipped).push(line.name)
      }
      if (added.length > 0) {
        toast({
          title: 'Added to cart',
          description:
            `${added.length} ${added.length === 1 ? 'product' : 'products'} added at current prices.` +
            (skipped.length > 0 ? ` Not available now: ${skipped.join(', ')}.` : ''),
        })
      } else {
        toast({
          title: 'Nothing added',
          description: 'The products in this order are not available right now.',
          variant: 'destructive',
        })
      }
    },
    [addToCart, catalogProducts, toast],
  )

  // ====== PERSIST ADDRESSES & SETTINGS TO /api/account ======

  const persistAccountPatch = useCallback(
    async (payload: {
      profile?: { name: string; email: string; phone: string }
      addresses?: Address[]
      notifications?: NotificationSettings
      currentPassword?: string
    }) => {
      const res = await fetch('/api/account', {
        method: 'PUT',
        headers: await authHeaders(),
        body: JSON.stringify(payload),
      })
      const data = (await res.json()) as {
        ok?: boolean
        error?: string
        profile?: {
          name: string
          email: string
          phone: string
          createdAt?: string
          addresses: Address[]
          notifications: NotificationSettings
        }
        session?: Session
      }
      if (res.status === 401) expireSession()
      if (!res.ok || !data.ok || !data.profile) {
        throw new Error(data.error || 'Could not save account changes.')
      }
      // Only what was saved: other forms may hold unsaved edits.
      if (payload.addresses) setAddresses(data.profile.addresses)
      if (payload.notifications) setNotifSettings(data.profile.notifications)
      if (payload.profile) {
        setProfileForm({
          name: data.profile.name,
          email: data.profile.email,
          phone: data.profile.phone,
          memberSince: formatMemberSince(data.profile.createdAt),
        })
        setSavedEmail(data.profile.email)
        if (data.session) updateSession(data.session)
      }
    },
    [],
  )

  const handleOpenAddressDialog = useCallback(
    (addr?: Address) => {
      setAddressError(null)
      if (addr) {
        setEditingAddress(addr)
        setAddressDraft({
          label: addr.label,
          name: addr.name,
          line1: addr.line1,
          ...cityAndState(addr),
          pincode: addr.pincode,
          phone: addr.phone,
        })
      } else {
        setEditingAddress(null)
        setAddressDraft({ ...EMPTY_ADDRESS, name: profileForm.name, phone: profileForm.phone })
      }
      setAddressDialogOpen(true)
    },
    [profileForm.name, profileForm.phone],
  )

  const handleSaveAddress = useCallback(async () => {
    const label = addressDraft.label.trim()
    const name = addressDraft.name.trim()
    const line1 = addressDraft.line1.trim()
    const city = addressDraft.city.trim()
    const state = addressDraft.state.trim()
    const pincode = addressDraft.pincode.trim()
    const phone = addressDraft.phone.trim()

    if (!label || !name || !line1 || !city || !state || !pincode || !phone) {
      setAddressError('Please fill in every field.')
      return
    }
    if (!/^[1-9]\d{5}$/.test(pincode)) {
      setAddressError('Enter a valid 6-digit PIN code.')
      return
    }
    if (phone.replace(/\D/g, '').length < 10) {
      setAddressError('Enter a valid 10-digit phone number.')
      return
    }
    setAddressError(null)
    const line2 = `${city}, ${state}`

    const nextAddresses = editingAddress
      ? addresses.map((a) =>
          a.id === editingAddress.id ? { ...a, label, name, line1, line2, city, state, pincode, phone } : a,
        )
      : [
          ...addresses,
          {
            id: Date.now(),
            label,
            name,
            line1,
            line2,
            city,
            state,
            pincode,
            phone,
            isDefault: addresses.length === 0,
          },
        ]

    setAddressSaving(true)
    try {
      await persistAccountPatch({ addresses: nextAddresses })
      setAddressDialogOpen(false)
      toast({
        title: editingAddress ? 'Address Updated' : 'Address Saved',
        description: `${label} address has been saved to your account.`,
      })
    } catch (e) {
      setAddressError((e as Error).message)
    } finally {
      setAddressSaving(false)
    }
  }, [addressDraft, addresses, editingAddress, persistAccountPatch, toast])

  const handleDeleteAddress = useCallback(
    async (id: number) => {
      const target = addresses.find((a) => a.id === id)
      const nextAddresses = addresses.filter((a) => a.id !== id)
      if (nextAddresses.length > 0 && !nextAddresses.some((a) => a.isDefault)) {
        nextAddresses[0] = { ...nextAddresses[0], isDefault: true }
      }
      try {
        await persistAccountPatch({ addresses: nextAddresses })
        toast({
          title: 'Address Deleted',
          description: `${target?.label || 'Address'} has been removed.`,
        })
      } catch (e) {
        toast({
          title: 'Delete Failed',
          description: (e as Error).message,
          variant: 'destructive',
        })
      }
    },
    [addresses, persistAccountPatch, toast],
  )

  const handleSetDefaultAddress = useCallback(
    async (id: number) => {
      const nextAddresses = addresses.map((a) => ({ ...a, isDefault: a.id === id }))
      try {
        await persistAccountPatch({ addresses: nextAddresses })
        toast({
          title: 'Default Address Updated',
          description: 'Your default delivery address has been updated.',
        })
      } catch (e) {
        toast({
          title: 'Update Failed',
          description: (e as Error).message,
          variant: 'destructive',
        })
      }
    },
    [addresses, persistAccountPatch, toast],
  )

  const emailChanged = profileForm.email.trim().toLowerCase() !== savedEmail

  const saveSettings = useCallback(async (what: 'profile' | 'notifications') => {
    setSettingsSaving(true)
    try {
      await persistAccountPatch(
        what === 'notifications'
          ? { notifications: notifSettings }
          : {
              profile: {
                name: profileForm.name.trim(),
                email: profileForm.email.trim(),
                phone: profileForm.phone.trim(),
              },
              ...(emailChanged ? { currentPassword: emailPassword } : {}),
            },
      )
      if (what === 'profile') setEmailPassword('')
      toast({ title: what === 'profile' ? 'Profile saved' : 'Preferences saved' })
    } catch (e) {
      toast({
        title: 'Update Failed',
        description: (e as Error).message,
        variant: 'destructive',
      })
    } finally {
      setSettingsSaving(false)
    }
  }, [emailChanged, emailPassword, notifSettings, persistAccountPatch, profileForm, toast])

  const handlePasswordChange = async () => {
    const curPass = passwordForm.current
    const newPass = passwordForm.newPass
    const confirm = passwordForm.confirm
    if (!curPass || !newPass || !confirm) {
      setPasswordError('Please fill in all password fields.')
      return
    }
    if (newPass.length < 8 || !/[a-zA-Z]/.test(newPass) || !/[0-9]/.test(newPass)) {
      setPasswordError('The new password needs at least 8 characters with letters and numbers.')
      return
    }
    if (newPass !== confirm) {
      setPasswordError('New password and confirmation do not match.')
      return
    }
    setPasswordError(null)
    setPasswordSaving(true)
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({ currentPassword: curPass, newPassword: newPass }),
      })
      const data = (await res.json()) as { ok: boolean; error?: string }
      if (!res.ok || !data.ok) {
        setPasswordError(data.error || 'Could not update the password.')
        return
      }
      setPasswordDialogOpen(false)
      setPasswordForm({ current: '', newPass: '', confirm: '' })
      toast({
        title: 'Password Updated',
        description: 'Please sign in again with your new password.',
      })
      void authLogout()
      router.replace('/login?next=/dashboard')
    } catch {
      setPasswordError('Could not reach the server. Please try again.')
    } finally {
      setPasswordSaving(false)
    }
  }

  const handleDeleteAccount = async () => {
    if (!deletePassword) {
      setDeleteError('Enter your password to confirm.')
      return
    }
    setDeletingAccount(true)
    setDeleteError(null)
    try {
      const res = await fetch('/api/account', {
        method: 'DELETE',
        headers: await authHeaders(),
        body: JSON.stringify({ password: deletePassword }),
      })
      const data = (await res.json()) as { ok?: boolean; error?: string }
      if (!res.ok || !data.ok) {
        setDeleteError(data.error || 'Could not delete your account.')
        return
      }
      setDeleteAccountDialogOpen(false)
      void authLogout()
      toast({ title: 'Account deleted', description: 'Your account has been permanently removed.' })
      router.replace('/')
    } catch {
      setDeleteError('Could not reach the server. Please try again.')
    } finally {
      setDeletingAccount(false)
    }
  }

  // ====== SECTION RENDERERS ======

  const renderOrders = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-[#5E121B] flex items-center gap-2">
          <ShoppingBag className="h-5 w-5 text-[#B88A3B]" />
          <span>My Orders</span>
        </h2>
        <span className="text-xs font-medium text-[#7A5C38] tabular-nums">
          {!ordersLoading && !ordersError && `${storedOrders.length} ${storedOrders.length === 1 ? 'order' : 'orders'}`}
        </span>
      </div>

      {ordersLoading && storedOrders.length === 0 ? (
        <Spinner label="Loading your orders…" />
      ) : ordersError ? (
        <Card className="border-red-200 bg-white">
          <CardContent className="p-8 text-center space-y-3" role="alert">
            <AlertCircle className="h-8 w-8 text-red-600 mx-auto" />
            <p className="text-sm text-[#3D0D14]">{ordersError}</p>
            <Button
              variant="outline"
              onClick={() => void loadOrders()}
              className="h-11 border-[#CDB98F] text-[#5E121B] hover:bg-[#FAF6EE]"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : storedOrders.length === 0 ? (
        <Card className="border-[#E6DAC4] bg-white">
          <CardContent className="p-10 text-center space-y-3">
            <Package className="h-10 w-10 text-[#B88A3B]/70 mx-auto" />
            <h3 className="text-lg font-semibold text-[#3D0D14]">No orders yet</h3>
            <p className="text-sm text-[#7A5C38] max-w-md mx-auto">
              Your orders will appear here after your first purchase.
            </p>
            <Link href="/collection">
              <Button className="bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] mt-2">
                <ShoppingBag className="h-4 w-4 mr-2" />
                Start Shopping
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {storedOrders.map((order) => (
            <Card key={order.id} className="border-[#E6DAC4] bg-white overflow-hidden py-0">
              <CardContent className="p-4 sm:p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5 mb-1">
                      <span className="font-semibold text-[#5E121B] text-sm">#{order.id}</span>
                      <StatusBadge status={order.status} />
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#7A5C38]">
                      <span className="flex items-center gap-1">
                        <CalendarDays className="h-3.5 w-3.5" />
                        {order.date}
                      </span>
                      <span className="flex items-center gap-1">
                        <Package className="h-3.5 w-3.5" />
                        {order.items.reduce((n, item) => n + item.quantity, 0)}{' '}
                        {order.items.reduce((n, item) => n + item.quantity, 0) === 1 ? 'item' : 'items'}
                      </span>
                      <span className="font-semibold text-[#5E121B] tabular-nums">
                        ₹{order.total.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {order.status === 'Pending Payment' && (
                      <Link
                        href="/checkout"
                        className="inline-flex h-10 items-center rounded-md bg-[#5E121B] px-3 text-xs font-semibold text-[#FAF6EE] hover:bg-[#450B12]"
                      >
                        Pay now
                      </Link>
                    )}
                    {canCustomerCancel(order.status) && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-10 text-xs border-red-200 text-red-700 hover:bg-red-50"
                        onClick={() => setCancelOrderId(order.id)}
                      >
                        <XCircle className="h-3.5 w-3.5 mr-1" />
                        Cancel order
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-10 text-xs border-[#E6DAC4] text-[#5E121B] hover:bg-[#FAF6EE]"
                      aria-expanded={expandedOrder === order.id}
                      onClick={() => handleToggleOrder(order.id)}
                    >
                      <Eye className="h-3.5 w-3.5 mr-1" />
                      Details
                      {expandedOrder === order.id ? (
                        <ChevronUp className="h-3.5 w-3.5 ml-1" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 ml-1" />
                      )}
                    </Button>
                  </div>
                </div>

                {paymentNote(order) && (
                  <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    {paymentNote(order)}
                  </p>
                )}

                {expandedOrder === order.id && (
                  <div className="mt-4 pt-4 border-t border-[#E6DAC4] space-y-4">
                    {(order.customer || order.shipment) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {order.customer && (
                          <div className="p-3 rounded-lg bg-[#FAF6EE] border border-[#E6DAC4]">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9E6822] mb-1 flex items-center gap-1">
                              <User className="w-3 h-3" /> Customer
                            </p>
                            <p className="text-sm font-semibold text-[#3D0D14]">{order.customer.name}</p>
                            <p className="text-xs text-[#7A5C38] flex items-center gap-1 mt-0.5 break-all">
                              <Mail className="w-3 h-3 shrink-0" /> {order.customer.email}
                            </p>
                            <p className="text-xs text-[#7A5C38] flex items-center gap-1 mt-0.5">
                              <Phone className="w-3 h-3" /> {order.customer.phone}
                            </p>
                          </div>
                        )}
                        {order.shipment && (
                          <div className="p-3 rounded-lg bg-[#FAF6EE] border border-[#E6DAC4]">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9E6822] mb-1 flex items-center gap-1">
                              <Truck className="w-3 h-3" /> Delivery Address
                            </p>
                            <p className="text-sm text-[#3D0D14]">{order.shipment.address}</p>
                            <p className="text-xs text-[#7A5C38] mt-0.5">
                              {order.shipment.city}, {order.shipment.state} — {order.shipment.pincode}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="space-y-2.5">
                      {order.items.map((item, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-3 bg-[#FAF6EE] border border-[#E6DAC4] rounded-lg p-2.5"
                        >
                          <div className="relative w-12 h-12 rounded-md bg-white border border-[#E6DAC4] flex-shrink-0 overflow-hidden">
                            <ProductImage
                              src={item.image}
                              alt={item.name}
                              sizes="48px"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-[#2D1410] line-clamp-2">{item.name}</p>
                            <p className="text-xs text-[#7A5C38] tabular-nums">
                              Qty: {item.quantity} × ₹{item.price.toLocaleString('en-IN')}
                            </p>
                          </div>
                          <span className="text-sm font-semibold text-[#5E121B] tabular-nums">
                            ₹{(item.quantity * item.price).toLocaleString('en-IN')}
                          </span>
                        </div>
                      ))}
                    </div>

                    <dl className="space-y-1 px-1 text-sm text-[#5A3A1E] tabular-nums">
                      {order.subtotal !== undefined && order.subtotal !== order.total && (
                        <div className="flex justify-between">
                          <dt>Subtotal</dt>
                          <dd>₹{order.subtotal.toLocaleString('en-IN')}</dd>
                        </div>
                      )}
                      {(order.discountAmount ?? 0) > 0 && (
                        <div className="flex justify-between text-emerald-800">
                          <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</dt>
                          <dd>−₹{order.discountAmount?.toLocaleString('en-IN')}</dd>
                        </div>
                      )}
                      {(order.shippingFee ?? 0) > 0 && (
                        <div className="flex justify-between">
                          <dt>Delivery</dt>
                          <dd>₹{order.shippingFee?.toLocaleString('en-IN')}</dd>
                        </div>
                      )}
                      <div className="flex justify-between font-bold text-[#5E121B]">
                        <dt>Total</dt>
                        <dd>₹{order.total.toLocaleString('en-IN')}</dd>
                      </div>
                    </dl>

                    <OrderTrackingSteps status={order.status} />

                    {(order.status === 'Shipped' || order.status === 'Delivered') && (
                      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#FAF6EE] border border-[#E6DAC4]">
                        <Truck className="h-3.5 w-3.5 text-[#9E6822] shrink-0" />
                        <span className="min-w-0 text-xs text-[#5E121B] break-words">
                          {[order.shipping?.courierName || 'Shipment', order.shipping?.awbCode && `AWB ${order.shipping.awbCode}`]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void openTracking(order.id)}
                          className="ml-auto h-10 px-4 text-xs border-[#E6DAC4] text-[#5E121B]"
                        >
                          Track
                        </Button>
                      </div>
                    )}

                    <div className="flex flex-wrap justify-end gap-2 pt-2">
                      {isPaid(order) && (
                        <>
                          <Link
                            href={`/invoice/${encodeURIComponent(order.id)}`}
                            className="inline-flex items-center justify-center gap-1.5 text-xs h-10 px-3 rounded-md border border-[#E6DAC4] text-[#5E121B] hover:bg-[#FAF6EE]"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            View Invoice
                          </Link>
                          <Link
                            href={`/invoice/${encodeURIComponent(order.id)}?download=1`}
                            className="inline-flex items-center justify-center gap-1.5 text-xs h-10 px-3 rounded-md border border-[#B88A3B]/50 bg-[#FAF6EE] text-[#5E121B] hover:bg-[#EFE4D2]"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download Invoice
                          </Link>
                        </>
                      )}
                      <Button
                        size="sm"
                        onClick={() => handleReorder(order)}
                        className="text-xs h-10 px-4 bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE]"
                      >
                        <ShoppingBag className="h-3.5 w-3.5 mr-1.5" />
                        Reorder
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )

  const renderWishlist = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-[#5E121B] flex items-center gap-2">
          <Heart className="h-5 w-5 text-[#B88A3B]" />
          <span>My Wishlist</span>
        </h2>
        <span className="text-xs font-medium text-[#7A5C38] tabular-nums">
          {hydratedWishlist.length} {hydratedWishlist.length === 1 ? 'item' : 'items'}
        </span>
      </div>

      {wishlistLoading && hydratedWishlist.length === 0 ? (
        <Spinner label="Loading your wishlist…" />
      ) : hydratedWishlist.length === 0 ? (
        <Card className="border-[#E6DAC4] bg-white">
          <CardContent className="p-10 text-center space-y-3">
            <Heart className="h-10 w-10 text-[#B88A3B]/70 mx-auto" />
            <h3 className="text-lg font-semibold text-[#3D0D14]">Your wishlist is empty</h3>
            <p className="text-sm text-[#7A5C38] max-w-md mx-auto">
              Save your favourite fragrances here.
            </p>
            <Link href="/collection">
              <Button className="bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] mt-2">
                <ShoppingBag className="h-4 w-4 mr-2" />
                Explore Products
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {hydratedWishlist.map((item) => (
            <Card
              key={item.id}
              className="border-[#E6DAC4] bg-white overflow-hidden p-0 gap-0 flex flex-col justify-between"
            >
              <div>
                <Link
                  href={`/products/${item.id}`}
                  className="block relative aspect-square w-full bg-[#F5EFE4] border-b border-[#E6DAC4] overflow-hidden"
                >
                  <ProductImage
                    src={item.image}
                    alt={item.name}
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  />
                </Link>
                <div className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-medium uppercase tracking-wider text-[#7A5C38]">
                      {item.category}
                      {item.subcategory ? ` · ${item.subcategory}` : ''}
                    </span>
                    <span
                      className={`font-semibold ${
                        item.inStock ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {item.inStock ? 'In Stock' : 'Out of Stock'}
                    </span>
                  </div>
                  <Link href={`/products/${item.id}`} className="block">
                    <h3 className="font-semibold text-sm text-[#2D1410] line-clamp-2 hover:text-[#5E121B]">
                      {item.name}
                    </h3>
                  </Link>
                  <div className="flex items-baseline gap-2">
                    <p className="text-base font-bold text-[#5E121B] tabular-nums">₹{item.price}</p>
                    {item.originalPrice > item.price && (
                      <span className="text-xs text-[#7A5C38] line-through tabular-nums">₹{item.originalPrice}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-4 pt-0 flex gap-2">
                <Button
                  size="sm"
                  className="flex-1 text-xs h-11 bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] disabled:opacity-50"
                  disabled={!item.inStock}
                  onClick={() => handleMoveToCart(item)}
                >
                  <ShoppingBag className="h-3.5 w-3.5 mr-1.5" />
                  {item.inStock ? 'Move to Cart' : 'Out of Stock'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  title={`Remove ${item.name} from wishlist`}
                  aria-label={`Remove ${item.name} from wishlist`}
                  className="text-xs h-11 border-red-200 text-red-700 hover:bg-red-50 px-3 gap-1.5 font-semibold"
                  onClick={() => removeWishlistItem(item.id)}
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Remove</span>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )

  const renderAddresses = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-[#5E121B] flex items-center gap-2">
          <MapPin className="h-5 w-5 text-[#B88A3B]" />
          <span>My Addresses</span>
        </h2>
        <Button
          size="sm"
          className="h-10 text-xs bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE]"
          disabled={accountLoading || accountError !== null}
          onClick={() => handleOpenAddressDialog()}
        >
          <Plus className="h-3.5 w-3.5 mr-1" />
          Add New Address
        </Button>
      </div>

      {accountLoading ? (
        <Spinner label="Loading your addresses…" />
      ) : accountError ? null : addresses.length === 0 ? (
        <Card className="border-[#E6DAC4] bg-white">
          <CardContent className="p-10 text-center space-y-2">
            <MapPin className="h-10 w-10 text-[#B88A3B]/70 mx-auto" />
            <h3 className="text-lg font-semibold text-[#3D0D14]">No saved addresses</h3>
            <p className="text-sm text-[#7A5C38]">Addresses you add are kept in your account.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {addresses.map((addr) => (
            <Card
              key={addr.id}
              className={`border-[#E6DAC4] bg-white relative flex flex-col justify-between ${
                addr.isDefault ? 'ring-1 ring-[#B88A3B]' : ''
              }`}
            >
              <CardContent className="p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {addr.label.toLowerCase() === 'home' ? (
                      <Home className="h-4 w-4 text-[#B88A3B]" />
                    ) : (
                      <MapPin className="h-4 w-4 text-[#B88A3B]" />
                    )}
                    <span className="font-semibold text-sm text-[#3D0D14]">{addr.label}</span>
                    {addr.isDefault && (
                      <Badge className="bg-[#FAF6EE] text-[#9E6822] border-[#D9C7A8] text-[10px] px-1.5">
                        Default
                      </Badge>
                    )}
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      title={`Edit ${addr.label}`}
                      aria-label={`Edit ${addr.label}`}
                      className="h-10 px-2.5 text-xs font-semibold text-[#7A5C38] hover:text-[#5E121B] gap-1"
                      onClick={() => handleOpenAddressDialog(addr)}
                    >
                      <Edit3 className="h-3.5 w-3.5 shrink-0" />
                      <span>Edit</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      title={`Remove ${addr.label}`}
                      aria-label={`Delete ${addr.label}`}
                      className="h-10 px-2.5 text-xs font-semibold text-[#7A5C38] hover:text-red-600 gap-1"
                      onClick={() => setAddressToDelete(addr)}
                    >
                      <Trash2 className="h-3.5 w-3.5 shrink-0" />
                      <span>Remove</span>
                    </Button>
                  </div>
                </div>

                <div className="text-sm text-[#5A3A1E] space-y-0.5">
                  <p className="font-medium text-[#2D1410]">{addr.name}</p>
                  <p className="break-words">{addr.line1}</p>
                  {addr.line2 && <p>{addr.line2}</p>}
                  <p className="tabular-nums">Pincode: {addr.pincode}</p>
                  <p className="flex items-center gap-1.5 pt-1 text-xs text-[#7A5C38]">
                    <Phone className="h-3 w-3" />
                    {addr.phone}
                  </p>
                </div>

                {!addr.isDefault && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full h-10 mt-2 text-xs border-[#E6DAC4] text-[#5E121B] hover:bg-[#FAF6EE]"
                    onClick={() => void handleSetDefaultAddress(addr.id)}
                  >
                    Set as Default
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )

  const renderSettings = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-[#5E121B] flex items-center gap-2">
          <Settings className="h-5 w-5 text-[#B88A3B]" />
          <span>Account Settings</span>
        </h2>
        <Button
          variant="outline"
          size="sm"
          onClick={handleLogout}
          className="border-[#E6DAC4] text-[#5E121B] hover:bg-[#FAF6EE] text-xs"
        >
          <LogOut className="h-3.5 w-3.5 mr-1.5" />
          Sign Out
        </Button>
      </div>

      {/* Profile Form */}
      <Card className="border-[#E6DAC4] bg-white">
        <CardHeader>
          <CardTitle role="heading" aria-level={3} className="text-base font-semibold text-[#5E121B] flex items-center gap-2">
            <User className="h-4 w-4 text-[#B88A3B]" />
            Profile Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void saveSettings('profile')
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <LabeledInput
                id="profile-name"
                label="Full name"
                autoComplete="name"
                required
                minLength={2}
                value={profileForm.name}
                onChange={(e) => setProfileForm((prev) => ({ ...prev, name: e.target.value }))}
              />
              <LabeledInput
                id="profile-phone"
                label="Phone"
                type="tel"
                autoComplete="tel"
                value={profileForm.phone}
                onChange={(e) => setProfileForm((prev) => ({ ...prev, phone: e.target.value }))}
              />
              <LabeledInput
                id="profile-email"
                label="Email address (used to sign in)"
                type="email"
                autoComplete="email"
                required
                value={profileForm.email}
                onChange={(e) => setProfileForm((prev) => ({ ...prev, email: e.target.value }))}
              />
              {emailChanged && !accountLoading && (
                <LabeledInput
                  id="profile-email-password"
                  label="Current password, to change your email"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={emailPassword}
                  onChange={(e) => setEmailPassword(e.target.value)}
                />
              )}
            </div>
            {profileForm.memberSince && (
              <p className="text-xs text-[#7A5C38]">Customer since {profileForm.memberSince}</p>
            )}
            <Button
              type="submit"
              className="h-11 bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE]"
              disabled={settingsSaving || accountLoading || accountError !== null}
            >
              <Save className="h-4 w-4 mr-2" />
              {settingsSaving ? 'Saving…' : 'Save profile'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Password */}
      <Card className="border-[#E6DAC4] bg-white">
        <CardHeader>
          <CardTitle role="heading" aria-level={3} className="text-base font-semibold text-[#5E121B] flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#B88A3B]" />
            Password & Security
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-[#7A5C38]">
            Changing your password signs you out on every device.
          </p>
          <Button
            variant="outline"
            className="h-11 border-[#E6DAC4] text-[#5E121B] hover:bg-[#FAF6EE] shrink-0"
            onClick={() => {
              setPasswordError(null)
              setPasswordDialogOpen(true)
            }}
          >
            <Lock className="h-4 w-4 mr-2" />
            Change Password
          </Button>
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card className="border-[#E6DAC4] bg-white">
        <CardHeader>
          <CardTitle role="heading" aria-level={3} className="text-base font-semibold text-[#5E121B] flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#B88A3B]" />
            Notification Preferences
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-[#7A5C38]">
            Choose what the store may contact you about. Messages needed to handle an order, such as its
            confirmation, are always sent.
          </p>
          {(
            [
              {
                key: 'orderUpdates' as keyof NotificationSettings,
                label: 'Order Updates',
                desc: 'Progress of orders you have placed',
              },
              {
                key: 'promoOffers' as keyof NotificationSettings,
                label: 'Seasonal Offerings',
                desc: 'Festival collections and combos',
              },
              {
                key: 'priceDrop' as keyof NotificationSettings,
                label: 'Wishlist Alerts',
                desc: 'Changes to products you saved',
              },
              {
                key: 'newArrivals' as keyof NotificationSettings,
                label: 'New Fragrances',
                desc: 'Newly added products',
              },
            ]
          ).map((setting) => (
            <div
              key={setting.key}
              className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[#E6DAC4]"
            >
              <div>
                <p className="text-sm font-medium text-[#2D1410]">{setting.label}</p>
                <p className="text-xs text-[#7A5C38]">{setting.desc}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-label={setting.label}
                aria-checked={notifSettings[setting.key]}
                onClick={() =>
                  setNotifSettings((prev) => ({ ...prev, [setting.key]: !prev[setting.key] }))
                }
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer before:absolute before:-inset-2.5 ${
                  notifSettings[setting.key] ? 'bg-[#5E121B]' : 'bg-[#D9C7A8]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                    notifSettings[setting.key] ? 'translate-x-[22px]' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          ))}
          <Button
            variant="outline"
            className="h-11 border-[#E6DAC4] text-[#5E121B] hover:bg-[#FAF6EE]"
            onClick={() => void saveSettings('notifications')}
            disabled={settingsSaving || accountLoading || accountError !== null}
          >
            <Save className="h-4 w-4 mr-2" />
            Save preferences
          </Button>
        </CardContent>
      </Card>

      {/* Delete Account */}
      <Card className="border-red-200 bg-white">
        <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-semibold text-red-700 flex items-center gap-2 text-sm">
              <Shield className="h-4 w-4" />
              Delete Account
            </h3>
            <p className="text-xs text-[#7A5C38] mt-1">
              Permanently remove your account, saved addresses, cart and wishlist.
            </p>
          </div>
          <Button
            variant="outline"
            className="h-11 border-red-300 text-red-700 hover:bg-red-50 text-xs shrink-0"
            onClick={() => {
              setDeletePassword('')
              setDeleteError(null)
              setDeleteAccountDialogOpen(true)
            }}
          >
            Delete Account
          </Button>
        </CardContent>
      </Card>
    </div>
  )

  if (!authChecked || !customer || !session) {
    return (
      <div role="status" className="min-h-screen flex items-center justify-center bg-[#FAF6EE]">
        <div className="text-center">
          <div className="w-10 h-10 rounded-full border-4 border-[#5E121B] border-t-transparent animate-spin mx-auto mb-4" />
          <p className="text-sm text-[#5E121B]/70">Loading your account...</p>
        </div>
      </div>
    )
  }

  const displayName = profileForm.name || session.name
  const displayEmail = profileForm.email || session.email
  const initials = deriveInitials(displayName)

  const summaryCards: Array<{
    key: DashboardSection
    label: string
    count?: number
    hint: string
    icon: React.ComponentType<{ className?: string }>
  }> = [
    {
      key: 'orders',
      label: 'Total Orders',
      count: ordersLoading || ordersError ? undefined : storedOrders.length,
      hint: 'View order history and tracking',
      icon: ShoppingBag,
    },
    {
      key: 'wishlist',
      label: 'Wishlist Items',
      count: hydratedWishlist.length,
      hint: 'View your saved fragrances',
      icon: Heart,
    },
    {
      key: 'addresses',
      label: 'My Addresses',
      count: accountLoading || accountError ? undefined : addresses.length,
      hint: 'Manage delivery addresses',
      icon: MapPin,
    },
    {
      key: 'settings',
      label: 'Account Settings',
      hint: 'Manage personal information and security',
      icon: Settings,
    },
  ]

  return (
    <div className="min-h-screen bg-[#FAF6EE] flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8">
        {/* Customer Profile Header Card (Warm Champagne Ivory Band) */}
        <Card className="border-[#D9C7A8] bg-[#F4EBDC] shadow-sm overflow-hidden p-0">
          <div className="h-1.5 bg-gradient-to-r from-[#5E121B] via-[#B88A3B] to-[#5E121B]" />
          <CardContent className="p-5 sm:p-7">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-center gap-4 sm:gap-5 min-w-0">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 border-[#B88A3B]/80 bg-white shadow-xs flex items-center justify-center shrink-0">
                  <span className="text-xl sm:text-2xl font-bold text-[#5E121B]">{initials}</span>
                </div>
                <div className="min-w-0 space-y-1">
                  <h1 className="text-xl sm:text-2xl font-bold text-[#4B0F1A] truncate">
                    {displayName}
                  </h1>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#5A3A1E]">
                    <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                      <Mail className="h-3.5 w-3.5 text-[#9E6822] shrink-0" />
                      <span className="truncate">{displayEmail}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 shrink-0">
                      <Phone className="h-3.5 w-3.5 text-[#9E6822] shrink-0" />
                      <span>{profileForm.phone ? profileForm.phone : 'No mobile added'}</span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openSection('settings')}
                  className="border-[#B88A3B]/60 bg-white text-[#5E121B] hover:bg-[#FAF6EE] text-xs h-11 px-3.5 font-semibold"
                >
                  <Edit3 className="h-3.5 w-3.5 mr-1.5" />
                  Edit Profile
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleLogout}
                  className="border-[#D9C7A8] bg-white text-[#5E121B] hover:bg-[#5E121B] hover:text-[#FAF6EE] text-xs h-11 px-3.5 font-semibold transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5 mr-1.5" />
                  Sign Out
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {accessDeniedNotice && (
          <div className="rounded-xl bg-[#4B0F1A]/10 border border-[#5E121B]/25 px-4 py-3 text-xs text-[#4B0F1A] flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 font-medium">
              <Shield className="w-4 h-4 text-[#5E121B] shrink-0" />
              Administrator routes are restricted to authorized admin accounts.
            </span>
            <button
              type="button"
              onClick={() => setAccessDeniedNotice(false)}
              className="text-xs font-semibold text-[#5E121B] hover:underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {accountError && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>{accountError}</span>
          </div>
        )}

        {/* 4 Consistent Clickable Statistics Cards on Contrasting Parchment Panel */}
        <nav
          aria-label="Account sections"
          className="rounded-2xl bg-[#EFE4D2]/55 border border-[#E6DAC4] p-3.5 sm:p-4"
        >
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {summaryCards.map((card, idx) => {
              const active = activeSection === card.key
              const alternateSurface = idx % 2 === 0 ? 'bg-white' : 'bg-[#FBF7F0]'
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => openSection(card.key)}
                  aria-current={active ? 'true' : undefined}
                  className={`flex flex-col justify-between text-left rounded-2xl border p-3 sm:p-5 sm:min-h-[132px] transition-all cursor-pointer shadow-xs hover:shadow-md ${
                    active
                      ? 'bg-[#4B0F1A] text-[#FAF6EE] border-[#4B0F1A] shadow-md'
                      : `${alternateSurface} text-[#2D1410] border-[#E6DAC4] hover:border-[#B88A3B] hover:bg-white`
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                        active
                          ? 'bg-white/15 border-[#D4A853]/40 text-[#E5C16C]'
                          : 'bg-[#F4EBDC]/80 border-[#E6DAC4] text-[#5E121B]'
                      }`}
                    >
                      <card.icon className="h-5 w-5" />
                    </span>
                    {typeof card.count === 'number' ? (
                      <span
                        className={`text-2xl font-bold tabular-nums ${
                          active ? 'text-white' : 'text-[#5E121B]'
                        }`}
                      >
                        {card.count}
                      </span>
                    ) : card.key !== 'settings' ? null : (
                      <span
                        className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
                          active
                            ? 'bg-white/15 border-[#D4A853]/40 text-[#FAF6EE]'
                            : 'bg-[#F4EBDC]/80 border-[#E6DAC4] text-[#5E121B]'
                        }`}
                      >
                        Manage
                      </span>
                    )}
                  </div>
                  <div className="mt-2.5 sm:mt-3.5">
                    <p
                      className={`text-sm font-semibold ${
                        active ? 'text-[#FAF6EE]' : 'text-[#3D0D14]'
                      }`}
                    >
                      {card.label}
                    </p>
                    <p
                      className={`hidden sm:block text-xs mt-1 leading-snug ${
                        active ? 'text-[#FAF6EE]/80' : 'text-[#7A5C38]'
                      }`}
                    >
                      {card.hint}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        </nav>

        {/* Active Section Content Container (Contrasting Alternating Panel) */}
        <section
          ref={panelRef}
          tabIndex={-1}
          aria-label={summaryCards.find((card) => card.key === activeSection)?.label}
          className="scroll-mt-24 outline-none rounded-2xl bg-[#F4EBDC]/45 border border-[#E6DAC4] p-4 sm:p-6 shadow-xs"
        >
          {activeSection === 'orders' && renderOrders()}
          {activeSection === 'wishlist' && renderWishlist()}
          {activeSection === 'addresses' && renderAddresses()}
          {activeSection === 'settings' && renderSettings()}
        </section>
      </main>

      <Footer />

      {/* ====== DIALOGS ====== */}

      {/* Tracking Dialog */}
      <Dialog open={trackingDialog !== null} onOpenChange={(open) => { if (!open) setTrackingDialog(null) }}>
        <DialogContent className="bg-white border-[#E6DAC4] max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[#5E121B]">
              <Truck className="h-4 w-4 text-[#B88A3B]" /> Shipment Tracking
            </DialogTitle>
            <DialogDescription>
              Order #{trackingDialog?.orderId}
              {trackingDialog?.courier ? ` · ${trackingDialog.courier}` : ''}
              {trackingDialog?.awb ? ` · AWB ${trackingDialog.awb}` : ''}
            </DialogDescription>
          </DialogHeader>
          {trackingDialog?.loading ? (
            <div className="py-8 flex justify-center">
              <div className="w-8 h-8 rounded-full border-4 border-[#5E121B] border-t-transparent animate-spin" />
            </div>
          ) : trackingDialog?.error ? (
            <p role="alert" className="text-sm text-red-700 py-4">{trackingDialog.error}</p>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              <div className="px-3 py-2 rounded-lg bg-[#5E121B] text-[#FAF6EE] text-sm font-semibold">
                Current status: {trackingDialog?.currentStatus || '—'}
              </div>
              {(trackingDialog?.activities ?? []).length === 0 ? (
                <p className="text-xs text-[#7A5C38] py-2">
                  There are no courier updates to show for this shipment.
                </p>
              ) : (
                <ol className="relative border-l-2 border-[#E6DAC4] ml-2 space-y-4">
                  {(trackingDialog?.activities ?? []).map((a, i) => (
                    <li key={i} className="ml-4">
                      <span className="absolute -left-[7px] w-3 h-3 rounded-full bg-[#B88A3B] border-2 border-white" />
                      <p className="text-sm font-medium text-[#3D0D14]">{a.status}</p>
                      <p className="text-[11px] text-[#7A5C38]">
                        {[a.date, a.time].filter(Boolean).join(' ')}
                        {a.location ? ` · ${a.location}` : ''}
                      </p>
                      {a.remark && <p className="text-[11px] text-[#7A5C38] italic">{a.remark}</p>}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Address Dialog */}
      <Dialog open={addressDialogOpen} onOpenChange={setAddressDialogOpen}>
        <DialogContent className="bg-white border-[#E6DAC4]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[#5E121B]">
              <MapPin className="h-5 w-5 text-[#B88A3B]" />
              {editingAddress ? 'Edit Address' : 'Add New Address'}
            </DialogTitle>
            <DialogDescription>
              {editingAddress ? 'Update your delivery address below.' : 'Save a delivery address to your account.'}
            </DialogDescription>
          </DialogHeader>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              void handleSaveAddress()
            }}
          >
            <div className="space-y-4 py-2">
              <DialogError>{addressError}</DialogError>
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-4">
                {(
                  [
                    { key: 'label', label: 'Label', placeholder: 'Home, Office', maxLength: 40 },
                    { key: 'name', label: 'Recipient name', autoComplete: 'name', maxLength: 100 },
                    { key: 'line1', label: 'House no., street, landmark', autoComplete: 'street-address', maxLength: 200, wide: true },
                    { key: 'city', label: 'City', autoComplete: 'address-level2', maxLength: 60 },
                    { key: 'state', label: 'State', autoComplete: 'address-level1', maxLength: 60 },
                    { key: 'pincode', label: 'PIN code', autoComplete: 'postal-code', inputMode: 'numeric', maxLength: 6 },
                    { key: 'phone', label: 'Phone', autoComplete: 'tel', type: 'tel', maxLength: 20 },
                  ] as Array<
                    React.ComponentProps<typeof Input> & { key: keyof typeof EMPTY_ADDRESS; label: string; wide?: boolean }
                  >
                ).map(({ key, label, wide, ...input }) => (
                  <div key={key} className={wide ? 'col-span-full' : undefined}>
                    <LabeledInput
                      {...input}
                      id={`address-${key}`}
                      label={label}
                      required
                      value={addressDraft[key]}
                      onChange={(e) => setAddressDraft((prev) => ({ ...prev, [key]: e.target.value }))}
                    />
                  </div>
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddressDialogOpen(false)}
                className="h-11 border-[#E6DAC4]"
              >
                Cancel
              </Button>
              <Button type="submit" className="h-11 bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE]" disabled={addressSaving}>
                <Save className="h-4 w-4 mr-2" />
                {addressSaving ? 'Saving…' : 'Save address'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Address Confirmation Dialog */}
      <Dialog open={addressToDelete !== null} onOpenChange={(open) => !open && setAddressToDelete(null)}>
        <DialogContent className="bg-white border-[#E6DAC4]">
          <DialogHeader>
            <DialogTitle className="text-[#5E121B]">Remove this address?</DialogTitle>
            <DialogDescription>
              {addressToDelete?.label}: {addressToDelete?.line1}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddressToDelete(null)} className="h-11 border-[#E6DAC4]">
              Keep address
            </Button>
            <Button
              className="h-11 bg-red-600 hover:bg-red-700 text-white"
              onClick={() => {
                if (addressToDelete) void handleDeleteAddress(addressToDelete.id)
                setAddressToDelete(null)
              }}
            >
              Remove address
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Change Password Dialog */}
      <Dialog open={passwordDialogOpen} onOpenChange={setPasswordDialogOpen}>
        <DialogContent className="bg-white border-[#E6DAC4]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[#5E121B]">
              <Lock className="h-5 w-5 text-[#B88A3B]" />
              Change Password
            </DialogTitle>
            <DialogDescription>Enter your current password and choose a new one.</DialogDescription>
          </DialogHeader>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              void handlePasswordChange()
            }}
          >
            <div className="space-y-4 py-2">
              <DialogError>{passwordError}</DialogError>
              <LabeledInput
                id="password-current"
                label="Current password"
                type="password"
                autoComplete="current-password"
                value={passwordForm.current}
                onChange={(e) => setPasswordForm((prev) => ({ ...prev, current: e.target.value }))}
              />
              <LabeledInput
                id="password-new"
                label="New password (at least 8 characters, letters and numbers)"
                type="password"
                autoComplete="new-password"
                value={passwordForm.newPass}
                onChange={(e) => setPasswordForm((prev) => ({ ...prev, newPass: e.target.value }))}
              />
              <LabeledInput
                id="password-confirm"
                label="Repeat new password"
                type="password"
                autoComplete="new-password"
                value={passwordForm.confirm}
                onChange={(e) => setPasswordForm((prev) => ({ ...prev, confirm: e.target.value }))}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPasswordDialogOpen(false)}
                className="h-11 border-[#E6DAC4]"
              >
                Cancel
              </Button>
              <Button type="submit" className="h-11 bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE]" disabled={passwordSaving}>
                {passwordSaving ? 'Updating…' : 'Update password'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Cancel Order Confirmation Dialog */}
      <Dialog open={!!cancelOrderId} onOpenChange={(open) => !open && setCancelOrderId(null)}>
        <DialogContent className="bg-white border-red-200">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <XCircle className="h-5 w-5" />
              Cancel Order
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to cancel order #{cancelOrderId}? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelOrderId(null)} className="h-11 border-[#E6DAC4]">
              Keep Order
            </Button>
            <Button
              className="h-11 bg-red-600 hover:bg-red-700 text-white"
              onClick={() => void handleConfirmCancel()}
              disabled={cancelling}
            >
              <XCircle className="h-4 w-4 mr-2" />
              {cancelling ? 'Cancelling…' : 'Yes, cancel order'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Account Confirmation Dialog */}
      <Dialog open={deleteAccountDialogOpen} onOpenChange={setDeleteAccountDialogOpen}>
        <DialogContent className="bg-white border-red-200">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <Shield className="h-5 w-5" />
              Delete Account
            </DialogTitle>
            <DialogDescription>
              This cannot be undone. Your account, saved addresses, cart and wishlist are deleted. The store keeps its
              records of past orders, but you can no longer view, track or cancel them here.
            </DialogDescription>
          </DialogHeader>
          <DialogError>{deleteError}</DialogError>
          <LabeledInput
            id="delete-password"
            label="Your password"
            type="password"
            autoComplete="current-password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteAccountDialogOpen(false)} className="h-11 border-[#E6DAC4]">
              Cancel
            </Button>
            <Button
              className="h-11 bg-red-600 hover:bg-red-700 text-white"
              onClick={() => void handleDeleteAccount()}
              disabled={deletingAccount}
            >
              {deletingAccount ? 'Deleting...' : 'Yes, Delete My Account'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function UserDashboard() {
  return (
    <ClientStateProvider>
      <DashboardContent />
    </ClientStateProvider>
  )
}
