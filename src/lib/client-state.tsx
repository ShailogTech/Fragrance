'use client'

import { createContext, useContext, useEffect, useMemo, useState, useRef, useCallback, ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useToast } from '@/hooks/use-toast'
import { trackAnalyticsEvent } from '@/lib/analytics-client'
import { loadCart, saveCart, fetchCart, normalizeCart, addLine, type CartLine } from '@/lib/cart'
import {
  fetchWishlist,
  loadWishlist,
  removeFromWishlist,
  savePendingWishlistItem,
  toggleWishlist as toggleWishlistBackend,
  type WishEntry,
} from '@/lib/wishlist'
import {
  ensureAdminSeed,
  getSession,
  logout as authLogout,
  subscribeAuth,
  type Session,
} from '@/lib/auth'
import { loadAdminCatalog, fetchCatalog } from '@/lib/catalog'
import {
  adminProductsSeed,
  buildCategoryTree,
  resolveProductDetails,
  type AdminProduct,
  type CategoryTreeNode,
} from '@/lib/catalog-data'

interface CartItem {
  id: number
  name: string
  price: number
  image: string
  quantity: number
}

interface ClientStateContextValue {
  session: Session | null
  cart: CartItem[]
  cartCount: number
  wishlist: number[]
  wishlistItems: WishEntry[]
  wishlistCount: number
  wishlistLoading: boolean
  catalogProducts: AdminProduct[]
  categoryTree: CategoryTreeNode[]
  isHydrated: boolean
  /** True once the list came from the server, not from the built-in copy. */
  catalogReady: boolean
  refreshCatalog: () => Promise<AdminProduct[]>
  addToCart: (
    product: { id: number; name: string; price: number; image: string },
    silent?: boolean,
    quantity?: number,
  ) => boolean
  updateCartQuantity: (id: number, delta: number, stockLimit?: number) => void
  removeFromCart: (id: number) => void
  clearCart: () => void
  handleToggleWishlist: (
    product: {
      id: number
      name: string
      category?: string
      price: number
      originalPrice: number
      image: string
      inStock?: boolean
    },
    redirectNext?: string,
  ) => void
  removeWishlistItem: (id: number) => void
  handleAuthLogout: () => void
  setSearchQuery: (query: string) => void
  searchQuery: string
  showSearch: boolean
  setShowSearch: (show: boolean) => void
}

const ClientStateContext = createContext<ClientStateContextValue | null>(null)

// Last list received from the server, so moving between pages neither flashes
// older data nor downloads the catalog again.
const CATALOG_FRESH_MS = 60_000
let liveCatalog: { list: AdminProduct[]; at: number } | null = null

interface ClientStateProviderProps {
  children: ReactNode
  /** Catalog rendered by the server. Pages that pass it need no extra request. */
  initialCatalog?: AdminProduct[]
}

