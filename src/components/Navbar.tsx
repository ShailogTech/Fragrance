'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ShoppingBag,
  Search,
  Menu,
  X,
  ChevronDown,
  User,
  LogOut,
  LogIn,
  UserPlus,
  Home,
  Heart,
  Package,
  Loader2,
  ArrowRight,
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import Image from 'next/image'
import { MobileCategoryNav } from '@/components/MobileCategoryNav'
import { ProductImage } from '@/components/ProductImage'
import { useClientState } from '@/lib/client-state'
import {
  BRAND_LOGO_URL,
  getMegaMenuProducts,
  parseProductPrice,
  resolveProductImage,
  resolveProductOriginalPrice,
  searchCatalogProducts,
  type CategoryTreeNode,
  type SearchResultItem,
} from '@/lib/catalog-data'

// Top-level shop shortcuts shown directly below the mobile search bar,
// mirroring the categories available in the desktop navigation.
const MOBILE_SHOP_LINKS = [
  { label: 'All Products', href: '/collection' },
  { label: 'Best Sellers', href: '/collection?category=Best+Sellers' },
  { label: 'Agarbathis', href: '/collection?category=Agarbathis' },
  { label: 'Sambrani Cups', href: '/collection?category=Sambrani+Cups' },
  { label: 'Combos', href: '/collection?category=Combos' },
  { label: 'Gifts', href: '/gifts' },
  { label: 'Blog', href: '/blog' },
  { label: 'Our Story', href: '/our-story' },
] as const

