'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { AnimatePresence, motion } from 'framer-motion'
import { X, ChevronDown, ChevronRight, ArrowRight, Home, Gift } from 'lucide-react'
import { ProductImage } from '@/components/ProductImage'
import {
  BRAND_LOGO_URL,
  getMegaMenuProducts,
  parseProductPrice,
  resolveProductImage,
  type AdminProduct,
  type CategoryTreeNode,
} from '@/lib/catalog-data'

interface MobileCategoryNavProps {
  open: boolean
  onClose: () => void
  onNavigateCleanup?: () => void
  categoryTree: CategoryTreeNode[]
  catalogProducts?: AdminProduct[]
}

export function MobileCategoryNav({
  open,
  onClose,
  onNavigateCleanup,
  categoryTree,
  catalogProducts = [],
}: MobileCategoryNavProps) {
  const router = useRouter()
  const [expandedKey, setExpandedKey] = useState<string | null>('Agarbathis')
  const [isHydrated, setIsHydrated] = useState(false)

  useEffect(() => {
    queueMicrotask(() => setIsHydrated(true))
  }, [])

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
        className={`fixed inset-0 z-50 w-screen overflow-hidden lg:hidden transition-opacity duration-200 ${
          open ? 'visible pointer-events-auto opacity-100' : 'invisible pointer-events-none opacity-0'
        }`}
        aria-hidden={!open}
        suppressHydrationWarning
      >
        <aside className="relative flex h-full w-screen max-w-none flex-col bg-gradient-to-b from-[#4F0916] via-[#5E121B] to-[#38060E] text-[#FAF6EE] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] -translate-x-full">
          <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-[#D4A853]/25 bg-[#450B12]">
            <span className="text-lg font-bold tracking-[0.06em] text-[#FAF6EE] truncate">
              SHRI FRAGRANCE
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D4A853]/40 bg-[#5E121B] text-[#FAF6EE]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </aside>
      </div>
    )
  }

  return (
    <div
      className={`fixed inset-0 z-50 w-screen overflow-hidden lg:hidden transition-opacity duration-200 ${
        open ? 'visible pointer-events-auto opacity-100' : 'invisible pointer-events-none opacity-0'
      }`}
      aria-hidden={!open}
    >
      {/* Full-Screen (100vw) Deep Maroon Drawer */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Store Navigation"
        className={`relative flex h-full w-screen max-w-none flex-col overflow-x-hidden bg-gradient-to-b from-[#4F0916] via-[#5E121B] to-[#38060E] text-[#FAF6EE] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Top Drawer Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-[#D4A853]/30 bg-[#450B12]/95 shrink-0">
          <Link
            href="/"
            onClick={onNavigateCleanup ?? onClose}
            className="flex items-center gap-3 min-w-0"
          >
            <div className="w-10 h-10 rounded-full bg-[#FAF6EE] border border-[#E5C16C]/70 p-1 flex items-center justify-center shrink-0">
              <Image
                src={BRAND_LOGO_URL}
                alt="Shri Fragrance"
                width={40}
                height={40}
                sizes="40px"
                className="h-full w-full object-contain rounded-full"
              />
            </div>
            <div className="min-w-0">
              <span className="block text-base font-bold tracking-[0.08em] text-[#FAF6EE] truncate">
                SHRI FRAGRANCE
              </span>
              <span className="block text-[10px] font-medium tracking-wider uppercase text-[#E5C16C]">
                Sacred Temple Aroma
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            title="Close navigation menu"
            className="flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#D4A853]/45 bg-[#5E121B] px-3 text-xs font-bold text-[#FAF6EE] hover:bg-[#FAF6EE] hover:text-[#5E121B] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C16C]"
          >
            <X className="h-4 w-4" />
            <span>Close</span>
          </button>
        </div>

        {/* Hierarchical Expandable Category Tree */}
        <nav
          aria-label="Mobile Navigation"
          className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-4 py-4 space-y-2.5"
        >
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleNavigate('/')}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-3 rounded-xl bg-[#6F1727]/85 border border-[#D4A853]/30 text-[#FAF6EE] hover:bg-[#7D1B2D] transition-colors font-bold text-sm"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Home className="w-4 h-4 text-[#E5C16C] shrink-0" />
                <span className="truncate">Home</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#E5C16C] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => handleNavigate('/gifts')}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-3 rounded-xl bg-[#6F1727]/85 border border-[#D4A853]/30 text-[#FAF6EE] hover:bg-[#7D1B2D] transition-colors font-bold text-sm"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Gift className="w-4 h-4 text-[#E5C16C] shrink-0" />
                <span className="truncate">Gifts</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#E5C16C] shrink-0" />
            </button>
          </div>

          <p className="px-1 pt-2 pb-0.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#E5C16C]">
            Shop by Category
          </p>

          {categoryTree.map((node) => {
            const hasChildren = node.children.length > 0
            const isExpanded = expandedKey === node.key
            const isViewAll = node.key === 'View All Products'

            if (isViewAll) {
              return (
                <div key={node.key} className="pt-1.5 pb-2">
                  <button
                    type="button"
                    onClick={() => handleNavigate(node.href)}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-[#FAF6EE] text-[#3D0D14] border border-[#E5C16C] hover:bg-white transition-colors shadow-md min-h-[58px]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-10 h-10 rounded-lg bg-white border border-[#E6DAC4] flex items-center justify-center shrink-0 overflow-hidden p-0.5">
                        <ProductImage
                          src={node.image}
                          alt={node.label}
                          sizes="48px"
                          fit="contain"
                        />
                      </div>
                      <div className="text-left min-w-0">
                        <span className="block text-base font-bold tracking-wide text-[#5E121B]">
                          {node.label}
                        </span>
                        <span className="block text-[11px] font-semibold text-[#7A5C38] tabular-nums">
                          {node.count} products available
                        </span>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#5E121B] shrink-0" />
                  </button>
                </div>
              )
            }

            return (
              <div
                key={node.key}
                className="rounded-xl bg-[#6B1524]/80 border border-[#D4A853]/30 overflow-hidden"
              >
                {/* Parent Row */}
                <div className="flex items-center min-h-[60px]">
                  <button
                    type="button"
                    onClick={() => handleNavigate(node.href)}
                    className="flex-1 flex items-center gap-3.5 px-3.5 py-2.5 text-left hover:bg-white/5 transition-colors min-w-0"
                  >
                    <div className="relative w-11 h-11 rounded-lg bg-[#FAF6EE] border border-[#E5C16C]/50 flex items-center justify-center shrink-0 overflow-hidden p-1">
                      <ProductImage
                        src={node.image}
                        alt={node.label}
                        sizes="48px"
                        fit="contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="block text-[15px] font-bold text-[#FAF6EE] truncate">
                        {node.label}
                      </span>
                      <span className="block text-[11px] font-medium text-[#E5C16C] tabular-nums">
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
                      className="w-12 h-14 flex items-center justify-center border-l border-[#D4A853]/25 text-[#FAF6EE] hover:bg-white/10 transition-colors shrink-0"
                    >
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${
                          isExpanded ? 'rotate-180 text-[#E5C16C]' : ''
                        }`}
                      />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleNavigate(node.href)}
                      aria-label={`Open ${node.label}`}
                      title={`View ${node.label}`}
                      className="h-14 px-3 flex items-center justify-center gap-1 text-xs font-bold text-[#E5C16C] hover:text-[#FAF6EE] shrink-0"
                    >
                      <span>View</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Expandable Subcategories Tree with Smooth Accordion Animation */}
                <AnimatePresence initial={false}>
                  {hasChildren && isExpanded && (
                    <motion.div
                      key={`${node.key}-sub`}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden border-t border-[#D4A853]/25 bg-[#440914]/90"
                    >
                      <div className="pl-5 pr-3 py-2.5 space-y-1.5">
                        <div className="border-l border-[#D4A853]/40 pl-3 space-y-1">
                          <button
                            type="button"
                            onClick={() => handleNavigate(node.href)}
                            className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-xs font-bold text-[#E5C16C] hover:bg-white/10 transition-colors min-h-[46px]"
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <span className="relative w-9 h-9 rounded-md bg-[#FAF6EE] border border-[#E5C16C]/40 flex items-center justify-center shrink-0 overflow-hidden p-0.5">
                                <ProductImage
                                  src={node.image}
                                  alt={`All ${node.label}`}
                                  sizes="40px"
                                  fit="contain"
                                />
                              </span>
                              <span className="truncate">All {node.label}</span>
                            </span>
                            <ChevronRight className="w-3.5 h-3.5 text-[#E5C16C] shrink-0" />
                          </button>

                          {node.children.map((child) => (
                            <div key={child.label} className="space-y-1">
                              <button
                                type="button"
                                onClick={() => handleNavigate(child.href)}
                                className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-white/10 transition-colors min-h-[46px]"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="relative w-9 h-9 rounded-md bg-[#FAF6EE] border border-[#E5C16C]/40 flex items-center justify-center shrink-0 overflow-hidden p-0.5">
                                    <ProductImage
                                      src={child.image}
                                      alt={child.label}
                                      sizes="40px"
                                      fit="contain"
                                    />
                                  </div>
                                  <span className="text-sm font-semibold text-[#FAF6EE] truncate">
                                    {child.label}
                                  </span>
                                </div>
                                {child.count > 0 && (
                                  <span className="text-[11px] font-semibold text-[#E5C16C] tabular-nums shrink-0">
                                    {child.count}
                                  </span>
                                )}
                              </button>

                              {child.children && child.children.length > 0 && (
                                <div className="pl-2 space-y-1">
                                  {child.children.map((grandchild) => (
                                    <button
                                      key={grandchild.label}
                                      type="button"
                                      onClick={() => handleNavigate(grandchild.href)}
                                      className="w-full flex items-center justify-between gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-xs font-semibold text-[#FAF6EE]/90 hover:bg-white/10 transition-colors min-h-[44px]"
                                    >
                                      <span className="flex items-center gap-2.5 min-w-0">
                                        <span className="relative w-9 h-9 rounded-md bg-[#FAF6EE] border border-[#E5C16C]/40 flex items-center justify-center shrink-0 overflow-hidden p-0.5">
                                          <ProductImage
                                            src={grandchild.image}
                                            alt={grandchild.label}
                                            sizes="40px"
                                            fit="contain"
                                          />
                                        </span>
                                        <span className="truncate">{grandchild.label}</span>
                                      </span>
                                      {grandchild.count > 0 && (
                                        <span className="text-[11px] font-semibold text-[#E5C16C] tabular-nums shrink-0">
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

                        {/* Featured Products inside Expanded Mobile Category */}
                        {catalogProducts.length > 0 && (() => {
                          const featured = getMegaMenuProducts(catalogProducts, node.key, null, 2)
                          if (featured.length === 0) return null
                          return (
                            <div className="mt-2.5 pt-2.5 border-t border-[#D4A853]/25">
                              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#E5C16C]">
                                Featured {node.label}
                              </p>
                              <div className="grid grid-cols-2 gap-2">
                                {featured.map((prod, pIdx) => (
                                  <motion.button
                                    key={prod.id}
                                    type="button"
                                    initial={{ opacity: 0, y: 8 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.22, delay: pIdx * 0.05 }}
                                    onClick={() => handleNavigate(`/products/${prod.id}`)}
                                    className="rounded-xl bg-[#FFFDF8] border border-[#E6DAC4] p-2 text-left transition-transform active:scale-[0.98]"
                                  >
                                    <div className="relative aspect-square w-full rounded-lg bg-[#FAF6EE] border border-[#E6DAC4] overflow-hidden p-1 mb-1.5">
                                      <ProductImage
                                        src={resolveProductImage(prod, pIdx)}
                                        alt={prod.name}
                                        sizes="120px"
                                        fit="contain"
                                      />
                                    </div>
                                    <p className="text-[11px] font-bold text-[#3D0D14] line-clamp-1">
                                      {prod.name}
                                    </p>
                                    <p className="text-[11px] font-extrabold text-[#5E121B] tabular-nums mt-0.5">
                                      ₹{parseProductPrice(prod.price)}
                                    </p>
                                  </motion.button>
                                ))}
                              </div>
                            </div>
                          )
                        })()}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
        </nav>
      </aside>
    </div>
  )
}
