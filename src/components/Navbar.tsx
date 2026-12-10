'use client'

import { useState, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ShoppingBag,
  Search,
  Menu,
  X,
  ChevronDown,
  User,
  LogOut,
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { MobileCategoryNav } from '@/components/MobileCategoryNav'
import { useClientState } from '@/lib/client-state'
import { BRAND_LOGO_URL } from '@/lib/catalog-data'
import { LogoImage } from '@/components/OptimizedImage'

export function Navbar() {
  const router = useRouter()
  const {
    session,
    cartCount,
    categoryTree,
    showSearch,
    setShowSearch,
    searchQuery,
    setSearchQuery,
    handleAuthLogout,
  } = useClientState()

  const [shopMenuOpen, setShopMenuOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const handleSearchKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [])

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#FBF7F0]/95 backdrop-blur-md border-b border-[#E6DAC4]">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-6">
          {/* Left: Mobile Menu + Brand Mark */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-lg text-[#5E121B] hover:bg-[#B88A3B]/10 transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link href="/" className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink-0">
              <LogoImage
                src={BRAND_LOGO_URL}
                alt="Shri Fragrance"
                width={40}
                height={32}
                className="h-7 sm:h-9 w-auto object-contain shrink-0"
              />
              <span
                className="text-[13px] sm:text-[18px] font-semibold tracking-[0.04em] sm:tracking-[0.06em] text-[#5E121B] whitespace-nowrap"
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
                  onKeyDown={handleSearchKeyDown}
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
                setShowSearch(!showSearch)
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
                onKeyDown={handleSearchKeyDown}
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
    </>
  )
}