export function Navbar() {
  const router = useRouter()
  const pathname = usePathname()
  const {
    session,
    cartCount,
    wishlistCount,
    isHydrated,
    catalogProducts,
    categoryTree,
    searchQuery,
    setSearchQuery,
    handleAuthLogout,
  } = useClientState()

  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    queueMicrotask(() => setMounted(true))
  }, [])

  const safeHydrated = mounted && isHydrated
  const displaySession = safeHydrated ? session : null
  const displayCartCount = safeHydrated ? cartCount : 0
  const displayWishlistCount = safeHydrated ? wishlistCount : 0

  const [shopMenuOpen, setShopMenuOpen] = useState(false)
  const [activeMegaCategory, setActiveMegaCategory] = useState<CategoryTreeNode['key']>('Agarbathis')
  const [activeMegaSub, setActiveMegaSub] = useState<string | null>(null)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const [mobileAccountOpen, setMobileAccountOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([])
  const [searchLoading, setSearchLoading] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)

  const headerRef = useRef<HTMLElement>(null)
  const mobileStickyRef = useRef<HTMLDivElement>(null)
  const desktopSearchContainerRef = useRef<HTMLDivElement>(null)
  const mobileSearchContainerRef = useRef<HTMLDivElement>(null)
  const desktopSearchRef = useRef<HTMLInputElement>(null)
  const mobileSearchRef = useRef<HTMLInputElement>(null)
  const searchCacheRef = useRef<Map<string, SearchResultItem[]>>(new Map())
  const searchSeqRef = useRef(0)
  const overlayHistoryPushedRef = useRef(false)
  const accountHoverRef = useRef(false)
  const megaCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Track topmost overlay for mobile/browser Back button closing
  const hasActiveOverlay =
    mobileMenuOpen ||
    shopMenuOpen ||
    accountMenuOpen ||
    mobileAccountOpen ||
    (suggestionsOpen && searchQuery.trim().length > 0)

  useEffect(() => {
    const updateNavHeight = () => {
      const target = window.innerWidth >= 1024 ? headerRef.current : mobileStickyRef.current
      if (target) {
        document.documentElement.style.setProperty('--shri-nav-h', `${target.getBoundingClientRect().height}px`)
      }
    }

    updateNavHeight()
    const observer = new ResizeObserver(updateNavHeight)
    if (headerRef.current) observer.observe(headerRef.current)
    if (mobileStickyRef.current) observer.observe(mobileStickyRef.current)
    window.addEventListener('resize', updateNavHeight)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', updateNavHeight)
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (hasActiveOverlay && !overlayHistoryPushedRef.current) {
      window.history.pushState({ ...(window.history.state || {}), __shriOverlay: true }, '')
      overlayHistoryPushedRef.current = true
    }
  }, [hasActiveOverlay])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const onPopState = () => {
      if (mobileMenuOpen) {
        overlayHistoryPushedRef.current = false
        setMobileMenuOpen(false)
        return
      }
      if (shopMenuOpen) {
        overlayHistoryPushedRef.current = false
        setShopMenuOpen(false)
        return
      }
      if (accountMenuOpen || mobileAccountOpen) {
        overlayHistoryPushedRef.current = false
        setAccountMenuOpen(false)
        setMobileAccountOpen(false)
        return
      }
      if (suggestionsOpen) {
        overlayHistoryPushedRef.current = false
        setSuggestionsOpen(false)
        setHighlightedIndex(-1)
      }
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [mobileMenuOpen, shopMenuOpen, accountMenuOpen, mobileAccountOpen, suggestionsOpen])

  const openMegaMenu = useCallback((catKey?: CategoryTreeNode['key']) => {
    if (megaCloseTimerRef.current) {
      clearTimeout(megaCloseTimerRef.current)
      megaCloseTimerRef.current = null
    }
    if (catKey) {
      setActiveMegaCategory(catKey)
      setActiveMegaSub(null)
    }
    setShopMenuOpen(true)
  }, [])

  const scheduleCloseMegaMenu = useCallback(() => {
    if (megaCloseTimerRef.current) clearTimeout(megaCloseTimerRef.current)
    megaCloseTimerRef.current = setTimeout(() => {
      setShopMenuOpen(false)
    }, 140)
  }, [])

  useEffect(() => {
    return () => {
      if (megaCloseTimerRef.current) clearTimeout(megaCloseTimerRef.current)
    }
  }, [])

  const closeOverlayWithoutNav = useCallback((closer: () => void) => {
    closer()
    if (
      typeof window !== 'undefined' &&
      overlayHistoryPushedRef.current &&
      window.history.state?.__shriOverlay
    ) {
      overlayHistoryPushedRef.current = false
      window.history.back()
    } else {
      overlayHistoryPushedRef.current = false
    }
  }, [])

  const closeOverlayForNav = useCallback(() => {
    if (megaCloseTimerRef.current) {
      clearTimeout(megaCloseTimerRef.current)
      megaCloseTimerRef.current = null
    }
    overlayHistoryPushedRef.current = false
    setMobileMenuOpen(false)
    setShopMenuOpen(false)
    setAccountMenuOpen(false)
    setMobileAccountOpen(false)
    setSuggestionsOpen(false)
    setHighlightedIndex(-1)
  }, [])

  const closeAccountMenus = useCallback(() => {
    setAccountMenuOpen(false)
    setMobileAccountOpen(false)
  }, [])

  // Close account & mega menus on navigation or outside click / Escape
  useEffect(() => {
    queueMicrotask(closeAccountMenus)
  }, [pathname, closeAccountMenus])

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      const el = e.target as Element | null
      if (!el?.closest?.('[data-account-menu]')) closeAccountMenus()
      if (!el?.closest?.('[data-mega-menu]')) setShopMenuOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeAccountMenus()
        setShopMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [closeAccountMenus])

  // Real-time debounced autocomplete search (cancels stale requests)
  useEffect(() => {
    const trimmed = searchQuery.trim()
    if (!trimmed) {
      queueMicrotask(() => {
        setSearchResults([])
        setSearchLoading(false)
        setHighlightedIndex(-1)
      })
      return
    }

    const cacheKey = trimmed.toLowerCase()
    const cached = searchCacheRef.current.get(cacheKey)
    if (cached) {
      queueMicrotask(() => {
        setSearchResults(cached)
        setSearchLoading(false)
        setHighlightedIndex(-1)
      })
      return
    }

    // Immediate local match while optional debounced API refresh runs
    const instant = searchCatalogProducts(catalogProducts, trimmed, 8)
    queueMicrotask(() => {
      setSearchResults(instant)
      setHighlightedIndex(-1)
    })

    const seq = ++searchSeqRef.current
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setSearchLoading(true)
      try {
        const res = await fetch(`/api/products?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        })
        if (seq !== searchSeqRef.current) return
        if (res.ok) {
          const data = (await res.json()) as { ok?: boolean; results?: SearchResultItem[] }
          if (seq === searchSeqRef.current && data.ok && Array.isArray(data.results)) {
            const limited = data.results.slice(0, 8)
            searchCacheRef.current.set(cacheKey, limited)
            setSearchResults(limited)
            setSearchLoading(false)
            return
          }
        }
        searchCacheRef.current.set(cacheKey, instant)
      } catch {
        // Ignore aborts; keep instant local results on offline/503
      } finally {
        if (seq === searchSeqRef.current) {
          setSearchLoading(false)
        }
      }
    }, 220)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [searchQuery, catalogProducts])

  // Close search dropdown on outside click
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node
      const inDesktop = desktopSearchContainerRef.current?.contains(target)
      const inMobile = mobileSearchContainerRef.current?.contains(target)
      if (!inDesktop && !inMobile) {
        setSuggestionsOpen(false)
        setHighlightedIndex(-1)
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [])

  const runSearch = useCallback(
    (rawQuery: string) => {
      const q = rawQuery.trim()
      setSuggestionsOpen(false)
      setHighlightedIndex(-1)
      if (pathname === '/') {
        if (q) {
          document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' })
        }
        return
      }
      if (pathname === '/collection') {
        const params = new URLSearchParams(window.location.search)
        if (q) params.set('q', q)
        else params.delete('q')
        const qs = params.toString()
        router.push(qs ? `/collection?${qs}` : '/collection', { scroll: false })
        document.getElementById('collection-grid')?.scrollIntoView({ behavior: 'smooth' })
        return
      }
      router.push(q ? `/collection?q=${encodeURIComponent(q)}` : '/collection')
      setSuggestionsOpen(false)
    },
    [pathname, router],
  )

  const handleSelectSuggestion = useCallback(
    (item: SearchResultItem) => {
      closeOverlayForNav()
      router.push(`/products/${item.id}`)
    },
    [closeOverlayForNav, router],
  )

  const handleSearchKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeOverlayWithoutNav(() => {
          setSuggestionsOpen(false)
          setHighlightedIndex(-1)
        })
        return
      }
      if (!suggestionsOpen || searchResults.length === 0) return

      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setHighlightedIndex((prev) => (prev + 1) % searchResults.length)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setHighlightedIndex((prev) => (prev <= 0 ? searchResults.length - 1 : prev - 1))
      } else if (e.key === 'Enter' && highlightedIndex >= 0 && searchResults[highlightedIndex]) {
        e.preventDefault()
        handleSelectSuggestion(searchResults[highlightedIndex])
      }
    },
    [closeOverlayWithoutNav, handleSelectSuggestion, highlightedIndex, searchResults, suggestionsOpen],
  )

  const handleSearchSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault()
      if (suggestionsOpen && highlightedIndex >= 0 && searchResults[highlightedIndex]) {
        handleSelectSuggestion(searchResults[highlightedIndex])
        return
      }
      runSearch(searchQuery)
    },
    [handleSelectSuggestion, highlightedIndex, runSearch, searchQuery, searchResults, suggestionsOpen],
  )

  const handleClearSearch = useCallback(() => {
    setSearchQuery('')
    setSearchResults([])
    setSuggestionsOpen(false)
    setHighlightedIndex(-1)
    if (pathname === '/collection') {
      const params = new URLSearchParams(window.location.search)
      params.delete('q')
      const qs = params.toString()
      router.replace(qs ? `/collection?${qs}` : '/collection', { scroll: false })
    }
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      desktopSearchRef.current?.focus()
    } else {
      mobileSearchRef.current?.focus()
    }
  }, [pathname, router, setSearchQuery])

  const renderSuggestionsDropdown = () => {
    const trimmed = searchQuery.trim()
    if (!suggestionsOpen || !trimmed) return null

    return (
      <div
        role="listbox"
        aria-label="Product search suggestions"
        className="absolute left-0 right-0 top-full z-[60] mt-2 max-h-[55vh] w-full overflow-hidden rounded-2xl border border-[#D4A853]/45 bg-[#FBF7F0] shadow-2xl"
      >
        <div className="px-3.5 py-2 border-b border-[#E6DAC4] flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#7A5C38] bg-white/80">
          <span>
            {searchLoading ? 'Searching...' : `${searchResults.length} matching ${searchResults.length === 1 ? 'product' : 'products'}`}
          </span>
          {searchLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#5E121B]" />}
        </div>

        {searchResults.length === 0 ? (
          <div className="px-4 py-6 text-center space-y-2 bg-white">
            <p className="text-sm font-medium text-[#5E121B]">
              No products found for &ldquo;{trimmed}&rdquo;.
            </p>
            <p className="text-xs text-[#7A5C38]">
              Try searching &ldquo;Sandal&rdquo;, &ldquo;Jasmine&rdquo;, &ldquo;Sambrani&rdquo;, or &ldquo;Agarbathis&rdquo;.
            </p>
            <Link
              href="/collection"
              onClick={closeOverlayForNav}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#5E121B] hover:text-[#9E6822] pt-1"
            >
              <span>Browse all products</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <ul className="max-h-[65vh] overflow-y-auto divide-y divide-[#E6DAC4]/75 bg-white">
            {searchResults.map((item, idx) => {
              const active = idx === highlightedIndex
              return (
                <li key={item.id} role="option" aria-selected={active}>
                  <button
                    type="button"
                    onClick={() => handleSelectSuggestion(item)}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    className={`w-full px-3.5 py-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                      active ? 'bg-[#FAF6EE]' : 'hover:bg-[#FAF6EE]/75'
                    }`}
                  >
                    <div className="relative w-12 h-12 rounded-lg bg-[#FAF6EE] border border-[#E6DAC4] shrink-0 overflow-hidden">
                      <ProductImage
                        src={item.image}
                        alt={item.name}
                        sizes="48px"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-[#2D1410] truncate">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-[#7A5C38] truncate">
                        {item.category} · {item.subcategory} ·{' '}
                        <span className={item.inStock ? 'text-emerald-700 font-medium' : 'text-red-600 font-medium'}>
                          {item.inStock ? 'In Stock' : 'Out of Stock'}
                        </span>
                      </p>
                      <p className="text-[11px] text-[#5A3A1E]/75 line-clamp-1">
                        {item.description}
                      </p>
                    </div>
                    <div className="flex items-baseline gap-1.5 shrink-0 tabular-nums">
                      <span className="text-xs sm:text-sm font-bold text-[#5E121B]">
                        ₹{item.price}
                      </span>
                      {item.originalPrice > item.price && (
                        <span className="text-[10px] sm:text-xs text-[#7A5C38] line-through">
                          ₹{item.originalPrice}
                        </span>
                      )}
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        {searchResults.length > 0 && (
          <button
            type="button"
            onClick={() => runSearch(searchQuery)}
            className="w-full px-3.5 py-2.5 bg-[#FAF6EE] border-t border-[#E6DAC4] text-xs font-semibold text-[#5E121B] hover:bg-[#F0E3CC] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>View all results for &ldquo;{trimmed}&rdquo;</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    )
  }

  const renderAccountMenuItems = (mobile = false) => {
    const itemClass = `flex items-center gap-3 px-4 ${
      mobile ? 'py-3 text-[15px]' : 'py-2.5 text-sm'
    } font-medium text-[#3D1D17] hover:bg-[#5E121B]/5 hover:text-[#5E121B] transition-colors`
    const countBadge = (
      <span className="inline-flex h-5 min-w-[22px] items-center justify-center rounded-full bg-[#B88A3B]/15 px-1.5 text-[11px] font-bold tabular-nums text-[#5E121B]">
        {displayWishlistCount}
      </span>
    )

    return (
      <>
        {displaySession ? (
          <>
            <div className="border-b border-[#E6DAC4] bg-white/60 px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9A6B2E]">
                Signed in
              </p>
              <p className="mt-0.5 truncate text-sm font-semibold text-[#5E121B]">
                {displaySession.name}
              </p>
              {displaySession.email && (
                <p className="truncate text-[11px] text-[#7A5C38]">{displaySession.email}</p>
              )}
            </div>

            <Link
              href={displaySession.role === 'admin' ? '/admin' : '/dashboard'}
              onClick={closeOverlayForNav}
              role="menuitem"
              className={itemClass}
            >
              <User className="h-[18px] w-[18px] shrink-0 text-[#9A6B2E]" />
              <span>{displaySession.role === 'admin' ? 'Admin Dashboard' : 'My Account'}</span>
            </Link>

            <Link
              href="/dashboard?tab=orders"
              onClick={closeOverlayForNav}
              role="menuitem"
              className={itemClass}
            >
              <Package className="h-[18px] w-[18px] shrink-0 text-[#9A6B2E]" />
              <span>Order History</span>
            </Link>

            <Link
              href="/wishlist"
              onClick={closeOverlayForNav}
              role="menuitem"
              className={itemClass}
            >
              <Heart
                className={`h-[18px] w-[18px] shrink-0 text-[#9A6B2E] ${
                  displayWishlistCount > 0 ? 'fill-current text-[#8A2430]' : ''
                }`}
              />
              <span className="flex-1">Wishlist</span>
              {countBadge}
            </Link>

            <div className="my-1 border-t border-[#E6DAC4]" />

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                closeAccountMenus()
                handleAuthLogout()
              }}
              className={`${itemClass} w-full cursor-pointer text-left text-[#8A2430] hover:bg-[#8A2430]/5 hover:text-[#8A2430]`}
            >
              <LogOut className="h-[18px] w-[18px] shrink-0" />
              <span>Sign Out</span>
            </button>
          </>
        ) : (
          <>
            <Link href="/login" onClick={closeOverlayForNav} role="menuitem" className={itemClass}>
              <LogIn className="h-[18px] w-[18px] shrink-0 text-[#9A6B2E]" />
              <span>Sign In</span>
            </Link>

            <Link href="/signup" onClick={closeOverlayForNav} role="menuitem" className={itemClass}>
              <UserPlus className="h-[18px] w-[18px] shrink-0 text-[#9A6B2E]" />
              <span>Create Account</span>
            </Link>

            <div className="my-1 border-t border-[#E6DAC4]" />

            <Link
              href="/wishlist"
              onClick={closeOverlayForNav}
              role="menuitem"
              className={itemClass}
            >
              <Heart
                className={`h-[18px] w-[18px] shrink-0 text-[#9A6B2E] ${
                  displayWishlistCount > 0 ? 'fill-current text-[#8A2430]' : ''
                }`}
              />
              <span className="flex-1">Wishlist</span>
              {countBadge}
            </Link>
          </>
        )}
      </>
    )
  }

  return (
    <>
      <header ref={headerRef} className="sticky inset-x-0 top-0 z-40 hidden w-full border-b border-[#E6DAC4] bg-[#FBF7F0]/95 shadow-[0_1px_0_rgba(184,138,59,0.08)] backdrop-blur-md lg:block">
        {/* ================= DESKTOP HEADER (two spacious rows, Nirmalaya-inspired) ================= */}
        <div className="hidden lg:block">
          {/* Row 1: Brand, large search bar, Account menu + Cart */}
          <div className="mx-auto flex h-[76px] max-w-[1440px] items-center gap-6 px-6 xl:gap-8 xl:px-10">
            <Link
              href="/"
              onClick={closeOverlayForNav}
              className="flex shrink-0 items-center gap-3"
              aria-label="Shri Fragrance Home"
            >
              <Image
                src={BRAND_LOGO_URL}
                alt="Shri Fragrance"
                width={56}
                height={44}
                priority
                className="h-11 w-auto shrink-0 object-contain xl:h-12"
              />
              <span className="flex flex-col leading-none">
                <span className="whitespace-nowrap text-[17px] font-semibold tracking-[0.08em] text-[#5E121B] xl:text-[19px]">
                  SHRI FRAGRANCE
                </span>
                <span className="mt-1.5 text-[9.5px] font-semibold uppercase tracking-[0.24em] text-[#9A6B2E] xl:text-[10.5px]">
                  Since 2025
                </span>
              </span>
            </Link>

            {/* Large Desktop Live Search Bar */}
            <div
              ref={desktopSearchContainerRef}
              className="relative mx-auto min-w-0 max-w-[640px] flex-1"
            >
              <form
                onSubmit={handleSearchSubmit}
                className="relative flex items-center"
                role="search"
                aria-label="Search products"
              >
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#8A6A45]"
                />
                <Input
                  ref={desktopSearchRef}
                  type="text"
                  placeholder="Search for products, fragrances or categories..."
                  value={searchQuery}
                  onFocus={() => {
                    if (searchQuery.trim()) setSuggestionsOpen(true)
                  }}
                  onChange={(e) => {
                    const nextVal = e.target.value
                    setSearchQuery(nextVal)
                    setSuggestionsOpen(nextVal.trim().length > 0)
                    if (pathname === '/collection' && nextVal.trim() === '') {
                      const params = new URLSearchParams(window.location.search)
                      if (params.has('q')) {
                        params.delete('q')
                        const qs = params.toString()
                        router.replace(qs ? `/collection?${qs}` : '/collection', {
                          scroll: false,
                        })
                      }
                    }
                  }}
                  onKeyDown={handleSearchKeyDown}
                  aria-label="Search fragrances and categories"
                  aria-expanded={suggestionsOpen && searchQuery.trim().length > 0}
                  aria-autocomplete="list"
                  className="h-[52px] w-full rounded-full border-2 border-[#D4A853]/45 bg-white pl-[52px] pr-28 text-[15px] text-[#2D1410] shadow-[0_6px_18px_-12px_rgba(94,18,27,0.35)] transition-colors placeholder:text-[#7A5C38]/70 focus:border-[#5E121B] xl:text-base"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    aria-label="Clear search"
                    title="Clear search"
                    className="absolute right-[54px] top-1/2 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#7A5C38] transition-colors hover:bg-[#B88A3B]/10 hover:text-[#5E121B]"
                  >
                    <X className="h-[18px] w-[18px]" />
                  </button>
                )}
                <button
                  type="submit"
                  aria-label="Search"
                  title="Search products"
                  className="absolute right-1.5 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-[#5E121B] text-[#FAF6EE] transition-colors hover:bg-[#450B12]"
                >
                  <Search className="h-[18px] w-[18px]" />
                </button>
              </form>
              {renderSuggestionsDropdown()}
            </div>

            {/* Right: Account menu (contains Wishlist + Sign Out) + Cart */}
            <div className="flex shrink-0 items-center gap-2 xl:gap-3">
              <div
                className="relative"
                data-account-menu
                onMouseEnter={() => {
                  accountHoverRef.current = true
                  setAccountMenuOpen(true)
                }}
                onMouseLeave={() => {
                  accountHoverRef.current = false
                  setAccountMenuOpen(false)
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    // When hover already opened the menu, a click should keep it
                    // open instead of toggling it shut; keyboard clicks still toggle.
                    if (accountHoverRef.current) {
                      setAccountMenuOpen(true)
                      return
                    }
                    setAccountMenuOpen((v) => !v)
                  }}
                  aria-label="Account menu"
                  aria-haspopup="menu"
                  aria-expanded={accountMenuOpen}
                  className={`inline-flex h-12 cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 text-left transition-colors xl:px-4 ${
                    accountMenuOpen
                      ? 'border-[#B88A3B]/70 bg-white text-[#5E121B] shadow-sm'
                      : 'border-[#E6DAC4] bg-white/65 text-[#3D1D17] hover:border-[#D4A853]/60 hover:bg-white'
                  }`}
                >
                  <span className="relative inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#5E121B]/8 text-[#5E121B]">
                    <User className="h-[20px] w-[20px] shrink-0" />
                    {displayWishlistCount > 0 && (
                      <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B88A3B] px-1 text-[9px] font-bold leading-none text-white tabular-nums">
                        {displayWishlistCount}
                      </span>
                    )}
                  </span>
                  <span className="flex flex-col leading-tight">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8A6A45]">
                      Account
                    </span>
                    <span className="whitespace-nowrap text-[13px] font-semibold text-[#5E121B] xl:text-sm">
                      {displaySession
                        ? displaySession.role === 'admin'
                          ? 'Admin'
                          : 'My Account'
                        : 'Sign In'}
                    </span>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#8A6A45] transition-transform duration-200 ${
                      accountMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {accountMenuOpen && (
                  <div className="absolute right-0 top-full z-50 w-72 pt-2">
                    <div
                      role="menu"
                      aria-label="Account options"
                      className="overflow-hidden rounded-2xl border border-[#E6DAC4] bg-[#FBF7F0] shadow-xl"
                    >
                      {renderAccountMenuItems()}
                    </div>
                  </div>
                )}
              </div>

              <Link
                href="/cart"
                onClick={closeOverlayForNav}
                aria-label="Shopping Cart"
                className="inline-flex h-12 items-center gap-2.5 rounded-xl border border-[#E6DAC4] bg-white/65 px-3.5 text-[#3D1D17] transition-colors hover:border-[#D4A853]/60 hover:bg-white hover:text-[#5E121B] xl:px-4"
              >
                <span className="relative inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#5E121B]/8 text-[#5E121B]">
                  <ShoppingBag className="h-[20px] w-[20px] shrink-0" />
                  <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#5E121B] px-1 text-[9px] font-bold leading-none text-[#FAF6EE] tabular-nums">
                    {displayCartCount}
                  </span>
                </span>
                <span className="flex flex-col leading-tight">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8A6A45]">
                    Your Bag
                  </span>
                  <span className="whitespace-nowrap text-[13px] font-semibold text-[#5E121B] xl:text-sm">
                    Cart
                  </span>
                </span>
              </Link>
            </div>
          </div>

          {/* Row 2: Spacious primary navigation + Full-Width Sadhna-Style Mega Menu */}
          <nav
            aria-label="Primary Navigation"
            data-mega-menu
            onMouseLeave={scheduleCloseMegaMenu}
            className="relative border-t border-[#E6DAC4]/70"
          >
            <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-center gap-x-5 px-6 xl:gap-x-7 xl:px-10 2xl:gap-x-8">
              <Link
                href="/"
                onMouseEnter={() => setShopMenuOpen(false)}
                onClick={closeOverlayForNav}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-1 py-2.5 text-[15px] font-medium transition-colors xl:text-base ${
                  pathname === '/'
                    ? 'border-[#B88A3B] text-[#5E121B]'
                    : 'border-transparent text-[#3D1D17] hover:border-[#B88A3B] hover:text-[#5E121B]'
                }`}
              >
                <Home className="h-[17px] w-[17px] shrink-0" />
                <span>Home</span>
              </Link>

              <button
                type="button"
                onMouseEnter={() => openMegaMenu('Best Sellers')}
                onFocus={() => openMegaMenu('Best Sellers')}
                onClick={() => (shopMenuOpen ? setShopMenuOpen(false) : openMegaMenu('Best Sellers'))}
                aria-expanded={shopMenuOpen}
                aria-haspopup="true"
                className={`inline-flex cursor-pointer items-center gap-1 whitespace-nowrap border-b-2 px-1 py-2.5 text-[15px] font-medium transition-colors xl:text-base ${
                  shopMenuOpen || pathname === '/collection'
                    ? 'border-[#B88A3B] text-[#5E121B]'
                    : 'border-transparent text-[#3D1D17] hover:border-[#B88A3B] hover:text-[#5E121B]'
                }`}
              >
                <span>Shop</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 opacity-70 transition-transform duration-200 ${
                    shopMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <div
                className="inline-flex items-center"
                onMouseEnter={() => openMegaMenu('Agarbathis')}
              >
                <Link
                  href="/collection?category=Agarbathis"
                  onFocus={() => openMegaMenu('Agarbathis')}
                  onClick={closeOverlayForNav}
                  className={`whitespace-nowrap border-b-2 px-1 py-2.5 text-[15px] font-medium transition-colors xl:text-base ${
                    shopMenuOpen && activeMegaCategory === 'Agarbathis'
                      ? 'border-[#B88A3B] text-[#5E121B]'
                      : 'border-transparent text-[#3D1D17] hover:border-[#B88A3B] hover:text-[#5E121B]'
                  }`}
                >
                  Agarbathis
                </Link>
                <button
                  type="button"
                  onClick={() =>
                    shopMenuOpen && activeMegaCategory === 'Agarbathis'
                      ? setShopMenuOpen(false)
                      : openMegaMenu('Agarbathis')
                  }
                  aria-label="Toggle Agarbathis mega menu"
                  aria-expanded={shopMenuOpen && activeMegaCategory === 'Agarbathis'}
                  className="-ml-1 cursor-pointer p-1.5 text-[#3D1D17] hover:text-[#5E121B]"
                >
                  <ChevronDown
                    className={`h-4 w-4 opacity-70 transition-transform duration-200 ${
                      shopMenuOpen && activeMegaCategory === 'Agarbathis' ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>

              <Link
                href="/collection?category=Sambrani+Cups"
                onMouseEnter={() => openMegaMenu('Sambrani Cups')}
                onFocus={() => openMegaMenu('Sambrani Cups')}
                onClick={closeOverlayForNav}
                className={`whitespace-nowrap border-b-2 px-1 py-2.5 text-[15px] font-medium transition-colors xl:text-base ${
                  shopMenuOpen && activeMegaCategory === 'Sambrani Cups'
                    ? 'border-[#B88A3B] text-[#5E121B]'
                    : 'border-transparent text-[#3D1D17] hover:border-[#B88A3B] hover:text-[#5E121B]'
                }`}
              >
                Sambrani Cups
              </Link>

              <Link
                href="/collection?category=Combos"
                onMouseEnter={() => openMegaMenu('Combos')}
                onFocus={() => openMegaMenu('Combos')}
                onClick={closeOverlayForNav}
                className={`whitespace-nowrap border-b-2 px-1 py-2.5 text-[15px] font-medium transition-colors xl:text-base ${
                  shopMenuOpen && activeMegaCategory === 'Combos'
                    ? 'border-[#B88A3B] text-[#5E121B]'
                    : 'border-transparent text-[#3D1D17] hover:border-[#B88A3B] hover:text-[#5E121B]'
                }`}
              >
                Combos
              </Link>

              <Link
                href="/gifts"
                onMouseEnter={() => setShopMenuOpen(false)}
                onClick={closeOverlayForNav}
                className={`whitespace-nowrap border-b-2 px-1 py-2.5 text-[15px] font-medium transition-colors xl:text-base ${
                  pathname === '/gifts'
                    ? 'border-[#B88A3B] text-[#5E121B]'
                    : 'border-transparent text-[#3D1D17] hover:border-[#B88A3B] hover:text-[#5E121B]'
                }`}
              >
                Gifts
              </Link>

              <Link
                href="/blog"
                onMouseEnter={() => setShopMenuOpen(false)}
                onClick={closeOverlayForNav}
                className={`whitespace-nowrap border-b-2 px-1 py-2.5 text-[15px] font-medium transition-colors xl:text-base ${
                  pathname.startsWith('/blog')
                    ? 'border-[#B88A3B] text-[#5E121B]'
                    : 'border-transparent text-[#3D1D17] hover:border-[#B88A3B] hover:text-[#5E121B]'
                }`}
              >
                Blog
              </Link>

              <Link
                href="/our-story"
                onMouseEnter={() => setShopMenuOpen(false)}
                onClick={closeOverlayForNav}
                className={`whitespace-nowrap border-b-2 px-1 py-2.5 text-[15px] font-medium transition-colors xl:text-base ${
                  pathname === '/our-story'
                    ? 'border-[#B88A3B] text-[#5E121B]'
                    : 'border-transparent text-[#3D1D17] hover:border-[#B88A3B] hover:text-[#5E121B]'
                }`}
              >
                Our Story
              </Link>

              <Link
                href="/#contact"
                onMouseEnter={() => setShopMenuOpen(false)}
                onClick={(e) => {
                  if (pathname === '/') {
                    e.preventDefault()
                    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' })
                  }
                  closeOverlayForNav()
                }}
                className="whitespace-nowrap border-b-2 border-transparent px-1 py-2.5 text-[15px] font-medium text-[#3D1D17] transition-colors hover:border-[#B88A3B] hover:text-[#5E121B] xl:text-base"
              >
                Contact
              </Link>
            </div>

            {/* Full-Width Sadhna-Style Interactive Mega Menu */}
            <AnimatePresence>
              {shopMenuOpen && (() => {
                const activeNode =
                  categoryTree.find((n) => n.key === activeMegaCategory) ?? categoryTree[0]
                const featuredProducts = activeNode
                  ? getMegaMenuProducts(catalogProducts, activeNode.key, activeMegaSub, 4)
                  : []

                return (
                  <motion.div
                    key="desktop-mega-menu"
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    onMouseEnter={() => openMegaMenu()}
                    onMouseLeave={scheduleCloseMegaMenu}
                    role="region"
                    aria-label="Category Mega Menu"
                    className="absolute inset-x-0 top-full z-50 border-y border-[#D4A853]/35 bg-gradient-to-b from-[#4F0916] via-[#5E121B] to-[#38060E] text-[#FAF6EE] shadow-[0_24px_60px_-20px_rgba(31,5,10,0.85)]"
                  >
                    <div className="mx-auto max-w-[1440px] px-6 py-7 xl:px-10">
                      <div className="grid grid-cols-12 gap-6 xl:gap-8">
                        {/* LEFT: Main Product Categories */}
                        <div className="col-span-3 border-r border-[#D4A853]/25 pr-5">
                          <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#E5C16C]">
                            Categories
                          </p>
                          <ul className="space-y-1">
                            {categoryTree.map((node) => {
                              const isSelected = activeNode?.key === node.key
                              return (
                                <li key={node.key} className="relative">
                                  <Link
                                    href={node.href}
                                    onMouseEnter={() => {
                                      setActiveMegaCategory(node.key)
                                      setActiveMegaSub(null)
                                    }}
                                    onFocus={() => {
                                      setActiveMegaCategory(node.key)
                                      setActiveMegaSub(null)
                                    }}
                                    onClick={closeOverlayForNav}
                                    className={`relative z-10 flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors duration-200 ${
                                      isSelected
                                        ? 'text-[#FAF6EE]'
                                        : 'text-[#FAF6EE]/85 hover:bg-white/5 hover:text-white'
                                    }`}
                                  >
                                    {isSelected && (
                                      <motion.span
                                        layoutId="megaActiveCategory"
                                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                                        className="absolute inset-0 -z-10 rounded-xl bg-[#7A2030] shadow-xs ring-1 ring-[#D4A853]/55"
                                      />
                                    )}
                                    <span className="truncate">{node.label}</span>
                                    <span className="inline-flex items-center gap-1.5 shrink-0">
                                      <span className="text-[11px] font-medium text-[#E5C16C] tabular-nums">
                                        {node.count}
                                      </span>
                                      <ArrowRight
                                        className={`h-3.5 w-3.5 text-[#E5C16C] transition-transform duration-200 ${
                                          isSelected ? 'translate-x-0.5' : ''
                                        }`}
                                      />
                                    </span>
                                  </Link>
                                </li>
                              )
                            })}
                          </ul>
                        </div>

                        {/* CENTER: Related Subcategories & Collections */}
                        <div className="col-span-4 border-r border-[#D4A853]/25 pr-5">
                          <div className="mb-3 flex items-center justify-between gap-2">
                            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#E5C16C]">
                              {activeNode ? `${activeNode.label} Collections` : 'Collections'}
                            </p>
                            {activeNode && (
                              <Link
                                href={activeNode.href}
                                onClick={closeOverlayForNav}
                                className="text-xs font-semibold text-[#E5C16C] hover:underline"
                              >
                                Explore all →
                              </Link>
                            )}
                          </div>

                          <AnimatePresence mode="wait">
                            <motion.div
                              key={activeNode?.key ?? 'none'}
                              initial={{ opacity: 0, x: 8 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, x: -6 }}
                              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                            >
                              {activeNode && activeNode.children.length > 0 ? (
                                <div className="grid grid-cols-1 gap-1.5 max-h-[300px] overflow-y-auto pr-1">
                                  <Link
                                    href={activeNode.href}
                                    onMouseEnter={() => setActiveMegaSub(null)}
                                    onClick={closeOverlayForNav}
                                    className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                                      activeMegaSub === null
                                        ? 'bg-white/12 text-[#E5C16C]'
                                        : 'text-[#FAF6EE]/85 hover:bg-white/10'
                                    }`}
                                  >
                                    <span>All {activeNode.label}</span>
                                    <span className="tabular-nums text-[#E5C16C]">{activeNode.count}</span>
                                  </Link>

                                  {activeNode.children.map((sub) => {
                                    const subActive = activeMegaSub === sub.label
                                    return (
                                      <div key={sub.label} className="space-y-1">
                                        <Link
                                          href={sub.href}
                                          onMouseEnter={() => setActiveMegaSub(sub.label)}
                                          onFocus={() => setActiveMegaSub(sub.label)}
                                          onClick={closeOverlayForNav}
                                          className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150 ${
                                            subActive
                                              ? 'bg-white/12 text-white ring-1 ring-[#D4A853]/35 translate-x-0.5'
                                              : 'text-[#FAF6EE]/90 hover:bg-white/10 hover:text-white'
                                          }`}
                                        >
                                          <span className="truncate">{sub.label}</span>
                                          {sub.count > 0 && (
                                            <span className="text-[11px] text-[#E5C16C] tabular-nums">
                                              {sub.count}
                                            </span>
                                          )}
                                        </Link>

                                        {sub.children && sub.children.length > 0 && (
                                          <div className="ml-3 flex flex-wrap gap-1.5 border-l border-[#D4A853]/30 pl-3 py-0.5">
                                            {sub.children.map((nested) => (
                                              <Link
                                                key={nested.label}
                                                href={nested.href}
                                                onMouseEnter={() => setActiveMegaSub(nested.label)}
                                                onFocus={() => setActiveMegaSub(nested.label)}
                                                onClick={closeOverlayForNav}
                                                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                                                  activeMegaSub === nested.label
                                                    ? 'border-[#E5C16C] bg-[#E5C16C] text-[#3D0D14]'
                                                    : 'border-[#D4A853]/35 bg-[#440914]/80 text-[#FAF6EE]/90 hover:border-[#E5C16C]'
                                                }`}
                                              >
                                                {nested.label}
                                              </Link>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    )
                                  })}
                                </div>
                              ) : (
                                <div className="rounded-xl border border-[#D4A853]/25 bg-[#440914]/70 p-4 text-xs text-[#FAF6EE]/85 leading-relaxed">
                                  <p className="font-semibold text-[#E5C16C] mb-1">
                                    Complete Shri Fragrance Catalog
                                  </p>
                                  <p>
                                    Browse all {activeNode?.count ?? catalogProducts.length} handcrafted,
                                    charcoal-free temple agarbathis, sambrani cups, and pooja combos.
                                  </p>
                                </div>
                              )}
                            </motion.div>
                          </AnimatePresence>
                        </div>

                        {/* RIGHT: 2-4 Dynamic Product Image Cards */}
                        <div className="col-span-5">
                          <div className="mb-3 flex items-center justify-between gap-2">
                            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#E5C16C]">
                              {activeMegaSub
                                ? `${activeMegaSub} Highlights`
                                : activeNode
                                  ? `Featured ${activeNode.label}`
                                  : 'Featured Products'}
                            </p>
                            <span className="text-[11px] text-[#FAF6EE]/70">
                              Click any product to view details
                            </span>
                          </div>

                          <AnimatePresence mode="wait">
                            <motion.div
                              key={`${activeNode?.key ?? 'all'}-${activeMegaSub ?? 'root'}`}
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.16 }}
                              className="grid grid-cols-2 xl:grid-cols-4 gap-3"
                            >
                              {featuredProducts.map((p, idx) => {
                                const priceNum = parseProductPrice(p.price)
                                const mrpNum = resolveProductOriginalPrice(p, priceNum)
                                return (
                                  <motion.div
                                    key={p.id}
                                    initial={{ opacity: 0, y: 10, scale: 0.97 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    transition={{
                                      duration: 0.22,
                                      delay: idx * 0.04,
                                      ease: [0.22, 1, 0.36, 1],
                                    }}
                                  >
                                    <Link
                                      href={`/products/${p.id}`}
                                      onClick={closeOverlayForNav}
                                      className="group block h-full rounded-xl border border-[#D4A853]/35 bg-[#FFFDF8] p-2.5 text-[#2D1410] shadow-md transition-all duration-200 hover:-translate-y-1 hover:border-[#E5C16C] hover:shadow-xl"
                                    >
                                      <div className="relative aspect-square w-full rounded-lg bg-[#FAF6EE] border border-[#E6DAC4] overflow-hidden p-1.5 mb-2">
                                        <ProductImage
                                          src={resolveProductImage(p, idx)}
                                          alt={p.name}
                                          sizes="140px"
                                          fit="contain"
                                          className="transition-transform duration-300 group-hover:scale-105"
                                        />
                                      </div>
                                      <p className="text-xs font-bold text-[#3D0D14] line-clamp-2 leading-snug min-h-[2rem] group-hover:text-[#5E121B]">
                                        {p.name}
                                      </p>
                                      <div className="mt-1 flex items-baseline gap-1.5">
                                        <span className="text-xs font-extrabold text-[#5E121B] tabular-nums">
                                          ₹{priceNum}
                                        </span>
                                        {mrpNum > priceNum && (
                                          <span className="text-[10px] text-[#7A5C38] line-through tabular-nums">
                                            ₹{mrpNum}
                                          </span>
                                        )}
                                      </div>
                                    </Link>
                                  </motion.div>
                                )
                              })}
                            </motion.div>
                          </AnimatePresence>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )
              })()}
            </AnimatePresence>
          </nav>
        </div>
      </header>

      {/* ================= MOBILE & TABLET HEADER ================= */}
      {/* Row 1: Top bar scrolls off naturally when scrolling down */}
      <div className={`relative w-full bg-[#FBF7F0]/95 lg:hidden ${mobileAccountOpen ? 'z-[60]' : 'z-40'}`}>
        <div className="mx-auto flex h-11 max-w-[1440px] items-center justify-between gap-2 px-2.5 sm:px-4">
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open menu"
                title="Open menu"
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#5E121B] transition-colors hover:bg-[#5E121B]/5 sm:w-auto sm:gap-1.5 sm:px-2.5 sm:text-xs sm:font-semibold"
              >
                <Menu className="h-[18px] w-[18px]" />
                <span className="hidden sm:inline">Menu</span>
              </button>

              <Link
                href="/"
                onClick={closeOverlayForNav}
                className="flex min-w-0 shrink items-center gap-1.5"
                aria-label="Shri Fragrance Home"
              >
                <Image
                  src={BRAND_LOGO_URL}
                  alt="Shri Fragrance"
                  width={36}
                  height={30}
                  priority
                  className="h-7 w-auto shrink-0 object-contain sm:h-8"
                />
                <span className="flex min-w-0 flex-col leading-none">
                  <span className="truncate text-[13px] font-semibold tracking-[0.04em] text-[#5E121B] sm:text-[15px]">
                    SHRI FRAGRANCE
                  </span>
                </span>
              </Link>
            </div>

            <div className="flex shrink-0 items-center gap-0.5">
              <div className="relative" data-account-menu>
                <button
                  type="button"
                  onClick={() => setMobileAccountOpen((value) => !value)}
                  aria-label="Account menu"
                  aria-haspopup="menu"
                  aria-expanded={mobileAccountOpen}
                  className="relative inline-flex h-8 w-8 items-center justify-center rounded-full text-[#5E121B] transition-colors hover:bg-[#5E121B]/5"
                >
                  <User className="h-[18px] w-[18px]" />
                  {displayWishlistCount > 0 && (
                    <span className="absolute right-0 top-0 inline-flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#B88A3B] px-1 text-[8px] font-bold text-white">
                      {displayWishlistCount}
                    </span>
                  )}
                </button>
                {mobileAccountOpen && (
                  <div className="absolute right-0 top-full z-[70] mt-1.5 w-64 overflow-hidden rounded-xl border border-[#E6DAC4] bg-[#FBF7F0] shadow-2xl">
                    <div role="menu" aria-label="Account options">{renderAccountMenuItems(true)}</div>
                  </div>
                )}
              </div>

              <Link
                href="/cart"
                onClick={closeOverlayForNav}
                aria-label="Shopping Cart"
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-full text-[#5E121B] transition-colors hover:bg-[#5E121B]/5"
              >
                <ShoppingBag className="h-[18px] w-[18px]" />
                {displayCartCount > 0 && (
                  <span className="absolute right-0 top-0 inline-flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#5E121B] px-1 text-[8px] font-bold text-[#FAF6EE]">
                    {displayCartCount}
                  </span>
                )}
              </Link>
            </div>
          </div>
      </div>

      {/* Row 2: Search bar stays sticky at top-0 when scrolling down */}
      <div
        ref={(node) => {
          mobileStickyRef.current = node
          mobileSearchContainerRef.current = node
        }}
        className="sticky inset-x-0 top-0 z-50 w-full border-b border-[#E6DAC4] bg-[#FBF7F0]/95 px-2.5 py-1.5 backdrop-blur-md sm:px-4 lg:hidden"
      >
            <div className="relative">
              <form
                onSubmit={handleSearchSubmit}
                className="relative min-w-0 flex-1"
                role="search"
                aria-label="Search products"
              >
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8A6A45]"
                />
                <Input
                  ref={mobileSearchRef}
                  type="text"
                  placeholder="Search products & categories"
                  value={searchQuery}
                  onFocus={() => {
                    if (searchQuery.trim()) setSuggestionsOpen(true)
                  }}
                  onChange={(e) => {
                    const nextVal = e.target.value
                    setSearchQuery(nextVal)
                    setSuggestionsOpen(nextVal.trim().length > 0)
                    if (pathname === '/collection' && nextVal.trim() === '') {
                      const params = new URLSearchParams(window.location.search)
                      if (params.has('q')) {
                        params.delete('q')
                        const qs = params.toString()
                        router.replace(qs ? `/collection?${qs}` : '/collection', { scroll: false })
                      }
                    }
                  }}
                  onKeyDown={handleSearchKeyDown}
                  aria-label="Search fragrances and categories"
                  aria-expanded={suggestionsOpen && searchQuery.trim().length > 0}
                  aria-autocomplete="list"
                  className="h-9 rounded-full border border-[#E6DAC4] bg-white pl-8.5 pr-16 text-[13px] text-[#2D1410] shadow-none transition-colors placeholder:text-[#7A5C38]/65 focus:border-[#5E121B]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    aria-label="Clear search"
                    title="Clear search"
                    className="absolute right-8.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[#7A5C38] transition-colors hover:bg-[#B88A3B]/10 hover:text-[#5E121B]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="submit"
                  aria-label="Search"
                  title="Search products"
                  className="absolute right-1 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-[#5E121B] text-[#FAF6EE] transition-colors hover:bg-[#450B12]"
                >
                  <Search className="h-3.5 w-3.5" />
                </button>
              </form>
              {renderSuggestionsDropdown()}
            </div>
      </div>

      {/* Row 3: Category shortcuts scroll away with content, leaving only the search bar pinned */}
      <div className="w-full border-b border-[#E6DAC4] bg-[#FBF7F0]/95 px-2.5 pb-2 pt-1.5 sm:px-4 lg:hidden">
            <nav
              aria-label="Shop by category"
              className="-mx-2.5 overflow-x-auto overscroll-x-contain px-2.5 [scrollbar-width:none] sm:-mx-4 sm:px-4 [&::-webkit-scrollbar]:hidden"
            >
              <div className="flex w-max items-center gap-1">
                {MOBILE_SHOP_LINKS.map((link) => {
                  const isActive = link.href === '/blog'
                    ? pathname.startsWith('/blog')
                    : pathname === link.href
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={closeOverlayForNav}
                      aria-current={isActive ? 'page' : undefined}
                      className={`inline-flex h-[26px] shrink-0 items-center whitespace-nowrap rounded-full border px-2.5 text-[11px] font-medium transition-colors ${
                        isActive
                          ? 'border-[#5E121B] bg-[#5E121B] text-[#FAF6EE]'
                          : 'border-[#E6DAC4]/80 bg-white/80 text-[#5E121B] hover:border-[#D4A853]/70 hover:bg-white'
                      }`}
                    >
                      {link.label}
                    </Link>
                  )
                })}
              </div>
            </nav>
      </div>

      <MobileCategoryNav
        open={mobileMenuOpen}
        onClose={() => closeOverlayWithoutNav(() => setMobileMenuOpen(false))}
        onNavigateCleanup={closeOverlayForNav}
        categoryTree={categoryTree}
        catalogProducts={catalogProducts}
      />
    </>
  )
}