export function ClientStateProvider({ children, initialCatalog }: ClientStateProviderProps) {
  const { toast } = useToast()
  const router = useRouter()
  const [session, setSession] = useState<Session | null>(null)
  const [cart, setCart] = useState<CartItem[]>([])
  const cartRef = useRef<CartItem[]>([])
  const [wishlistItems, setWishlistItems] = useState<WishEntry[]>([])
  const [wishlistLoading, setWishlistLoading] = useState(false)
  const [catalogProducts, setCatalogProducts] = useState<AdminProduct[]>(initialCatalog ?? adminProductsSeed)
  const [catalogReady, setCatalogReady] = useState(Boolean(initialCatalog))
  const categoryTree = useMemo(() => buildCategoryTree(catalogProducts), [catalogProducts])
  const [isHydrated, setIsHydrated] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const commitCart = useCallback((updater: (prev: CartItem[]) => CartItem[]) => {
    const next = normalizeCart(updater(cartRef.current))
    cartRef.current = next
    setCart(next)
    saveCart(next as CartLine[])
  }, [])

  useEffect(() => {
    ensureAdminSeed()
    const refresh = () => setSession(getSession())
    queueMicrotask(refresh)
    return subscribeAuth(refresh)
  }, [])

  const handleAuthLogout = useCallback(() => {
    setWishlistItems([])
    void authLogout()
    toast({ title: 'Signed out', description: 'See you again soon.' })
  }, [toast])

  useEffect(() => {
    let active = true
    const load = async () => {
      const currentSession = getSession()
      if (!currentSession) {
        if (active) {
          setWishlistItems([])
          setWishlistLoading(false)
        }
        return
      }
      if (active) {
        setWishlistItems(loadWishlist())
        setWishlistLoading(true)
      }
      const items = await fetchWishlist()
      if (active) {
        setWishlistItems(items)
        setWishlistLoading(false)
      }
    }
    void load()
    const unsub = subscribeAuth(() => {
      void load()
    })
    const onWishlistChange = () => {
      if (!active) return
      if (!getSession()) {
        setWishlistItems([])
        return
      }
      setWishlistItems(loadWishlist())
    }
    window.addEventListener('shri:wishlist-change', onWishlistChange)
    window.addEventListener('storage', onWishlistChange)
    return () => {
      active = false
      unsub()
      window.removeEventListener('shri:wishlist-change', onWishlistChange)
      window.removeEventListener('storage', onWishlistChange)
    }
  }, [])

  useEffect(() => {
    let active = true
    const refreshLocal = () => {
      if (!active) return
      const local = loadCart() as CartItem[]
      cartRef.current = local
      setCart(local)
    }
    queueMicrotask(refreshLocal)

    const sync = async () => {
      const items = await fetchCart()
      if (active) {
        const normalized = normalizeCart(items)
        cartRef.current = normalized
        setCart(normalized)
      }
    }
    void sync()

    const unsub = subscribeAuth(() => {
      void sync()
    })
    const onCartChange = () => {
      const local = loadCart() as CartItem[]
      if (JSON.stringify(local) !== JSON.stringify(cartRef.current)) {
        cartRef.current = local
        setCart(local)
      }
    }
    window.addEventListener('shri:cart-change', onCartChange)
    window.addEventListener('storage', onCartChange)

    return () => {
      active = false
      unsub()
      window.removeEventListener('shri:cart-change', onCartChange)
      window.removeEventListener('storage', onCartChange)
    }
  }, [])

  const applyCatalog = useCallback((list: AdminProduct[]) => {
    liveCatalog = { list, at: Date.now() }
    setCatalogProducts(list)
    setCatalogReady(true)
  }, [])

  const refreshCatalog = useCallback(async () => {
    const list = await fetchCatalog()
    applyCatalog(list)
    return list
  }, [applyCatalog])

  useEffect(() => {
    let active = true
    const refreshCached = () => {
      if (active) setCatalogProducts(loadAdminCatalog())
    }
    if (initialCatalog) {
      liveCatalog = { list: initialCatalog, at: Date.now() }
    } else if (liveCatalog && Date.now() - liveCatalog.at < CATALOG_FRESH_MS) {
      const { list } = liveCatalog
      queueMicrotask(() => active && applyCatalog(list))
    } else {
      queueMicrotask(refreshCached)
      void fetchCatalog().then((list) => active && applyCatalog(list))
    }
    window.addEventListener('shri:catalog-change', refreshCached)
    return () => {
      active = false
      window.removeEventListener('shri:catalog-change', refreshCached)
    }
  }, [initialCatalog, applyCatalog])

  // Re-hydrate cart snapshots from the live catalog so old names/images never
  // linger after an admin rename or image correction. Quantity and ids are
  // preserved; only the display/pricing snapshot is refreshed.
  useEffect(() => {
    if (!catalogReady || cartRef.current.length === 0) return
    const byId = new Map(
      catalogProducts.map((p, idx) => [p.id, resolveProductDetails(p, idx)]),
    )
    let changed = false
    const next = cartRef.current.map((item) => {
      const live = byId.get(item.id)
      if (!live) return item
      if (item.name === live.name && item.image === live.image && item.price === live.price) {
        return item
      }
      changed = true
      return {
        ...item,
        name: live.name,
        image: live.image,
        price: live.price > 0 ? live.price : item.price,
      }
    })
    if (!changed) return
    const normalized = normalizeCart(next)
    // Display only. Saving here would mark the cart as edited and push this
    // browser's older copy over the one in the account.
    cartRef.current = normalized
    setCart(normalized)
  }, [catalogProducts, catalogReady])

  useEffect(() => {
    queueMicrotask(() => setIsHydrated(true))
  }, [])

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0)
  const wishlist = wishlistItems.map((i) => i.id)
  const wishlistCount = wishlistItems.length

  const updateCartQuantity = useCallback(
    (id: number, delta: number, stockLimit?: number) => {
      const step = Math.trunc(delta)
      if (!step) return
      const upperLimit = Number.isFinite(stockLimit)
        ? Math.max(1, Math.min(99, Math.trunc(stockLimit as number)))
        : 99
      commitCart((prev) =>
        prev.map((item) =>
          item.id === id
            ? { ...item, quantity: Math.min(upperLimit, Math.max(1, item.quantity + step)) }
            : item,
        ),
      )
    },
    [commitCart],
  )

  const removeFromCart = useCallback(
    (id: number) => {
      commitCart((prev) => prev.filter((item) => item.id !== id))
    },
    [commitCart],
  )

  const clearCart = useCallback(() => {
    cartRef.current = []
    setCart([])
    saveCart([])
  }, [])

  const addToCart = useCallback(
    (
      product: { id: number; name: string; price: number; image: string },
      silent = false,
      quantity = 1,
    ) => {
      if (!product.price || !Number.isFinite(product.price) || product.price <= 0) {
        toast({ title: 'Price unavailable', description: 'This product has no price set.' })
        return false
      }
      const live = catalogReady ? catalogProducts.find((p) => p.id === product.id) : undefined
      const available = live ? (live.status === 'Out of Stock' ? 0 : Math.max(0, live.stock)) : 99
      const inCart = cartRef.current.find((i) => i.id === product.id)?.quantity ?? 0
      const wanted = Math.min(99, Math.max(1, Math.round(quantity || 1)))
      const addQty = Math.min(wanted, available - inCart, 99 - inCart)
      if (addQty < 1) {
        toast({
          title: available === 0 ? 'Out of stock' : 'No more available',
          description:
            available === 0
              ? `${product.name} is sold out right now.`
              : `All ${inCart} available packs of ${product.name} are already in your bag.`,
        })
        return false
      }
      commitCart((prev) =>
        addLine(prev, {
          id: product.id,
          name: product.name,
          price: product.price,
          image: product.image,
          quantity: addQty,
        }),
      )
      trackAnalyticsEvent({
        type: 'add_to_cart',
        productId: product.id,
        productName: product.name,
        quantity: addQty,
        value: product.price * addQty,
      })
      if (!silent) {
        toast({
          title: 'Added to Bag',
          description: `${product.name} (${addQty}) added to your cart.`,
        })
      }
      return true
    },
    [catalogProducts, catalogReady, commitCart, toast],
  )

  const handleToggleWishlist = useCallback(
    (
      p: {
        id: number
        name: string
        category?: string
        price: number
        originalPrice: number
        image: string
        inStock?: boolean
      },
      redirectNext?: string,
    ) => {
      const entry: WishEntry = {
        id: p.id,
        name: p.name,
        category: p.category,
        price: p.price,
        originalPrice: p.originalPrice,
        image: p.image,
        inStock: p.inStock !== false,
      }
      const currentSession = getSession()
      if (!currentSession) {
        savePendingWishlistItem(entry)
        toast({
          title: 'Sign in to save wishlist',
          description: `"${p.name}" will be added to your wishlist as soon as you sign in.`,
        })
        const nextUrl =
          redirectNext ||
          (typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '/wishlist')
        router.push(`/login?next=${encodeURIComponent(nextUrl)}`)
        return
      }
      const existed = wishlistItems.some((item) => item.id === p.id)
      const next = toggleWishlistBackend(entry)
      setWishlistItems(next)
      toast({
        title: existed ? 'Removed from Wishlist' : 'Saved to Wishlist',
        description: existed ? `${p.name} removed.` : `${p.name} added to your wishlist.`,
      })
    },
    [router, toast, wishlistItems],
  )

  const removeWishlistItem = useCallback(
    (id: number) => {
      const target = wishlistItems.find((w) => w.id === id)
      const next = removeFromWishlist(id)
      setWishlistItems(next)
      if (target) {
        toast({
          title: 'Removed from Wishlist',
          description: `${target.name} removed from your wishlist.`,
        })
      }
    },
    [toast, wishlistItems],
  )

  const value: ClientStateContextValue = {
    session,
    cart,
    cartCount,
    wishlist,
    wishlistItems,
    wishlistCount,
    wishlistLoading,
    catalogProducts,
    categoryTree,
    isHydrated,
    catalogReady,
    refreshCatalog,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    handleToggleWishlist,
    removeWishlistItem,
    handleAuthLogout,
    setSearchQuery,
    searchQuery,
    showSearch,
    setShowSearch,
  }

  return <ClientStateContext.Provider value={value}>{children}</ClientStateContext.Provider>
}

export function useClientState() {
  const context = useContext(ClientStateContext)
  if (!context) {
    throw new Error('useClientState must be used within a ClientStateProvider')
  }
  return context
}
