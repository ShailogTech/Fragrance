'use client'

import { useEffect, useState } from 'react'
import Link from '@/components/ShopLink'
import { ArrowRight } from 'lucide-react'
import { ProductImage } from '@/components/ProductImage'
import {
  getMegaMenuProducts,
  parseProductPrice,
  resolveProductImage,
  resolveProductOriginalPrice,
  type AdminProduct,
  type CategoryTreeNode,
} from '@/lib/catalog-data'

interface DesktopMegaMenuProps {
  open: boolean
  categoryTree: CategoryTreeNode[]
  catalogProducts: AdminProduct[]
  activeMegaCategory: CategoryTreeNode['key']
  activeMegaSub: string | null
  setActiveMegaCategory: (key: CategoryTreeNode['key']) => void
  setActiveMegaSub: (label: string | null) => void
  onKeepOpen: () => void
  onScheduleClose: () => void
  onNavigate: () => void
}

/**
 * Loaded the first time the menu opens, then kept mounted so CSS can animate
 * both opening and closing.
 */
export function DesktopMegaMenu({
  open,
  categoryTree,
  catalogProducts,
  activeMegaCategory,
  activeMegaSub,
  setActiveMegaCategory,
  setActiveMegaSub,
  onKeepOpen,
  onScheduleClose,
  onNavigate,
}: DesktopMegaMenuProps) {
  // Paint once in the closed position so the first opening is animated too.
  const [painted, setPainted] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setPainted(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  const shown = open && painted

  const activeNode = categoryTree.find((n) => n.key === activeMegaCategory) ?? categoryTree[0]
  const featuredProducts = activeNode
    ? getMegaMenuProducts(catalogProducts, activeNode.key, activeMegaSub, 4)
    : []

  return (
    <div
      data-mega-menu
      inert={!shown}
      onMouseEnter={() => onKeepOpen()}
      onMouseLeave={onScheduleClose}
      role="region"
      aria-label="Category Mega Menu"
      className={`absolute inset-x-0 top-full z-50 border-y border-[#D4A853]/35 bg-gradient-to-b from-[#4F0916] via-[#5E121B] to-[#38060E] text-[#FAF6EE] shadow-[0_24px_60px_-20px_rgba(31,5,10,0.85)] transition-[opacity,translate,visibility] duration-200 ease-out motion-reduce:transition-none ${
        shown ? 'visible translate-y-0 opacity-100' : 'invisible -translate-y-2.5 opacity-0'
      }`}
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
                      onClick={onNavigate}
                      className={`relative z-10 flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors duration-200 ${
                        isSelected
                          ? 'text-[#FAF6EE]'
                          : 'text-[#FAF6EE]/85 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      {isSelected && (
                        <span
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
                  onClick={onNavigate}
                  className="text-xs font-semibold text-[#E5C16C] hover:underline"
                >
                  Explore all →
                </Link>
              )}
            </div>
              <div
                key={activeNode?.key ?? 'none'}
                className="animate-in fade-in slide-in-from-right-2 duration-200 motion-reduce:animate-none"
              >
                {activeNode && activeNode.children.length > 0 ? (
                  <div className="grid grid-cols-1 gap-1.5 max-h-[300px] overflow-y-auto pr-1">
                    <Link
                      href={activeNode.href}
                      onMouseEnter={() => setActiveMegaSub(null)}
                      onClick={onNavigate}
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
                            onClick={onNavigate}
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
                                  onClick={onNavigate}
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
              </div>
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
              <div
                key={`${activeNode?.key ?? 'all'}-${activeMegaSub ?? 'root'}`}
                className="grid grid-cols-2 xl:grid-cols-4 gap-3"
              >
                {featuredProducts.map((p, idx) => {
                  const priceNum = parseProductPrice(p.price)
                  const mrpNum = resolveProductOriginalPrice(p, priceNum)
                  return (
                    <div
                      key={p.id}
                      className="animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-200 motion-reduce:animate-none"
                      style={{ animationDelay: `${idx * 40}ms` }}
                    >
                      <Link
                        href={`/products/${p.id}`}
                        onClick={onNavigate}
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
                    </div>
                  )
                })}
              </div>
          </div>
        </div>
      </div>
    </div>
  )
}
