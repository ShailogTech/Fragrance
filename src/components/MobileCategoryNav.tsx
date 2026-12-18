'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { X, ChevronDown, ChevronUp, ChevronRight, ShoppingCart, User, LogIn, UserPlus, LogOut, ArrowRight, Home, Heart, Gift } from 'lucide-react'
import { BRAND_LOGO_URL, type CategoryTreeNode } from '@/lib/catalog-data'
import type { Session } from '@/lib/auth'

interface MobileCategoryNavProps {
  open: boolean
  onClose: () => void
  onNavigateCleanup?: () => void
  categoryTree: CategoryTreeNode[]
  cartCount: number
  wishlistCount?: number
  session: Session | null
  onSignOut?: () => void
}

export function MobileCategoryNav({
  open,
  onClose,
  onNavigateCleanup,
  categoryTree,
  cartCount,
  wishlistCount = 0,
  session,
  onSignOut,
}: MobileCategoryNavProps) {
  const router = useRouter()
  const [expandedKey, setExpandedKey] = useState<string | null>('Agarbathis')
  const [accountOpen, setAccountOpen] = useState(false)
  const [isHydrated, setIsHydrated] = useState(false)

  useEffect(() => {
    queueMicrotask(() => setIsHydrated(true))
  }, [])

  useEffect(() => {
    if (!open) queueMicrotask(() => setAccountOpen(false))
  }, [open])

  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    const prevTouchAction = document.body.style.touchAction
    document.body.style.overflow = 'hidden'
    document.body.style.touchAction = 'none'
    return () => {
      document.body.style.overflow = prevOverflow
      document.body.style.touchAction = prevTouchAction
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  const toggleExpand = useCallback((key: string) => {
    setExpandedKey((curr) => (curr === key ? null : key))
  }, [])

  const handleNavigate = useCallback(
    (href: string) => {
      if (onNavigateCleanup) onNavigateCleanup()
      else onClose()
      router.push(href)
    },
    [onClose, onNavigateCleanup, router],
  )

  if (!isHydrated) {
    return (
      <div
        className={`fixed inset-0 z-50 lg:hidden transition-opacity duration-200 ${
          open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
        aria-hidden={!open}
        suppressHydrationWarning
      >
        <div
          onClick={onClose}
          className="absolute inset-0 bg-[#2D0F13]/55 backdrop-blur-[2px]"
        />
        <aside className="relative flex h-full w-[92%] max-w-md flex-col bg-[#FAF6EE] text-[#2D0F13] shadow-2xl border-r border-[#B88A3B]/25 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] -translate-x-full">
          <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#B88A3B]/20 bg-white/75">
            <span className="text-lg font-bold tracking-[0.06em] text-[#5E121B] truncate">SHRI FRAGRANCE</span>
            <button type="button" onClick={onClose} aria-label="Close navigation menu" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#B88A3B]/35 bg-white text-[#5E121B] hover:bg-[#5E121B] hover:text-[#FAF6EE] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B88A3B]"><X className="h-5 w-5" /></button>
          </div>
        </aside>
      </div>
    )
  }

  return (
    <div
      className={`fixed inset-0 z-50 lg:hidden transition-opacity duration-200 ${
        open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
      }`}
      aria-hidden={!open}
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-[#2D0F13]/55 backdrop-blur-[2px]"
      />

      {/* Off-Canvas Panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Store Navigation"
        className={`relative flex h-full w-[92%] max-w-md flex-col bg-[#FAF6EE] text-[#2D0F13] shadow-2xl border-r border-[#B88A3B]/25 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Top Drawer Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#B88A3B]/20 bg-white/75">
          <Link
            href="/"
            onClick={onNavigateCleanup ?? onClose}
            className="flex items-center gap-3 min-w-0"
          >
            <Image
              src={BRAND_LOGO_URL}
              alt="Shri Fragrance"
              width={44}
              height={34}
              className="h-9 w-auto object-contain shrink-0"
            />
            <span className="text-lg font-bold tracking-[0.06em] text-[#5E121B] truncate">
              SHRI FRAGRANCE
            </span>
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            title="Close navigation menu"
            className="flex h-10 shrink-0 items-center justify-center gap-1 rounded-lg border border-[#B88A3B]/35 bg-white px-2.5 text-xs font-semibold text-[#5E121B] hover:bg-[#5E121B] hover:text-[#FAF6EE] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B88A3B]"
          >
            <X className="h-4 w-4" />
            <span>Close</span>
          </button>
        </div>

        {/* Hierarchical Expandable Category Tree */}
        <nav
          aria-label="Mobile Navigation"
          className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-2"
        >
          <button
            type="button"
            onClick={() => handleNavigate('/')}
            className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-white border border-[#B88A3B]/25 text-[#5E121B] hover:bg-[#FAF6EE] transition-colors font-semibold text-sm"
          >
            <span className="flex items-center gap-2.5">
              <Home className="w-4 h-4" />
              <span>Home</span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#B88A3B]" />
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('/gifts')}
            className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-white border border-[#B88A3B]/25 text-[#5E121B] hover:bg-[#FAF6EE] transition-colors font-semibold text-sm"
          >
            <span className="flex items-center gap-2.5">
              <Gift className="w-4 h-4" />
              <span>Gifts</span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#B88A3B]" />
          </button>

          <p className="px-1.5 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7A5C38]">
            Shop by Category
          </p>

          {categoryTree.map((node) => {
            const hasChildren = node.children.length > 0
            const isExpanded = expandedKey === node.key
            const isViewAll = node.key === 'View All Products'

            if (isViewAll) {
              return (
                <div key={node.key} className="pt-2">
                  <button
                    type="button"
                    onClick={() => handleNavigate(node.href)}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-[#5E121B] text-[#FAF6EE] border border-[#B88A3B]/50 hover:bg-[#450B12] transition-colors shadow-sm min-h-[56px]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-[#FAF6EE] flex items-center justify-center shrink-0 overflow-hidden">
                        <Image
                          src={node.image}
                          alt={node.label}
                          width={40}
                          height={40}
                          className="w-full h-full object-cover object-center"
                        />
                      </div>
                      <div className="text-left min-w-0">
                        <span className="block text-base font-semibold tracking-wide">
                          {node.label}
                        </span>
                        <span className="block text-[11px] text-[#FAF6EE]/75 tabular-nums">
                          {node.count} products available
                        </span>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#D4A853] shrink-0" />
                  </button>
                </div>
              )
            }

            return (
              <div
                key={node.key}
                className="rounded-xl bg-white border border-[#B88A3B]/20 overflow-hidden"
              >
                {/* Parent Row */}
                <div className="flex items-center min-h-[60px]">
                  <button
                    type="button"
                    onClick={() => handleNavigate(node.href)}
                    className="flex-1 flex items-center gap-3.5 px-3.5 py-2.5 text-left hover:bg-[#FAF6EE]/80 transition-colors min-w-0"
                  >
                    <div className="w-11 h-11 rounded-lg bg-[#FAF6EE] flex items-center justify-center shrink-0 overflow-hidden">
                      <Image
                        src={node.image}
                        alt={node.label}
                        width={44}
                        height={44}
                        className="w-full h-full object-cover object-center"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold text-[#3D0D14] truncate">
                        {node.label}
                      </span>
                      <span className="block text-[11px] text-[#7A5C38] tabular-nums">
                        {node.count} {node.count === 1 ? 'item' : 'items'}
                      </span>
                    </div>
                  </button>

                  {hasChildren ? (
                    <button
                      type="button"
                      onClick={() => toggleExpand(node.key)}
                      aria-expanded={isExpanded}
                      aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${node.label}`}
                      className="w-12 h-14 flex items-center justify-center border-l border-[#B88A3B]/15 text-[#5E121B] hover:bg-[#FAF6EE] transition-colors shrink-0"
                    >
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleNavigate(node.href)}
                      aria-label={`Open ${node.label}`}
                      title={`View ${node.label}`}
                      className="h-14 px-3 flex items-center justify-center gap-1 text-xs font-semibold text-[#7A5C38] hover:text-[#5E121B] shrink-0"
                    >
                      <span>View</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Expandable Subcategories Tree */}
                {hasChildren && isExpanded && (
                  <div className="border-t border-[#B88A3B]/15 bg-[#FAF6EE]/65 pl-6 pr-3 py-2 space-y-1">
                    <div className="border-l border-[#B88A3B]/35 pl-3 space-y-1">
                      <button
                        type="button"
                        onClick={() => handleNavigate(node.href)}
                        className="w-full flex items-center justify-between px-2.5 py-2.5 rounded-lg text-xs font-semibold text-[#5E121B] hover:bg-white transition-colors min-h-[42px]"
                      >
                        <span>All {node.label}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-[#B88A3B]" />
                      </button>

                      {node.children.map((child) => (
                        <div key={child.label} className="space-y-1">
                          <button
                            type="button"
                            onClick={() => handleNavigate(child.href)}
                            className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-white transition-colors min-h-[44px]"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-8 h-8 rounded-md bg-[#FAF6EE] flex items-center justify-center shrink-0 overflow-hidden">
                                <Image
                                  src={child.image}
                                  alt={child.label}
                                  width={32}
                                  height={32}
                                  className="w-full h-full object-cover object-center"
                                />
                              </div>
                              <span className="text-sm font-medium text-[#2D0F13] truncate">
                                {child.label}
                              </span>
                            </div>
                            {child.count > 0 && (
                              <span className="text-[11px] text-[#7A5C38] tabular-nums shrink-0">
                                {child.count}
                              </span>
                            )}
                          </button>

                          {child.children && child.children.length > 0 && (
                            <div className="pl-7 space-y-1">
                              {child.children.map((grandchild) => (
                                <button
                                  key={grandchild.label}
                                  type="button"
                                  onClick={() => handleNavigate(grandchild.href)}
                                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs font-medium text-[#5A3A1E] hover:bg-white transition-colors"
                                >
                                  <span>• {grandchild.label}</span>
                                  {grandchild.count > 0 && (
                                    <span className="text-[11px] text-[#7A5C38] tabular-nums">
                                      {grandchild.count}
                                    </span>
                                  )}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </nav>

        {/* Bottom One-Handed Quick Bar (Account holds Wishlist & Sign Out) */}
        <div className="border-t border-[#B88A3B]/20 bg-white/90">
          {accountOpen && (
            <div className="border-b border-[#B88A3B]/20 bg-[#FBF7F0] px-4 py-3">
              {session ? (
                <>
                  <div className="mb-2.5 px-1">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9A6B2E]">
                      Signed in
                    </p>
                    <p className="truncate text-sm font-semibold text-[#5E121B]">{session.name}</p>
                    <p className="truncate text-[11px] text-[#7A5C38]">{session.email}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleNavigate(session.role === 'admin' ? '/admin' : '/dashboard')}
                      className="flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-[#B88A3B]/35 bg-[#FAF6EE] px-3 text-[13px] font-semibold text-[#5E121B] transition-colors hover:bg-[#F3EAD8]"
                    >
                      <User className="h-4 w-4 shrink-0" />
                      <span className="truncate">{session.role === 'admin' ? 'Admin' : 'My Account'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavigate('/wishlist')}
                      className="flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-[#B88A3B]/35 bg-[#FAF6EE] px-3 text-[13px] font-semibold text-[#5E121B] transition-colors hover:bg-[#F3EAD8]"
                    >
                      <Heart
                        className={`h-4 w-4 shrink-0 ${
                          wishlistCount > 0 ? 'fill-current text-[#8A2430]' : ''
                        }`}
                      />
                      <span className="truncate">Wishlist</span>
                      {wishlistCount > 0 && (
                        <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#B88A3B]/15 px-1.5 text-[11px] font-bold tabular-nums text-[#5E121B]">
                          {wishlistCount}
                        </span>
                      )}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (onSignOut) onSignOut()
                      else onClose()
                    }}
                    className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#8A2430]/25 bg-white text-[13px] font-semibold text-[#8A2430] transition-colors hover:bg-[#8A2430]/5"
                  >
                    <LogOut className="h-4 w-4 shrink-0" />
                    <span>Sign Out</span>
                  </button>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleNavigate('/login')}
                      className="flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-[#B88A3B]/35 bg-[#FAF6EE] px-3 text-[13px] font-semibold text-[#5E121B] transition-colors hover:bg-[#F3EAD8]"
                    >
                      <LogIn className="h-4 w-4 shrink-0" />
                      <span className="truncate">Sign In</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavigate('/signup')}
                      className="flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-[#B88A3B]/35 bg-[#FAF6EE] px-3 text-[13px] font-semibold text-[#5E121B] transition-colors hover:bg-[#F3EAD8]"
                    >
                      <UserPlus className="h-4 w-4 shrink-0" />
                      <span className="truncate">Create Account</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleNavigate('/wishlist')}
                    className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#B88A3B]/35 bg-white text-[13px] font-semibold text-[#5E121B] transition-colors hover:bg-[#F3EAD8]"
                  >
                    <Heart
                      className={`h-4 w-4 shrink-0 ${
                        wishlistCount > 0 ? 'fill-current text-[#8A2430]' : ''
                      }`}
                    />
                    <span>Wishlist</span>
                    {wishlistCount > 0 && (
                      <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#B88A3B]/15 px-1.5 text-[11px] font-bold tabular-nums text-[#5E121B]">
                        {wishlistCount}
                      </span>
                    )}
                  </button>
                </>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 px-4 py-2.5">
            <button
              type="button"
              onClick={() => handleNavigate('/cart')}
              className="flex flex-col items-center justify-center gap-1 min-h-[52px] rounded-lg border border-[#B88A3B]/35 bg-[#FAF6EE] text-[#5E121B] text-[11px] font-semibold hover:bg-[#F3EAD8] transition-colors"
            >
              <span className="relative inline-flex items-center justify-center">
                <ShoppingCart className="w-4 h-4 shrink-0" />
                {cartCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#5E121B] text-[#FAF6EE] text-[9px] font-bold flex items-center justify-center tabular-nums leading-none">
                    {cartCount}
                  </span>
                )}
              </span>
              <span className="leading-none whitespace-nowrap">Cart</span>
            </button>

            <button
              type="button"
              onClick={() => setAccountOpen((v) => !v)}
              aria-expanded={accountOpen}
              aria-label="Account options"
              className={`flex flex-col items-center justify-center gap-1 min-h-[52px] rounded-lg border text-[11px] font-semibold transition-colors ${
                accountOpen
                  ? 'border-[#5E121B] bg-[#5E121B] text-[#FAF6EE]'
                  : 'border-[#B88A3B]/35 bg-[#FAF6EE] text-[#5E121B] hover:bg-[#F3EAD8]'
              }`}
            >
              <span className="relative inline-flex items-center justify-center">
                <User className="w-4 h-4 shrink-0" />
                {session && wishlistCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#B88A3B] text-white text-[9px] font-bold flex items-center justify-center tabular-nums leading-none">
                    {wishlistCount}
                  </span>
                )}
              </span>
              <span className="flex items-center gap-1 leading-none whitespace-nowrap">
                Account
                <ChevronUp
                  className={`h-3 w-3 transition-transform duration-200 ${
                    accountOpen ? '' : 'rotate-180'
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
      </aside>
    </div>
  )
}
