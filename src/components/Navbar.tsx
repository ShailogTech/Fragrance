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
  LogIn,
  UserPlus,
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
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const [mobileAccountOpen, setMobileAccountOpen] = useState(false)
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
  const accountHoverRef = useRef(false)

  // Track topmost overlay for mobile/browser Back button closing
  const hasActiveOverlay =
    mobileMenuOpen ||
    shopMenuOpen ||
    agarbathiesMenuOpen ||
    accountMenuOpen ||
    mobileAccountOpen ||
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
  }, [mobileMenuOpen, shopMenuOpen, agarbathiesMenuOpen, accountMenuOpen, mobileAccountOpen, suggestionsOpen])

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
    setAccountMenuOpen(false)
    setMobileAccountOpen(false)
    setSuggestionsOpen(false)
    setHighlightedIndex(-1)
  }, [])

  const closeAccountMenus = useCallback(() => {
    setAccountMenuOpen(false)
    setMobileAccountOpen(false)
  }, [])

  // Close account menus on navigation or outside click / Escape
  useEffect(() => {
    closeAccountMenus()
  }, [pathname, closeAccountMenus])

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.('[data-account-menu]')) return
      closeAccountMenus()
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAccountMenus()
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
    desktopSearchRef.current?.focus()
  }, [pathname, router, setSearchQuery])

  const renderSuggestionsDropdown = () => {
    const trimmed = searchQuery.trim()
    if (!suggestionsOpen || !trimmed) return null

    return (
      <div
        role="listbox"
        aria-label="Product search suggestions"
        className="absolute left-0 right-0 top-full mt-2 w-full max-w-[calc(100vw-1.5rem)] rounded-2xl bg-[#FBF7F0] border border-[#D4A853]/45 shadow-2xl z-50 overflow-hidden"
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
      <header className="sticky top-0 z-40 border-b border-[#E6DAC4] bg-[#FBF7F0]/95 shadow-[0_1px_0_rgba(184,138,59,0.08)] backdrop-blur-md">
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
                  Sacred Since 1948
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
                    className="absolute right-[54px] inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#7A5C38] transition-colors hover:bg-[#B88A3B]/10 hover:text-[#5E121B]"
                  >
                    <X className="h-[18px] w-[18px]" />
                  </button>
                )}
                <button
                  type="submit"
                  aria-label="Search"
                  title="Search products"
                  className="absolute right-1.5 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#5E121B] text-[#FAF6EE] transition-colors hover:bg-[#450B12]"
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

          {/* Row 2: Spacious primary navigation */}
          <nav aria-label="Primary Navigation" className="border-t border-[#E6DAC4]/70">
            <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-center gap-x-5 px-6 xl:gap-x-7 xl:px-10 2xl:gap-x-8">
              <Link
                href="/"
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

              <div
                className="relative"
                onMouseEnter={() => setShopMenuOpen(true)}
                onMouseLeave={() => setShopMenuOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => setShopMenuOpen((v) => !v)}
                  aria-expanded={shopMenuOpen}
                  className={`inline-flex cursor-pointer items-center gap-1 whitespace-nowrap border-b-2 px-1 py-2.5 text-[15px] font-medium transition-colors xl:text-base ${
                    pathname === '/collection'
                      ? 'border-[#B88A3B] text-[#5E121B]'
                      : 'border-transparent text-[#3D1D17] hover:border-[#B88A3B] hover:text-[#5E121B]'
                  }`}
                >
                  <span>Shop</span>
                  <ChevronDown className="h-4 w-4 shrink-0 opacity-70" />
                </button>

                {shopMenuOpen && (
                  <div className="absolute left-0 top-full z-50 w-64 pt-2">
                    <div className="overflow-hidden rounded-2xl border border-[#E6DAC4] bg-[#FBF7F0] py-2 shadow-xl">
                      <Link
                        href="/collection"
                        onClick={closeOverlayForNav}
                        className="block px-5 py-2.5 text-sm font-semibold text-[#5E121B] transition-colors hover:bg-[#5E121B]/5"
                      >
                        View All Products
                      </Link>
                      <Link
                        href="/collection?category=Best+Sellers"
                        onClick={closeOverlayForNav}
                        className="block px-5 py-2.5 text-sm font-medium text-[#3D1D17] transition-colors hover:bg-[#5E121B]/5 hover:text-[#5E121B]"
                      >
                        Best Sellers
                      </Link>

                      <div className="my-1.5 border-t border-[#E6DAC4]" />

                      <Link
                        href="/collection?category=Agarbathis"
                        onClick={closeOverlayForNav}
                        className="block px-5 py-2.5 text-sm font-semibold text-[#5E121B] transition-colors hover:bg-[#5E121B]/5"
                      >
                        Agarbathis
                      </Link>
                      <Link
                        href="/collection?category=Sambrani+Cups"
                        onClick={closeOverlayForNav}
                        className="block px-5 py-2.5 text-sm font-medium text-[#3D1D17] transition-colors hover:bg-[#5E121B]/5 hover:text-[#5E121B]"
                      >
                        Sambrani Cups
                      </Link>
                      <Link
                        href="/collection?category=Combos"
                        onClick={closeOverlayForNav}
                        className="block px-5 py-2.5 text-sm font-medium text-[#3D1D17] transition-colors hover:bg-[#5E121B]/5 hover:text-[#5E121B]"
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
                    className="whitespace-nowrap border-b-2 border-transparent px-1 py-2.5 text-[15px] font-medium text-[#3D1D17] transition-colors hover:border-[#B88A3B] hover:text-[#5E121B] xl:text-base"
                  >
                    Agarbathis
                  </Link>
                  <button
                    type="button"
                    onClick={() => setAgarbathiesMenuOpen((v) => !v)}
                    aria-label="Toggle Agarbathies subcategories"
                    aria-expanded={agarbathiesMenuOpen}
                    className="-ml-1 cursor-pointer p-1.5 text-[#3D1D17] hover:text-[#5E121B]"
                  >
                    <ChevronDown className="h-4 w-4 opacity-70" />
                  </button>
                </div>

                {agarbathiesMenuOpen && (
                  <div className="absolute left-0 top-full z-50 w-72 pt-2">
                    <div className="overflow-hidden rounded-2xl border border-[#E6DAC4] bg-[#FBF7F0] py-2 shadow-xl">
                      <Link
                        href="/collection?category=Agarbathis"
                        onClick={closeOverlayForNav}
                        className="block px-5 py-2.5 text-sm font-semibold text-[#5E121B] transition-colors hover:bg-[#5E121B]/5"
                      >
                        All Agarbathis
                      </Link>
                      <div className="my-1 border-t border-[#E6DAC4]" />
                      <div className="space-y-0.5 px-2">
                        {AGARBATHIS_SUBCATEGORIES.map((sub) => (
                          <div key={sub.label}>
                            <Link
                              href={`/collection?category=Agarbathis&sub=${encodeURIComponent(sub.label)}`}
                              onClick={closeOverlayForNav}
                              className="block rounded-lg px-3 py-2 text-sm font-medium text-[#3D1D17] transition-colors hover:bg-[#5E121B]/5 hover:text-[#5E121B]"
                            >
                              {sub.label}
                            </Link>
                            {sub.children && (
                              <div className="ml-3 space-y-0.5 border-l border-[#E6DAC4] pl-3">
                                {sub.children.map((nested) => (
                                  <Link
                                    key={nested}
                                    href={`/collection?category=Agarbathis&sub=${encodeURIComponent(nested)}`}
                                    onClick={closeOverlayForNav}
                                    className="block rounded-md px-2.5 py-1.5 text-xs font-medium text-[#6B4A35] transition-colors hover:bg-[#5E121B]/5 hover:text-[#5E121B]"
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
                onClick={closeOverlayForNav}
                className="whitespace-nowrap border-b-2 border-transparent px-1 py-2.5 text-[15px] font-medium text-[#3D1D17] transition-colors hover:border-[#B88A3B] hover:text-[#5E121B] xl:text-base"
              >
                Sambrani Cups
              </Link>

              <Link
                href="/collection?category=Combos"
                onClick={closeOverlayForNav}
                className="whitespace-nowrap border-b-2 border-transparent px-1 py-2.5 text-[15px] font-medium text-[#3D1D17] transition-colors hover:border-[#B88A3B] hover:text-[#5E121B] xl:text-base"
              >
                Combos
              </Link>

              <Link
                href="/gifts"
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
                href="/our-story"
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
          </nav>
        </div>

        {/* ================= MOBILE & TABLET HEADER ================= */}
        <div className="lg:hidden">
          {/* Row 1: Menu, Brand, Account + Cart */}
          <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open menu"
                title="Open menu"
                className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E6DAC4] bg-white px-3 text-sm font-semibold text-[#5E121B] transition-colors hover:bg-[#B88A3B]/10"
              >
                <Menu className="h-5 w-5" />
                <span className="hidden sm:inline">Menu</span>
              </button>

              <Link
                href="/"
                onClick={closeOverlayForNav}
                className="flex min-w-0 shrink items-center gap-2"
                aria-label="Shri Fragrance Home"
              >
                <Image
                  src={BRAND_LOGO_URL}
                  alt="Shri Fragrance"
                  width={44}
                  height={36}
                  priority
                  className="h-10 w-auto shrink-0 object-contain sm:h-11"
                />
                <span className="flex min-w-0 flex-col leading-none">
                  <span className="truncate text-[14px] font-semibold tracking-[0.05em] text-[#5E121B] sm:text-[16px]">
                    SHRI FRAGRANCE
                  </span>
                  <span className="mt-1 hidden text-[8.5px] font-semibold uppercase tracking-[0.2em] text-[#9A6B2E] sm:block">
                    Sacred Since 1948
                  </span>
                </span>
              </Link>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <div className="relative" data-account-menu>
                <button
                  type="button"
                  onClick={() => setMobileAccountOpen((v) => !v)}
                  aria-label="Account menu"
                  aria-haspopup="menu"
                  aria-expanded={mobileAccountOpen}
                  className={`relative inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border transition-colors ${
                    mobileAccountOpen
                      ? 'border-[#B88A3B]/70 bg-white text-[#5E121B]'
                      : 'border-[#E6DAC4] bg-white/70 text-[#3D1D17] hover:bg-white'
                  }`}
                >
                  <User className="h-5 w-5" />
                  {displayWishlistCount > 0 && (
                    <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B88A3B] px-1 text-[9px] font-bold leading-none text-white tabular-nums">
                      {displayWishlistCount}
                    </span>
                  )}
                </button>

                {mobileAccountOpen && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-[#E6DAC4] bg-[#FBF7F0] shadow-2xl">
                    <div role="menu" aria-label="Account options">
                      {renderAccountMenuItems(true)}
                    </div>
                  </div>
                )}
              </div>

              <Link
                href="/cart"
                onClick={closeOverlayForNav}
                aria-label="Shopping Cart"
                className="relative inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#E6DAC4] bg-white/70 text-[#3D1D17] transition-colors hover:bg-white"
              >
                <ShoppingBag className="h-5 w-5" />
                <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#5E121B] px-1 text-[9px] font-bold leading-none text-[#FAF6EE] tabular-nums">
                  {displayCartCount}
                </span>
              </Link>
            </div>
          </div>

          {/* Compact Quick Navigation Strip: Home, Search, Account, Cart */}
          <nav
            aria-label="Quick Navigation"
            className="grid h-11 grid-cols-4 border-t border-[#E6DAC4] bg-[#FAF6EE]/95"
          >
            <Link
              href="/"
              onClick={closeOverlayForNav}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                pathname === '/' ? 'font-semibold text-[#5E121B]' : 'text-[#3D1D17]'
              }`}
            >
              <Home className="h-[18px] w-[18px] shrink-0" />
              <span className="whitespace-nowrap leading-none">Home</span>
            </Link>

            <button
              type="button"
              onClick={() => mobileSearchRef.current?.focus()}
              aria-label="Focus product search"
              className={`flex cursor-pointer flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                searchQuery.trim() ? 'font-semibold text-[#5E121B]' : 'text-[#3D1D17]'
              }`}
            >
              <Search className="h-[18px] w-[18px] shrink-0" />
              <span className="whitespace-nowrap leading-none">Search</span>
            </button>

            <button
              type="button"
              data-account-menu
              onClick={() => setMobileAccountOpen((v) => !v)}
              aria-label="Open account options"
              aria-haspopup="menu"
              aria-expanded={mobileAccountOpen}
              className={`flex cursor-pointer flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                mobileAccountOpen ||
                pathname === '/dashboard' ||
                pathname === '/admin' ||
                pathname === '/login'
                  ? 'font-semibold text-[#5E121B]'
                  : 'text-[#3D1D17]'
              }`}
            >
              <User className="h-[18px] w-[18px] shrink-0" />
              <span className="whitespace-nowrap leading-none">Account</span>
            </button>

            <Link
              href="/cart"
              onClick={closeOverlayForNav}
              className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                pathname === '/cart' ? 'font-semibold text-[#5E121B]' : 'text-[#3D1D17]'
              }`}
            >
              <span className="relative inline-flex items-center justify-center">
                <ShoppingBag className="h-[18px] w-[18px] shrink-0" />
                {displayCartCount > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 inline-flex h-[14px] min-w-[14px] items-center justify-center rounded-full bg-[#5E121B] px-0.5 text-[9px] font-bold leading-none text-[#FAF6EE] tabular-nums">
                    {displayCartCount}
                  </span>
                )}
              </span>
              <span className="whitespace-nowrap leading-none">Cart</span>
            </Link>
          </nav>

          {/* Mobile Live Search Bar (larger) */}
          <div
            ref={mobileSearchContainerRef}
            className="relative border-t border-[#E6DAC4] bg-[#FBF7F0] px-3 pb-3 pt-2.5 sm:px-5"
          >
            <form
              onSubmit={handleSearchSubmit}
              className="relative flex items-center"
              role="search"
            >
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#8A6A45]"
              />
              <Input
                ref={mobileSearchRef}
                type="text"
                placeholder="Search products & categories..."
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
                className="h-12 rounded-full border-2 border-[#D4A853]/45 bg-white pl-11 pr-24 text-[15px] text-[#2D1410] shadow-[0_6px_18px_-14px_rgba(94,18,27,0.4)] transition-colors placeholder:text-[#7A5C38]/70 focus:border-[#5E121B]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label="Clear search"
                  title="Clear search"
                  className="absolute right-[50px] inline-flex h-8 w-8 items-center justify-center rounded-full text-[#7A5C38] transition-colors hover:bg-[#B88A3B]/10 hover:text-[#5E121B]"
                >
                  <X className="h-[18px] w-[18px]" />
                </button>
              )}
              <button
                type="submit"
                aria-label="Search"
                title="Search products"
                className="absolute right-1.5 inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#5E121B] text-[#FAF6EE] transition-colors hover:bg-[#450B12]"
              >
                <Search className="h-[17px] w-[17px]" />
              </button>
            </form>
            {renderSuggestionsDropdown()}
          </div>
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
        onSignOut={() => {
          closeOverlayForNav()
          handleAuthLogout()
        }}
      />
    </>
  )
}
