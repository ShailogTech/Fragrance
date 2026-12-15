'use client'

import { createContext, useContext, useEffect, useState, useRef, useCallback, ReactNode } from 'react'
import { useToast } from '@/hooks/use-toast'
import { loadCart, saveCart, fetchCart, type CartLine } from '@/lib/cart'
import {
  fetchWishlist,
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
import { buildCategoryTree, type CategoryTreeNode } from '@/lib/catalog-data'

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
  categoryTree: CategoryTreeNode[]
  isHydrated: boolean
  addToCart: (product: { id: number; name: string; price: number; image: string }, silent?: boolean) => boolean
  updateCartQuantity: (id: number, delta: number) => void
  removeFromCart: (id: number) => void
  clearCart: () => void
  handleToggleWishlist: (product: { id: number; name: string; price: number; originalPrice: number; image: string }) => void
  handleAuthLogout: () => void
  setSearchQuery: (query: string) => void
  searchQuery: string
  showSearch: boolean
  setShowSearch: (show: boolean) => void
}

const ClientStateContext = createContext<ClientStateContextValue | null>(null)

export function ClientStateProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast()
  const [session, setSession] = useState<Session | null>(null)
  const [cart, setCart] = useState<CartItem[]>([])
  const cartHydrated = useRef(false)
  const [wishlist, setWishlist] = useState<number[]>([])
  const [categoryTree, setCategoryTree] = useState<CategoryTreeNode[]>([])
  const [isHydrated, setIsHydrated] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    ensureAdminSeed()
    const refresh = () => setSession(getSession())
    queueMicrotask(refresh)
    return subscribeAuth(refresh)
  }, [])

  const handleAuthLogout = useCallback(() => {
    void authLogout()
    toast({ title: 'Signed out', description: 'See you again soon.' })
  }, [toast])

  useEffect(() => {
    let active = true
    const load = async () => {
      const items = await fetchWishlist()
      if (active) setWishlist(items.map((i) => i.id))
    }
    void load()
    const unsub = subscribeAuth(() => {
      void load()
    })
    return () => {
      active = false
      unsub()
    }
  }, [])

  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (!active) return
      setCart(loadCart() as CartItem[])
      cartHydrated.current = true
    })
    const sync = async () => {
      const items = await fetchCart()
      if (active) {
        setCart(items as CartItem[])
        cartHydrated.current = true
      }
    }
    void sync()
    const unsub = subscribeAuth(() => {
      void sync()
    })
    return () => {
      active = false
      unsub()
    }
  }, [])

  useEffect(() => {
    if (!cartHydrated.current) return
    saveCart(cart as CartLine[])
  }, [cart])

  useEffect(() => {
    let active = true
    const refresh = () => {
      if (!active) return
      setCategoryTree(buildCategoryTree(loadAdminCatalog()))
    }
    queueMicrotask(refresh)
    void fetchCatalog().then((list) => {
      if (!active) return
      setCategoryTree(buildCategoryTree(list))
    })
    window.addEventListener('storage', refresh)
    window.addEventListener('shri:catalog-change', refresh)
    return () => {
      active = false
      window.removeEventListener('storage', refresh)
      window.removeEventListener('shri:catalog-change', refresh)
    }
  }, [])

  useEffect(() => {
    queueMicrotask(() => setIsHydrated(true))
  }, [])

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0)

  const updateCartQuantity = useCallback((id: number, delta: number) => {
    setCart((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, quantity: Math.max(1, item.quantity + delta) }
          : item,
      ),
    )
  }, [])

  const removeFromCart = useCallback((id: number) => {
    setCart((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const clearCart = useCallback(() => {
    setCart([])
    saveCart([])
  }, [])

  const addToCart = useCallback(
    (product: { id: number; name: string; price: number; image: string }, silent = false) => {
      if (!product.price) {
        toast({ title: 'Price unavailable', description: 'This product has no price set.' })
        return false
      }
      setCart((prev) => {
        const existing = prev.find((item) => item.id === product.id)
        if (existing) {
          return prev.map((item) =>
            item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item,
          )
        }
        return [
          ...prev,
          {
            id: product.id,
            name: product.name,
            price: product.price,
            image: product.image,
            quantity: 1,
          },
        ]
      })
      if (!silent) {
        toast({
          title: 'Added to Bag',
          description: `${product.name} added to your cart.`,
        })
      }
      return true
    },
    [toast],
  )

  const handleToggleWishlist = useCallback((p: { id: number; name: string; price: number; originalPrice: number; image: string }) => {
    const entry: WishEntry = {
      id: p.id,
      name: p.name,
      price: p.price,
      originalPrice: p.originalPrice,
      image: p.image,
    }
    const next = toggleWishlistBackend(entry)
    setWishlist(next.map((i) => i.id))
  }, [])

  const value: ClientStateContextValue = {
    session,
    cart,
    cartCount,
    wishlist,
    categoryTree,
    isHydrated,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    handleToggleWishlist,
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