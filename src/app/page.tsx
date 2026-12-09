'use client'

import { useState, useEffect, useRef, useCallback, useMemo, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ShoppingBag,
  Heart,
  Star,
  Search,
  Menu,
  X,
  ChevronDown,
  ArrowRight,
  Truck,
  ShieldCheck,
  Flower2,
  Headphones,
  Check,
  Flame,
  FlameKindling,
  Package,
  User,
  LogOut,
  LogIn,
  ChevronsRight,
  Sparkles,
  Phone,
  Mail,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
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
import {
  BRAND_LOGO_URL,
  adminProductsSeed,
  buildCategoryTree,
  isProductBestSeller,
  isProductOnHomepage,
  isProductVisible,
  parseProductPrice,
  resolveParentCategory,
  resolveProductImage,
  resolveSubcategory,
  sortCatalogProducts,
  type AdminProduct,
} from '@/lib/catalog-data'
import { MobileCategoryNav } from '@/components/MobileCategoryNav'
import { BestsellerCarousel3D } from '@/components/BestsellerCarousel3D'

interface StoreProduct {
  id: number
  name: string
  category: string
  parentCategory: string
  subcategory: string
  price: number
  originalPrice: number
  image: string
  status: string
  stock: number
  rating: number
  reviews: number
  showOnHomepage: boolean
  isBestSeller: boolean
}

interface CartItem {
  id: number
  name: string
  price: number
  image: string
  quantity: number
}

function mapCatalogProducts(raw: AdminProduct[]): StoreProduct[] {
  return sortCatalogProducts(raw)
    .filter(isProductVisible)
    .map((p, idx) => {
      const price = parseProductPrice(p.price)
      return {
        id: p.id,
        name: p.name,
        category: p.category || 'Bathis',
        parentCategory: resolveParentCategory(p),
        subcategory: resolveSubcategory(p),
        price,
        originalPrice: price,
        image: resolveProductImage(p, idx),
        status: p.status || 'Active',
        stock: p.stock ?? 0,
        rating: p.rating ?? 4.5,
        reviews: p.sales ?? 0,
        showOnHomepage: isProductOnHomepage(p, idx),
        isBestSeller: isProductBestSeller(p),
      }
    })
}

function LotusOutlineIcon({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M32 6C26 16 26 28 32 38C38 28 38 16 32 6Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M32 38C22 33 17 22 20 12C25 16 29 25 32 38Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M32 38C42 33 47 22 44 12C39 16 35 25 32 38Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M32 38C18 37 10 30 9 20C15 21 24 27 32 38Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M32 38C46 37 54 30 55 20C49 21 40 27 32 38Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16 42H48"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

function ProductShowcaseCard({
  product,
  isWished,
  justAdded,
  eager,
  onQuickView,
  onToggleWishlist,
  onAddToCart,
}: {
  product: StoreProduct
  isWished: boolean
  justAdded: boolean
  eager?: boolean
  onQuickView: (p: StoreProduct) => void
  onToggleWishlist: (p: StoreProduct) => void
  onAddToCart: (p: StoreProduct) => void
}) {
  const isOutOfStock = product.status === 'Out of Stock' || product.stock === 0

  return (
    <article className="group bg-[#F9F4EB] border border-[#E6DAC4] rounded-xl p-3 sm:p-3.5 flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-14px_rgba(94,18,27,0.18)]">
      <div>
        <div className="relative aspect-[4/4.2] w-full rounded-lg bg-[#EFE6D7] overflow-hidden">
          <button
            type="button"
            onClick={() => onQuickView(product)}
            aria-label={`Quick view ${product.name}`}
            className="w-full h-full p-2.5 sm:p-3.5 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#B88A3B]"
          >
            <img
              src={product.image}
              alt={product.name}
              loading={eager ? 'eager' : 'lazy'}
              className="w-full h-full object-contain drop-shadow-[0_8px_14px_rgba(45,20,16,0.18)] transition-transform duration-300 group-hover:scale-[1.04]"
            />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onToggleWishlist(product)
            }}
            aria-label={`Save ${product.name} to wishlist`}
            className="absolute top-2 right-2 z-10 w-8 h-8 rounded-full bg-white/90 border border-[#E6DAC4] flex items-center justify-center text-[#5E121B] opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:border-[#5E121B] transition-all"
          >
            <Heart className={`w-3.5 h-3.5 ${isWished ? 'fill-[#5E121B] text-[#5E121B]' : ''}`} />
          </button>

          {isOutOfStock && (
            <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-[#5E121B] text-[#FAF6EE] text-[10px] font-semibold uppercase tracking-wider">
              Sold Out
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onQuickView(product)}
          className="w-full text-center mt-3.5 px-1 cursor-pointer focus-visible:outline-none"
        >
          <h3 className="text-[13px] sm:text-[14px] font-medium text-[#2D1410] leading-snug line-clamp-2 min-h-[2.4rem] flex items-center justify-center">
            {product.name}
          </h3>
          <p className="text-sm sm:text-[15px] font-semibold text-[#5E121B] tabular-nums mt-1">
            ₹{product.price}
          </p>
        </button>
      </div>

      <div className="mt-3 flex justify-center">
        <button
          type="button"
          disabled={isOutOfStock}
          onClick={() => onAddToCart(product)}
          className="inline-flex items-center justify-center gap-1.5 px-6 h-8 sm:h-9 rounded-full bg-[#5E121B] hover:bg-[#450B12] disabled:opacity-50 text-[#FAF6EE] text-xs font-medium tracking-wide transition-colors cursor-pointer shadow-xs"
        >
          {justAdded ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#E5C16C]" />
              <span>Added</span>
            </>
          ) : (
            <>
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Add to Bag</span>
            </>
          )}
        </button>
      </div>
    </article>
  )
}

export default function Home() {
  const { toast } = useToast()
  const router = useRouter()

  const [session, setSession] = useState<Session | null>(null)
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

  const [cart, setCart] = useState<CartItem[]>([])
  const cartHydrated = useRef(false)
  const [wishlist, setWishlist] = useState<number[]>([])
  const [justAdded, setJustAdded] = useState<number | null>(null)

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

  const [rawCatalog, setRawCatalog] = useState<AdminProduct[]>(adminProductsSeed)
  useEffect(() => {
    let active = true
    const refresh = () => {
      if (!active) return
      setRawCatalog(loadAdminCatalog())
    }
    queueMicrotask(refresh)
    void fetchCatalog().then((list) => {
      if (!active) return
      setRawCatalog(list)
    })
    window.addEventListener('storage', refresh)
    window.addEventListener('shri:catalog-change', refresh)
    return () => {
      active = false
      window.removeEventListener('storage', refresh)
      window.removeEventListener('shri:catalog-change', refresh)
    }
  }, [])

  const [searchQuery, setSearchQuery] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const [shopMenuOpen, setShopMenuOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [quickViewProduct, setQuickViewProduct] = useState<StoreProduct | null>(null)
  const [storyExpanded, setStoryExpanded] = useState(false)
  const [newsletterEmail, setNewsletterEmail] = useState('')

  const allVisibleProducts = useMemo(() => mapCatalogProducts(rawCatalog), [rawCatalog])
  const categoryTree = useMemo(() => buildCategoryTree(rawCatalog), [rawCatalog])

  const signatureProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (q) {
      return allVisibleProducts.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.parentCategory.toLowerCase().includes(q) ||
          p.subcategory.toLowerCase().includes(q),
      )
    }
    const featured = allVisibleProducts.filter((p) => p.showOnHomepage)
    return (featured.length >= 4 ? featured : allVisibleProducts).slice(0, 4)
  }, [allVisibleProducts, searchQuery])

  const bestSellerProducts = useMemo(() => {
    const sellers = allVisibleProducts.filter((p) => p.isBestSeller)
    return sellers.length >= 5 ? sellers : allVisibleProducts
  }, [allVisibleProducts])

  const heroShowcaseProducts = useMemo(
    () => allVisibleProducts.slice(0, 3),
    [allVisibleProducts],
  )

  const ritualCategories = useMemo(
    () => [
      {
        title: 'Bathis',
        subtitle: 'Sacred Temple Agarbathi',
        href: '/collection?category=Bathis',
        image: '/images/product1.png',
      },
      {
        title: 'Cups',
        subtitle: 'Pure Sambrani & Resins',
        href: '/collection?category=Cups',
        image: '/images/product4.png',
      },
      {
        title: 'Combos',
        subtitle: 'Festival Gift Hampers',
        href: '/collection?category=Combos',
        image: '/images/hero-banner-sticks.jpg',
      },
      {
        title: 'Best Sellers',
        subtitle: 'Devotee Favorites',
        href: '/collection?category=Best+Sellers',
        image: '/images/about-bg.png',
      },
    ],
    [],
  )

  const addToCart = useCallback(
    (product: StoreProduct, silent = false) => {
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
      setJustAdded(product.id)
      setTimeout(() => setJustAdded((curr) => (curr === product.id ? null : curr)), 1200)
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

  const handleBuyNow = useCallback(
    (product: StoreProduct) => {
      const ok = addToCart(product, true)
      if (ok) router.push('/checkout')
    },
    [addToCart, router],
  )

  const handleToggleWishlist = useCallback((p: StoreProduct) => {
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

  const handleNewsletterSubmit = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = newsletterEmail.trim()
    if (!trimmed) return
    toast({
      title: 'Subscribed!',
      description: 'You will receive sacred fragrance updates and offers.',
    })
    setNewsletterEmail('')
  }

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6EE] text-[#2D1410]">
      {/* ====== 1. PREMIUM ANNOUNCEMENT BAR ====== */}
      <div className="w-full bg-gradient-to-r from-[#450B12] via-[#5E121B] to-[#450B12] text-[#FAF3E6] py-2 px-4 text-center border-b border-[#B88A3B]/25">
        <p className="text-[11px] sm:text-xs tracking-[0.08em] font-medium flex items-center justify-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-[#D4A853] shrink-0" />
          <span>Bring Home Positive Vibes with Our Premium Fragrances</span>
          <Sparkles className="w-3.5 h-3.5 text-[#D4A853] shrink-0" />
        </p>
      </div>

      {/* ====== 2. ELEGANT NAVIGATION HEADER ====== */}
      <header className="sticky top-0 z-40 bg-[#FBF7F0]/95 backdrop-blur-md border-b border-[#E6DAC4]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-6">
          {/* Left: Mobile Menu + Brand Mark */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden flex items-center justify-center w-10 h-10 rounded-lg text-[#5E121B] hover:bg-[#B88A3B]/10 transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link href="/" className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <img
                src={BRAND_LOGO_URL}
                alt="Shri Fragrance"
                width={42}
                height={34}
                className="h-8 sm:h-9 w-auto object-contain shrink-0"
              />
              <span
                className="text-sm sm:text-[19px] font-semibold tracking-[0.06em] text-[#5E121B] truncate"
                style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
              >
                SHRI FRAGRANCE
              </span>
            </Link>
          </div>

          {/* Center: Luxury Desktop Links (mapped strictly to existing categories & routes) */}
          <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-7">
            <div
              className="relative"
              onMouseEnter={() => setShopMenuOpen(true)}
              onMouseLeave={() => setShopMenuOpen(false)}
            >
              <button
                type="button"
                onClick={() => setShopMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-[13px] font-medium text-[#3D1D17] hover:text-[#5E121B] py-2 transition-colors cursor-pointer"
              >
                <span>Shop</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
              </button>

              {shopMenuOpen && (
                <div className="absolute left-0 top-full pt-1 w-52 z-50">
                  <div className="rounded-xl bg-[#FBF7F0] border border-[#E6DAC4] shadow-lg py-2">
                    {[
                      { label: 'View All Products', href: '/collection' },
                      { label: 'Best Sellers', href: '/collection?category=Best+Sellers' },
                      { label: 'Bathis', href: '/collection?category=Bathis' },
                      { label: 'Cups', href: '/collection?category=Cups' },
                      { label: 'Combos', href: '/collection?category=Combos' },
                    ].map((sub) => (
                      <Link
                        key={sub.label}
                        href={sub.href}
                        onClick={() => setShopMenuOpen(false)}
                        className="block px-4 py-2 text-xs font-medium text-[#3D1D17] hover:bg-[#5E121B]/5 hover:text-[#5E121B] transition-colors"
                      >
                        {sub.label}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {[
              { label: 'Bathis', href: '/collection?category=Bathis' },
              { label: 'Cups', href: '/collection?category=Cups' },
              { label: 'Combos', href: '/collection?category=Combos' },
              { label: 'Best Sellers', href: '/collection?category=Best+Sellers' },
            ].map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="text-[13px] font-medium text-[#3D1D17] hover:text-[#5E121B] border-b border-transparent hover:border-[#B88A3B] py-1 transition-colors whitespace-nowrap"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Right: Search, Account, Cart */}
          <div className="flex items-center gap-0.5 sm:gap-2 shrink-0">
            {showSearch && (
              <div className="hidden md:flex items-center relative">
                <Input
                  placeholder="Search fragrances..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' })
                    }
                  }}
                  className="h-9 w-44 lg:w-56 text-sm bg-white border-[#B88A3B]/35 focus:border-[#5E121B] pr-8"
                  autoFocus
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2 text-[#7A5C38] hover:text-[#5E121B]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setShowSearch((curr) => !curr)
                if (showSearch) setSearchQuery('')
              }}
              aria-label="Search products"
              className="flex items-center justify-center w-10 h-10 rounded-full text-[#3D1D17] hover:text-[#5E121B] hover:bg-[#B88A3B]/10 transition-colors cursor-pointer"
            >
              <Search className="w-[18px] h-[18px]" />
            </button>

            {session ? (
              <div className="flex items-center gap-0.5">
                <Link
                  href={session.role === 'admin' ? '/admin' : '/dashboard'}
                  aria-label="Account"
                  className="flex items-center gap-1.5 px-2 h-10 rounded-full text-xs font-medium text-[#5E121B] hover:bg-[#B88A3B]/10 transition-colors"
                >
                  <User className="w-[18px] h-[18px]" />
                  <span className="hidden xl:inline max-w-[90px] truncate">
                    {session.role === 'admin' ? 'Admin' : session.name.split(' ')[0]}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleAuthLogout}
                  aria-label="Sign out"
                  className="hidden sm:flex items-center justify-center w-9 h-9 rounded-full text-[#5E121B]/75 hover:text-[#5E121B] hover:bg-[#B88A3B]/10 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                aria-label="Sign In"
                className="flex items-center justify-center w-10 h-10 rounded-full text-[#3D1D17] hover:text-[#5E121B] hover:bg-[#B88A3B]/10 transition-colors"
              >
                <User className="w-[18px] h-[18px]" />
              </Link>
            )}

            <Link
              href="/cart"
              aria-label="Shopping cart"
              className="relative flex items-center justify-center w-10 h-10 rounded-full text-[#3D1D17] hover:text-[#5E121B] hover:bg-[#B88A3B]/10 transition-colors"
            >
              <ShoppingBag className="w-[18px] h-[18px]" />
              <span className="absolute top-1.5 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#5E121B] text-[#FAF6EE] text-[9px] font-bold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            </Link>
          </div>
        </div>

        {/* Mobile search input */}
        {showSearch && (
          <div className="md:hidden px-3 pb-3 pt-2 border-t border-[#E6DAC4] bg-[#FBF7F0]">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[#7A5C38] absolute left-3 pointer-events-none" />
              <Input
                placeholder="Search fragrances, cups, combos..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' })
                  }
                }}
                className="pl-9 pr-9 h-10 text-sm bg-white border-[#B88A3B]/35"
                autoFocus
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 text-[#7A5C38]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <MobileCategoryNav
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        categoryTree={categoryTree}
        cartCount={cartCount}
        session={session}
      />

      <main className="flex-1">
        {/* ====== 3. LARGE EDITORIAL HERO SECTION ====== */}
        <section
          id="home"
          className="relative overflow-hidden bg-gradient-to-r from-[#EFE5D4] via-[#DFCDB4] to-[#4A2218]"
        >
          {/* Ambient Temple Background Layer on Right */}
          <div className="absolute inset-0 pointer-events-none">
            <img
              src="/images/hero-bg.png"
              alt=""
              aria-hidden="true"
              className="w-full h-full object-cover object-right opacity-45"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#F4ECDF]/96 via-[#EFE4D1]/92 to-[#4A2218]/85 lg:bg-gradient-to-r lg:from-[#F4ECDF] lg:via-[#EFE4D1]/88 lg:via-45% lg:to-[#3B1710]/78" />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
              {/* Left Editorial Copy */}
              <div className="lg:col-span-5 text-center lg:text-left">
                <h1
                  className="text-4xl sm:text-5xl lg:text-[54px] font-bold text-[#5E121B] leading-[1.08] tracking-tight"
                  style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
                >
                  A Fragrance
                  <br />
                  for Every
                  <br />
                  Sacred Moment
                </h1>

                <p className="mt-5 text-sm sm:text-base text-[#4A2B20]/90 max-w-sm mx-auto lg:mx-0 leading-relaxed">
                  Elevate your prayers, fill your home with positivity.
                </p>

                <div className="mt-7 flex justify-center lg:justify-start">
                  <Link
                    href="#products"
                    className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] text-xs sm:text-sm font-medium tracking-wide shadow-lg shadow-[#5E121B]/25 transition-all hover:-translate-y-0.5"
                  >
                    <span>Explore Collections</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>

              {/* Right Editorial Packaging Stage (Existing Real Products) */}
              <div className="lg:col-span-7">
                <div className="relative mx-auto max-w-2xl pt-2 pb-4">
                  {/* Warm sanctuary candlelight aura behind boxes */}
                  <div className="absolute -inset-x-6 top-6 bottom-4 bg-radial from-[#D4A853]/20 via-transparent to-transparent blur-2xl pointer-events-none" />
                  {/* Dark wood/temple table surface shadow */}
                  <div className="absolute inset-x-4 bottom-0 h-8 bg-gradient-to-t from-[#1E0804]/80 via-[#3B1710]/45 to-transparent rounded-full blur-md pointer-events-none" />

                  <div className="relative grid grid-cols-3 gap-2.5 sm:gap-4 items-end px-1 sm:px-2">
                    {heroShowcaseProducts.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setQuickViewProduct(item)}
                        aria-label={`View ${item.name}`}
                        className={`group relative rounded-md overflow-hidden ring-1 ring-[#D4A853]/45 shadow-[0_22px_40px_-10px_rgba(18,5,3,0.75)] transition-all duration-300 hover:-translate-y-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] ${
                          idx === 1 ? '-translate-y-1.5 sm:-translate-y-3 z-10' : ''
                        }`}
                      >
                        <div className="aspect-[2/2.8] w-full bg-[#240B06]">
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                          />
                        </div>
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#1E0804]/45 to-transparent" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ====== 4. BRAND BENEFITS / TRUST INDICATORS ====== */}
        <section
          aria-label="Brand Benefits"
          className="bg-[#FAF6EE] border-y border-[#E6DAC4]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E6DAC4]">
              {[
                { icon: Truck, label: 'Fast & Reliable Delivery' },
                { icon: ShieldCheck, label: 'Trusted Quality' },
                { icon: Flower2, label: 'Spiritual Wellness' },
                { icon: Headphones, label: 'Dedicated Support' },
              ].map((benefit, idx) => (
                <div
                  key={benefit.label}
                  className={`flex items-center justify-center gap-3 py-4 sm:py-5 px-3 ${
                    idx % 2 === 1 ? 'border-l border-[#E6DAC4] lg:border-l-0' : ''
                  }`}
                >
                  <benefit.icon className="w-5 h-5 text-[#5E121B] stroke-[1.5] shrink-0" />
                  <span className="text-xs sm:text-sm font-medium text-[#3D1D17]">
                    {benefit.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ====== 5. DISCOVER BY RITUAL CATEGORY SECTION ====== */}
        <section className="py-12 sm:py-16 bg-[#FAF6EE]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-center gap-4 mb-8 sm:mb-10">
              <span className="hidden sm:block h-px w-20 bg-[#D9C7A8]" />
              <h2
                className="text-2xl sm:text-3xl font-bold text-[#5E121B] text-center"
                style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
              >
                Discover by Ritual
              </h2>
              <span className="hidden sm:block h-px w-20 bg-[#D9C7A8]" />
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
              {ritualCategories.map((cat) => (
                <Link
                  key={cat.title}
                  href={cat.href}
                  className="group relative aspect-[4/3] rounded-xl overflow-hidden bg-[#2D1410] border border-[#E6DAC4] shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg"
                >
                  <img
                    src={cat.image}
                    alt={cat.title}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1A0508]/92 via-[#1A0508]/45 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4 flex items-end justify-between text-[#FAF6EE]">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.14em] text-[#E5C16C] opacity-90">
                        {cat.subtitle}
                      </p>
                      <h3
                        className="text-base sm:text-lg font-semibold leading-tight mt-0.5"
                        style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
                      >
                        {cat.title}
                      </h3>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#FAF6EE]/90 transition-transform duration-200 group-hover:translate-x-1 shrink-0" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* ====== 6. THE SIGNATURE COLLECTION PRODUCT SHOWCASE ====== */}
        <section id="products" className="pb-14 sm:pb-18 pt-2 bg-[#FAF6EE]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-center gap-4 mb-8 sm:mb-10">
              <span className="hidden sm:block h-px flex-1 max-w-[160px] bg-[#D9C7A8]" />
              <h2
                className="text-2xl sm:text-3xl font-bold text-[#5E121B] text-center whitespace-nowrap"
                style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
              >
                {searchQuery.trim() ? 'Search Results' : 'The Signature Collection'}
              </h2>
              <span className="hidden sm:block h-px flex-1 max-w-[160px] bg-[#D9C7A8]" />
            </div>

            {searchQuery.trim() && (
              <div className="mb-6 flex items-center justify-between text-xs sm:text-sm text-[#7A5C38] bg-[#F5EFE4] px-4 py-2.5 rounded-lg border border-[#E6DAC4]">
                <span>
                  Showing {signatureProducts.length} results for{' '}
                  <strong className="text-[#5E121B]">&ldquo;{searchQuery}&rdquo;</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-[#5E121B] font-semibold underline underline-offset-2 cursor-pointer"
                >
                  Clear search
                </button>
              </div>
            )}

            {signatureProducts.length > 0 ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
                {signatureProducts.map((product) => (
                  <ProductShowcaseCard
                    key={product.id}
                    product={product}
                    eager
                    isWished={wishlist.includes(product.id)}
                    justAdded={justAdded === product.id}
                    onQuickView={setQuickViewProduct}
                    onToggleWishlist={handleToggleWishlist}
                    onAddToCart={(p) => addToCart(p)}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-14 rounded-xl border border-dashed border-[#D9C7A8] bg-[#FDFBF7]">
                <Package className="w-9 h-9 text-[#B88A3B]/60 mx-auto mb-2.5" />
                <p className="text-sm font-medium text-[#5E121B]">
                  No products match your search.
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="mt-2 text-xs font-semibold text-[#9E6822] underline underline-offset-2 cursor-pointer"
                >
                  Reset search
                </button>
              </div>
            )}
          </div>
        </section>

        {/* ====== 7. PREMIUM BRAND STORY BANNER ====== */}
        <section
          id="heritage"
          className="relative overflow-hidden bg-gradient-to-r from-[#4E0D15] via-[#6B1520] to-[#3B0A10] text-[#FAF6EE]"
        >
          {/* Blended Background Image on Right */}
          <div className="hidden md:block absolute right-0 top-0 bottom-0 w-1/2 pointer-events-none">
            <img
              src="/images/product6.png"
              alt="Shri Fragrance Sacred Incense Ritual"
              loading="lazy"
              className="w-full h-full object-cover object-center opacity-70"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#6B1520] via-[#6B1520]/55 to-transparent" />
            <div className="absolute -right-12 top-1/2 -translate-y-1/2 w-64 h-64 rounded-full border border-[#D4A853]/15 pointer-events-none" />
            <div className="absolute -right-4 top-1/2 -translate-y-1/2 w-48 h-48 rounded-full border border-[#D4A853]/20 pointer-events-none" />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
            <div className="flex flex-col md:flex-row items-center md:items-center gap-6 md:gap-10 max-w-2xl">
              <div className="text-[#D4A853] shrink-0">
                <LotusOutlineIcon className="w-16 h-12 sm:w-20 sm:h-14" />
              </div>

              <div className="text-center md:text-left">
                <h2
                  className="text-2xl sm:text-3xl font-bold text-[#FAF6EE]"
                  style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
                >
                  Our Brand Story
                </h2>
                <p className="mt-2.5 text-sm sm:text-base text-[#FAF6EE]/85 leading-relaxed max-w-lg">
                  A journey of devotion, fragrance and tradition since 1948, bringing temple
                  serenity and positivity to your home.
                </p>

                {storyExpanded && (
                  <p className="mt-3 text-xs sm:text-sm text-[#FAF6EE]/75 leading-relaxed max-w-lg border-t border-[#D4A853]/25 pt-3">
                    Handcrafted in small batches with Mysore sandalwood, Madurai jasmine, and
                    natural sacred resins trusted by 500+ South Indian temples across three
                    generations.
                  </p>
                )}

                <div className="mt-5">
                  <button
                    type="button"
                    onClick={() => setStoryExpanded((v) => !v)}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full border border-[#D4A853]/70 text-xs sm:text-sm font-medium text-[#FAF6EE] hover:bg-[#D4A853]/15 transition-colors cursor-pointer"
                  >
                    <span>{storyExpanded ? 'Show Less' : 'Know More'}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#D4A853]" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ====== 8. BEST SELLERS 3D CAROUSEL SECTION ====== */}
        <BestsellerCarousel3D
          products={bestSellerProducts}
          wishlist={wishlist}
          justAdded={justAdded}
          onQuickView={setQuickViewProduct}
          onToggleWishlist={handleToggleWishlist}
          onAddToCart={(p) => addToCart(p)}
        />
      </main>

      {/* ====== 9. ELEGANT MULTI-COLUMN FOOTER ====== */}
      <footer id="contact" className="bg-[#520F17] text-[#FAF6EE] border-t border-[#B88A3B]/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-8">
            {/* Brand Column */}
            <div className="lg:col-span-3 flex flex-col items-start">
              <LotusOutlineIcon className="w-11 h-8 text-[#D4A853] mb-2" />
              <h2
                className="text-lg font-semibold tracking-[0.08em] text-[#FAF6EE]"
                style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
              >
                SHRI FRAGRANCE
              </h2>
              <p className="text-xs text-[#FAF6EE]/70 mt-1">
                Fragrance for a Better Tomorrow
              </p>
              <div className="mt-4 space-y-1.5 text-xs text-[#FAF6EE]/70">
                <a
                  href="tel:+919876543210"
                  className="flex items-center gap-2 hover:text-[#D4A853] transition-colors"
                >
                  <Phone className="w-3.5 h-3.5 text-[#D4A853]" />
                  <span>+91 98765 43210</span>
                </a>
                <a
                  href="mailto:info@shrifragrance.com"
                  className="flex items-center gap-2 hover:text-[#D4A853] transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 text-[#D4A853]" />
                  <span>info@shrifragrance.com</span>
                </a>
              </div>
            </div>

            {/* Quick Links */}
            <div className="lg:col-span-2">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#E5C16C] mb-3.5">
                Quick Links
              </h3>
              <ul className="space-y-2 text-xs text-[#FAF6EE]/75">
                {[
                  { label: 'Home', href: '#home' },
                  { label: 'Shop', href: '/collection' },
                  { label: 'Our Story', href: '#heritage' },
                  { label: 'Contact', href: '#contact' },
                ].map((link) => (
                  <li key={link.label}>
                    <Link href={link.href} className="hover:text-[#D4A853] transition-colors">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Categories (Existing Catalog Categories Only) */}
            <div className="lg:col-span-2">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#E5C16C] mb-3.5">
                Categories
              </h3>
              <ul className="space-y-2 text-xs text-[#FAF6EE]/75">
                {[
                  { label: 'Bathis', href: '/collection?category=Bathis' },
                  { label: 'Cups', href: '/collection?category=Cups' },
                  { label: 'Combos', href: '/collection?category=Combos' },
                  { label: 'Best Sellers', href: '/collection?category=Best+Sellers' },
                ].map((cat) => (
                  <li key={cat.label}>
                    <Link href={cat.href} className="hover:text-[#D4A853] transition-colors">
                      {cat.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Customer Care (Existing Routes Only) */}
            <div className="lg:col-span-2">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#E5C16C] mb-3.5">
                Customer Care
              </h3>
              <ul className="space-y-2 text-xs text-[#FAF6EE]/75">
                {[
                  { label: 'My Account', href: '/dashboard' },
                  { label: 'Shopping Cart', href: '/cart' },
                  { label: 'Checkout', href: '/checkout' },
                  { label: 'Sign In', href: '/login' },
                ].map((care) => (
                  <li key={care.label}>
                    <Link href={care.href} className="hover:text-[#D4A853] transition-colors">
                      {care.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Stay Connected / Newsletter */}
            <div className="lg:col-span-3">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#E5C16C] mb-2">
                Stay Connected
              </h3>
              <p className="text-xs text-[#FAF6EE]/70 mb-3">
                Subscribe for spiritual updates
              </p>
              <form onSubmit={handleNewsletterSubmit} className="flex items-stretch gap-1.5">
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Enter your email"
                  aria-label="Enter your email"
                  className="flex-1 min-w-0 h-9 rounded-md border border-[#D4A853]/35 bg-[#3A0A10]/70 px-3 text-xs text-[#FAF6EE] placeholder:text-[#FAF6EE]/45 focus:outline-none focus:border-[#D4A853]"
                />
                <button
                  type="submit"
                  aria-label="Subscribe to newsletter"
                  className="h-9 w-9 rounded-md bg-[#C89B42] hover:bg-[#D4A853] text-[#3A0A10] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <ChevronsRight className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        </div>

        <div className="border-t border-[#FAF6EE]/10 py-4 px-4 text-center">
          <p className="text-[11px] text-[#FAF6EE]/60">
            © {new Date().getFullYear()} Shri Fragrance. All rights reserved.
          </p>
        </div>
      </footer>

      {/* ====== QUICK VIEW DIALOG ====== */}
      <Dialog open={!!quickViewProduct} onOpenChange={(open) => !open && setQuickViewProduct(null)}>
        <DialogContent className="max-w-lg bg-[#FAF6EE] border-[#B88A3B]/30">
          {quickViewProduct && (
            <>
              <DialogTitle className="sr-only">{quickViewProduct.name}</DialogTitle>
              <DialogDescription className="sr-only">
                {quickViewProduct.parentCategory} · ₹{quickViewProduct.price}
              </DialogDescription>
              <div className="flex flex-col sm:flex-row gap-5 p-1">
                <div className="flex-1 bg-white rounded-xl p-4 border border-[#B88A3B]/15 flex items-center justify-center aspect-square">
                  <img
                    src={quickViewProduct.image}
                    alt={quickViewProduct.name}
                    className="max-w-full max-h-full w-auto h-auto object-contain"
                  />
                </div>
                <div className="flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A5C38]">
                      {quickViewProduct.parentCategory} · {quickViewProduct.subcategory}
                    </p>
                    <h3
                      className="text-xl font-bold text-[#3D0D14]"
                      style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
                    >
                      {quickViewProduct.name}
                    </h3>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < Math.floor(quickViewProduct.rating)
                              ? 'fill-[#B88A3B] text-[#B88A3B]'
                              : 'text-[#B88A3B]/25'
                          }`}
                        />
                      ))}
                      <span className="text-[11px] text-[#7A5C38] ml-1.5 tabular-nums">
                        ({quickViewProduct.reviews})
                      </span>
                    </div>
                    <p className="text-xs text-[#7A5C38] flex items-center gap-1 pt-1">
                      <FlameKindling className="w-3.5 h-3.5 text-[#B88A3B]" />
                      {quickViewProduct.status}
                    </p>
                    <p className="text-2xl font-bold text-[#5E121B] tabular-nums pt-2">
                      ₹{quickViewProduct.price}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      onClick={() => {
                        setQuickViewProduct(null)
                        handleBuyNow(quickViewProduct)
                      }}
                      className="flex-1 bg-[#5E121B] text-[#FAF6EE] hover:bg-[#450B12] border border-[#B88A3B]/40 font-semibold h-11"
                    >
                      <Flame className="w-4 h-4 mr-1.5" /> Buy Now
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        addToCart(quickViewProduct)
                        setQuickViewProduct(null)
                      }}
                      className="flex-1 border-[#B88A3B]/40 text-[#5E121B] hover:bg-[#5E121B]/5 font-semibold h-11"
                    >
                      <ShoppingBag className="w-4 h-4 mr-1.5" /> Add to Bag
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
