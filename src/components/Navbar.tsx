'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  ShoppingBag,
  Search,
  Menu,
  X,
  ChevronDown,
  User,
  LogOut,
  Home,
  Heart,
  Loader2,
  ArrowRight,
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import Image from 'next/image'
import { MobileCategoryNav } from '@/components/MobileCategoryNav'
import { useClientState } from '@/lib/client-state'
import {
  AGARBATHIS_SUBCATEGORIES,
  BRAND_LOGO_URL,
  searchCatalogProducts,
  type SearchResultItem,
} from '@/lib/catalog-data'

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
  const [agarbathiesMenuOpen, setAgarbathiesMenuOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([])
  const [searchLoading, setSearchLoading] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)

  const desktopSearchContainerRef = useRef<HTMLDivElement>(null)
  const mobileSearchContainerRef = useRef<HTMLDivElement>(null)
  const desktopSearchRef = useRef<HTMLInputElement>(null)
  const mobileSearchRef = useRef<HTMLInputElement>(null)
  const searchCacheRef = useRef<Map<string, SearchResultItem[]>>(new Map())
  const searchSeqRef = useRef(0)
  const overlayHistoryPushedRef = useRef(false)

  // Track topmost overlay for mobile/browser Back button closing
  const hasActiveOverlay =
    mobileMenuOpen ||
    shopMenuOpen ||
    agarbathiesMenuOpen ||
    (suggestionsOpen && searchQuery.trim().length > 0)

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
      if (agarbathiesMenuOpen) {
        overlayHistoryPushedRef.current = false
        setAgarbathiesMenuOpen(false)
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
  }, [mobileMenuOpen, shopMenuOpen, agarbathiesMenuOpen, suggestionsOpen])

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
    overlayHistoryPushedRef.current = false
    setMobileMenuOpen(false)
    setShopMenuOpen(false)
    setAgarbathiesMenuOpen(false)
    setSuggestionsOpen(false)
    setHighlightedIndex(-1)
  }, [])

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
    desktopSearchRef.current?.focus()
  }, [pathname, router, setSearchQuery])

  const renderSuggestionsDropdown = () => {
    const trimmed = searchQuery.trim()
    if (!suggestionsOpen || !trimmed) return null

    return (
      <div
        role="listbox"
        aria-label="Product search suggestions"
        className="absolute left-0 right-0 md:left-auto md:right-0 top-full mt-2 w-full md:w-[440px] max-w-[calc(100vw-1.5rem)] rounded-2xl bg-[#FBF7F0] border border-[#D4A853]/45 shadow-2xl z-50 overflow-hidden"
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
                    <div className="w-12 h-12 rounded-lg bg-[#FAF6EE] border border-[#E6DAC4] shrink-0 overflow-hidden">
                      <Image
                        src={item.image}
                        alt={item.name}
                        width={48}
                        height={48}
                        placeholder="blur"
                        blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA/AB//Z"
                        className="w-full h-full object-cover object-center"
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

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#FBF7F0]/95 backdrop-blur-md border-b border-[#E6DAC4]">
        <div className="max-w-[1440px] mx-auto px-2.5 sm:px-4 xl:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 xl:gap-3">
          {/* Left: Mobile Menu + Brand Mark */}
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              title="Open menu"
              className="lg:hidden inline-flex items-center justify-center gap-1.5 px-2.5 h-9 rounded-lg border border-[#E6DAC4] bg-white text-[#5E121B] hover:bg-[#B88A3B]/10 transition-colors shrink-0 text-xs font-semibold cursor-pointer"
            >
              <Menu className="w-4 h-4" />
              <span>Menu</span>
            </button>

            <Link href="/" className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
              <Image
                src={BRAND_LOGO_URL}
                alt="Shri Fragrance"
                width={40}
                height={32}
                className="h-7 sm:h-9 w-auto object-contain shrink-0"
              />
              <span className="text-[13px] sm:text-[14px] xl:text-[15px] font-semibold tracking-[0.04em] text-[#5E121B] whitespace-nowrap">
                SHRI FRAGRANCE
              </span>
            </Link>
          </div>

          {/* Center: Desktop Primary Navigation */}
          <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-1.5 xl:gap-2.5 shrink-0">
            <Link
              href="/"
              className={`inline-flex items-center gap-1 text-[12px] xl:text-[13px] font-medium py-1 border-b transition-colors whitespace-nowrap ${
                pathname === '/'
                  ? 'text-[#5E121B] border-[#B88A3B]'
                  : 'text-[#3D1D17] border-transparent hover:text-[#5E121B] hover:border-[#B88A3B]'
              }`}
            >
              <Home className="w-3.5 h-3.5 shrink-0" />
              <span>Home</span>
            </Link>

            <div
              className="relative"
              onMouseEnter={() => setShopMenuOpen(true)}
              onMouseLeave={() => setShopMenuOpen(false)}
            >
              <button
                type="button"
                onClick={() => setShopMenuOpen((v) => !v)}
                aria-expanded={shopMenuOpen}
                className={`inline-flex items-center gap-1 text-[12px] xl:text-[13px] font-medium py-2 border-b transition-colors cursor-pointer whitespace-nowrap ${
                  pathname === '/collection'
                    ? 'text-[#5E121B] border-[#B88A3B]'
                    : 'text-[#3D1D17] border-transparent hover:text-[#5E121B]'
                }`}
              >
                <span>Shop</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-70 shrink-0" />
              </button>

              {shopMenuOpen && (
                <div className="absolute left-0 top-full pt-1 w-60 z-50">
                  <div className="rounded-xl bg-[#FBF7F0] border border-[#E6DAC4] shadow-lg py-2">
                    <Link
                      href="/collection"
                      onClick={closeOverlayForNav}
                      className="block px-4 py-2 text-xs font-semibold text-[#5E121B] hover:bg-[#5E121B]/5 transition-colors"
                    >
                      View All Products
                    </Link>
                    <Link
                      href="/collection?category=Best+Sellers"
                      onClick={closeOverlayForNav}
                      className="block px-4 py-2 text-xs font-medium text-[#3D1D17] hover:bg-[#5E121B]/5 hover:text-[#5E121B] transition-colors"
                    >
                      Best Sellers
                    </Link>

                    <div className="my-1.5 border-t border-[#E6DAC4]" />

                    <Link
                      href="/collection?category=Agarbathis"
                      onClick={closeOverlayForNav}
                      className="block px-4 py-1.5 text-xs font-semibold text-[#5E121B] hover:bg-[#5E121B]/5 transition-colors"
                    >
                      Agarbathis
                    </Link>
                    <Link
                      href="/collection?category=Sambrani+Cups"
                      onClick={closeOverlayForNav}
                      className="block px-4 py-1.5 text-xs font-medium text-[#3D1D17] hover:bg-[#5E121B]/5 hover:text-[#5E121B] transition-colors"
                    >
                      Sambrani Cups
                    </Link>
                    <Link
                      href="/collection?category=Combos"
                      onClick={closeOverlayForNav}
                      className="block px-4 py-1.5 text-xs font-medium text-[#3D1D17] hover:bg-[#5E121B]/5 hover:text-[#5E121B] transition-colors"
                    >
                      Combos
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <div
              className="relative"
              onMouseEnter={() => setAgarbathiesMenuOpen(true)}
              onMouseLeave={() => setAgarbathiesMenuOpen(false)}
            >
              <div className="inline-flex items-center">
                <Link
                  href="/collection?category=Agarbathis"
                  onClick={closeOverlayForNav}
                  className="text-[12px] xl:text-[13px] font-medium py-2 border-b border-transparent text-[#3D1D17] hover:text-[#5E121B] hover:border-[#B88A3B] transition-colors whitespace-nowrap"
                >
                  Agarbathis
                </Link>
                <button
                  type="button"
                  onClick={() => setAgarbathiesMenuOpen((v) => !v)}
                  aria-label="Toggle Agarbathies subcategories"
                  aria-expanded={agarbathiesMenuOpen}
                  className="p-1 text-[#3D1D17] hover:text-[#5E121B] cursor-pointer"
                >
                  <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                </button>
              </div>

              {agarbathiesMenuOpen && (
                <div className="absolute left-0 top-full pt-1 w-60 z-50">
                  <div className="rounded-xl bg-[#FBF7F0] border border-[#E6DAC4] shadow-lg py-2">
                    <Link
                      href="/collection?category=Agarbathis"
                      onClick={closeOverlayForNav}
                      className="block px-4 py-1.5 text-xs font-semibold text-[#5E121B] hover:bg-[#5E121B]/5 transition-colors"
                    >
                      All Agarbathis
                    </Link>
                    <div className="my-1 border-t border-[#E6DAC4]" />
                    <div className="px-2 space-y-0.5">
                      {AGARBATHIS_SUBCATEGORIES.map((sub) => (
                        <div key={sub.label}>
                          <Link
                            href={`/collection?category=Agarbathis&sub=${encodeURIComponent(sub.label)}`}
                            onClick={closeOverlayForNav}
                            className="block px-3 py-1.5 text-xs font-medium text-[#3D1D17] rounded-md hover:bg-[#5E121B]/5 hover:text-[#5E121B] transition-colors"
                          >
                            {sub.label}
                          </Link>
                          {sub.children && (
                            <div className="pl-3 space-y-0.5 border-l border-[#E6DAC4] ml-3">
                              {sub.children.map((nested) => (
                                <Link
                                  key={nested}
                                  href={`/collection?category=Agarbathis&sub=${encodeURIComponent(nested)}`}
                                  onClick={closeOverlayForNav}
                                  className="block px-2.5 py-1 text-[11px] font-medium text-[#6B4A35] rounded-md hover:bg-[#5E121B]/5 hover:text-[#5E121B] transition-colors"
                                >
                                  {nested}
                                </Link>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/collection?category=Sambrani+Cups"
              className="text-[12px] xl:text-[13px] font-medium text-[#3D1D17] hover:text-[#5E121B] border-b border-transparent hover:border-[#B88A3B] py-1 transition-colors whitespace-nowrap"
            >
              Sambrani Cups
            </Link>

            <Link
              href="/collection?category=Combos"
              className="text-[12px] xl:text-[13px] font-medium text-[#3D1D17] hover:text-[#5E121B] border-b border-transparent hover:border-[#B88A3B] py-1 transition-colors whitespace-nowrap"
            >
              Combos
            </Link>

            <Link
              href="/gifts"
              className={`text-[12px] xl:text-[13px] font-medium py-1 border-b transition-colors whitespace-nowrap ${
                pathname === '/gifts'
                  ? 'text-[#5E121B] border-[#B88A3B]'
                  : 'text-[#3D1D17] border-transparent hover:text-[#5E121B] hover:border-[#B88A3B]'
              }`}
            >
              Gifts
            </Link>

            <Link
              href="/our-story"
              className={`text-[12px] xl:text-[13px] font-medium py-1 border-b transition-colors whitespace-nowrap ${
                pathname === '/our-story'
                  ? 'text-[#5E121B] border-[#B88A3B]'
                  : 'text-[#3D1D17] border-transparent hover:text-[#5E121B] hover:border-[#B88A3B]'
              }`}
            >
              Our Story
            </Link>
            <Link
              href="/#contact"
              onClick={(e) => {
                if (pathname === '/') {
                  e.preventDefault()
                  document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' })
                }
              }}
              className="text-[12px] xl:text-[13px] font-medium text-[#3D1D17] hover:text-[#5E121B] border-b border-transparent hover:border-[#B88A3B] py-1 transition-colors whitespace-nowrap"
            >
              Contact
            </Link>
          </nav>

          {/* Right: Desktop Labeled Search, Wishlist, My Account, Cart + Mobile Sign Out */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Desktop Live Search Bar */}
            <div ref={desktopSearchContainerRef} className="hidden lg:block relative">
              <form
                onSubmit={handleSearchSubmit}
                className="flex items-center relative"
                role="search"
                aria-label="Search products"
              >
                <Input
                  ref={desktopSearchRef}
                  type="text"
                  placeholder="Search for products or categories..."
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
                  className="h-11 w-52 xl:w-72 2xl:w-[360px] rounded-full pl-4 pr-16 text-sm bg-white border-[#D4A853]/45 focus:border-[#5E121B] shadow-xs placeholder:text-[#7A5C38]/70"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    aria-label="Clear search"
                    title="Clear search"
                    className="absolute right-10 flex items-center justify-center w-7 h-7 rounded-full text-[#7A5C38] hover:text-[#5E121B] hover:bg-[#B88A3B]/10 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="submit"
                  aria-label="Search"
                  title="Search products"
                  className="absolute right-1.5 inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] transition-colors cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                </button>
              </form>
              {renderSuggestionsDropdown()}
            </div>

            {/* Desktop Wishlist (icon above label) */}
            <Link
              href="/wishlist"
              aria-label="Wishlist"
              className="hidden lg:flex flex-col items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-medium text-[#3D1D17] hover:text-[#5E121B] hover:bg-[#B88A3B]/10 transition-colors whitespace-nowrap shrink-0"
            >
              <span className="relative inline-flex items-center justify-center">
                <Heart className={`w-4 h-4 ${displayWishlistCount > 0 ? 'text-[#5E121B]' : ''}`} />
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#B88A3B] text-white text-[9px] font-bold inline-flex items-center justify-center tabular-nums leading-none">
                  {displayWishlistCount}
                </span>
              </span>
              <span className="leading-none whitespace-nowrap">Wishlist</span>
            </Link>

            {/* Desktop Account / Sign In (icon above label) */}
            {displaySession ? (
              <div className="flex items-center gap-1 shrink-0">
                <Link
                  href={displaySession.role === 'admin' ? '/admin' : '/dashboard'}
                  aria-label="My Account"
                  className="hidden lg:flex flex-col items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-medium text-[#5E121B] hover:bg-[#B88A3B]/10 transition-colors whitespace-nowrap shrink-0"
                >
                  <User className="w-4 h-4 shrink-0" />
                  <span className="leading-none whitespace-nowrap">
                    {displaySession.role === 'admin' ? 'Admin' : 'My Account'}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleAuthLogout}
                  aria-label="Sign Out"
                  title="Sign Out"
                  className="flex flex-col items-center justify-center gap-0.5 sm:gap-1 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl text-[10px] sm:text-[11px] font-medium text-[#5E121B]/80 hover:text-[#5E121B] hover:bg-[#B88A3B]/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span className="leading-none whitespace-nowrap">Sign Out</span>
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                aria-label="Sign In"
                className="hidden lg:flex flex-col items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-medium text-[#3D1D17] hover:text-[#5E121B] hover:bg-[#B88A3B]/10 transition-colors whitespace-nowrap shrink-0"
              >
                <User className="w-4 h-4 shrink-0" />
                <span className="leading-none whitespace-nowrap">Sign In</span>
              </Link>
            )}

            {/* Desktop Cart (icon above label) */}
            <Link
              href="/cart"
              aria-label="Shopping Cart"
              className="hidden lg:flex flex-col items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-medium text-[#3D1D17] hover:text-[#5E121B] hover:bg-[#B88A3B]/10 transition-colors whitespace-nowrap shrink-0"
            >
              <span className="relative inline-flex items-center justify-center">
                <ShoppingBag className="w-4 h-4 shrink-0" />
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#5E121B] text-[#FAF6EE] text-[9px] font-bold inline-flex items-center justify-center tabular-nums leading-none">
                  {displayCartCount}
                </span>
              </span>
              <span className="leading-none whitespace-nowrap">Cart</span>
            </Link>
          </div>
        </div>

        {/* Mobile & Tablet Compact Labeled Navigation Strip (Home, Search, Wishlist, Sign In / My Account, Cart) */}
        <nav
          aria-label="Quick Navigation"
          className="lg:hidden grid grid-cols-5 border-t border-[#E6DAC4] bg-[#FAF6EE]/95"
        >
          <Link
            href="/"
            className={`flex flex-col items-center justify-center py-1.5 gap-1 text-[10px] sm:text-xs font-medium transition-colors ${
              pathname === '/' ? 'text-[#5E121B] font-semibold' : 'text-[#3D1D17]'
            }`}
          >
            <Home className="w-4 h-4 shrink-0" />
            <span className="leading-none whitespace-nowrap">Home</span>
          </Link>

          <button
            type="button"
            onClick={() => mobileSearchRef.current?.focus()}
            aria-label="Focus product search"
            className={`flex flex-col items-center justify-center py-1.5 gap-1 text-[10px] sm:text-xs font-medium transition-colors cursor-pointer ${
              searchQuery.trim() ? 'text-[#5E121B] font-semibold' : 'text-[#3D1D17]'
            }`}
          >
            <Search className="w-4 h-4 shrink-0" />
            <span className="leading-none whitespace-nowrap">Search</span>
          </button>

          <Link
            href="/wishlist"
            className={`relative flex flex-col items-center justify-center py-1.5 gap-1 text-[10px] sm:text-xs font-medium transition-colors ${
              pathname === '/wishlist' ? 'text-[#5E121B] font-semibold' : 'text-[#3D1D17]'
            }`}
          >
            <span className="relative inline-flex items-center justify-center">
              <Heart className={`w-4 h-4 shrink-0 ${displayWishlistCount > 0 ? 'text-[#5E121B]' : ''}`} />
              {displayWishlistCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#B88A3B] text-white text-[9px] font-bold flex items-center justify-center tabular-nums leading-none">
                  {displayWishlistCount}
                </span>
              )}
            </span>
            <span className="leading-none whitespace-nowrap">Wishlist</span>
          </Link>

          <Link
            href={displaySession ? (displaySession.role === 'admin' ? '/admin' : '/dashboard') : '/login'}
            className={`flex flex-col items-center justify-center py-1.5 gap-1 text-[10px] sm:text-xs font-medium transition-colors ${
              pathname === '/dashboard' || pathname === '/login' ? 'text-[#5E121B] font-semibold' : 'text-[#3D1D17]'
            }`}
          >
            <User className="w-4 h-4 shrink-0" />
            <span className="leading-none whitespace-nowrap">
              {displaySession ? (displaySession.role === 'admin' ? 'Admin' : 'My Account') : 'Sign In'}
            </span>
          </Link>

          <Link
            href="/cart"
            className={`relative flex flex-col items-center justify-center py-1.5 gap-1 text-[10px] sm:text-xs font-medium transition-colors ${
              pathname === '/cart' ? 'text-[#5E121B] font-semibold' : 'text-[#3D1D17]'
            }`}
          >
            <span className="relative inline-flex items-center justify-center">
              <ShoppingBag className="w-4 h-4 shrink-0" />
              {displayCartCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#5E121B] text-[#FAF6EE] text-[9px] font-bold flex items-center justify-center tabular-nums leading-none">
                  {displayCartCount}
                </span>
              )}
            </span>
            <span className="leading-none whitespace-nowrap">Cart</span>
          </Link>
        </nav>

        {/* Mobile & Tablet Live Search Bar (always visible, mirrors desktop search) */}
        <div
          ref={mobileSearchContainerRef}
          className="lg:hidden px-3 pb-3 pt-2 border-t border-[#E6DAC4] bg-[#FBF7F0] relative"
        >
          <form onSubmit={handleSearchSubmit} className="relative flex items-center" role="search">
            <Input
              ref={mobileSearchRef}
              type="text"
              placeholder="Search for products or categories..."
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
              className="pl-4 pr-20 h-11 rounded-full text-sm bg-white border-[#D4A853]/45 focus:border-[#5E121B] shadow-xs placeholder:text-[#7A5C38]/70"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Clear search"
                title="Clear search"
                className="absolute right-11 flex items-center justify-center w-7 h-7 rounded-full text-[#7A5C38] hover:text-[#5E121B] hover:bg-[#B88A3B]/10"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              aria-label="Search"
              title="Search products"
              className="absolute right-1.5 inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] transition-colors"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>
          {renderSuggestionsDropdown()}
        </div>
      </header>

      <MobileCategoryNav
        open={mobileMenuOpen}
        onClose={() => closeOverlayWithoutNav(() => setMobileMenuOpen(false))}
        onNavigateCleanup={closeOverlayForNav}
        categoryTree={categoryTree}
        cartCount={displayCartCount}
        wishlistCount={displayWishlistCount}
        session={displaySession}
      />
    </>
  )
}
