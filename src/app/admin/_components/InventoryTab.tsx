'use client'

import React, { useMemo, useState } from 'react'
import { Boxes, Search, AlertTriangle, CheckCircle2, XCircle, Plus, Minus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ProductImage } from '@/components/ProductImage'
import { resolveProductImage, type AdminProduct } from '@/lib/catalog-data'
import { useToast } from '@/hooks/use-toast'

interface StockAdjustmentEntry {
  id: string
  productName: string
  previousStock: number
  newStock: number
  delta: number
  timestamp: string
}

export default function InventoryTab({
  products,
  lowStockThreshold,
  globalSearch,
  onAdjustStock,
}: {
  products: AdminProduct[]
  lowStockThreshold: number
  globalSearch: string
  onAdjustStock: (product: AdminProduct, newStock: number) => Promise<boolean>
}) {
  const { toast } = useToast()
  const [search, setSearch] = useState('')
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'low_stock' | 'out_of_stock'>('all')
  const [busyId, setBusyId] = useState<number | null>(null)
  const [history, setHistory] = useState<StockAdjustmentEntry[]>([])

  const stats = useMemo(() => {
    const totalUnits = products.reduce((s, p) => s + Math.max(0, Number(p.stock || 0)), 0)
    const outOfStock = products.filter((p) => p.stock <= 0 || p.status === 'Out of Stock').length
    const lowStock = products.filter(
      (p) => p.stock > 0 && p.status !== 'Out of Stock' && p.stock < lowStockThreshold,
    ).length
    const inStock = Math.max(0, products.length - outOfStock - lowStock)
    return { totalUnits, inStock, lowStock, outOfStock }
  }, [products, lowStockThreshold])

  const filtered = useMemo(() => {
    const q = (search || globalSearch).trim().toLowerCase()
    return products.filter((p) => {
      const isOut = p.stock <= 0 || p.status === 'Out of Stock'
      const isLow = !isOut && (p.stock < lowStockThreshold)
      if (stockFilter === 'out_of_stock' && !isOut) return false
      if (stockFilter === 'low_stock' && !isLow) return false
      if (stockFilter === 'in_stock' && (isOut || isLow)) return false
      if (q && !p.name.toLowerCase().includes(q) && !p.category.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [products, search, globalSearch, stockFilter, lowStockThreshold])

  const adjustStock = async (product: AdminProduct, newStockRaw: number) => {
    const newStock = Math.max(0, Math.floor(newStockRaw))
    if (newStock === product.stock) return
    setBusyId(product.id)
    const ok = await onAdjustStock(product, newStock)
    setBusyId(null)
    if (ok) {
      setHistory((prev) => [
        {
          id: `${product.id}-${Date.now()}`,
          productName: product.name,
          previousStock: product.stock,
          newStock,
          delta: newStock - product.stock,
          timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        },
        ...prev.slice(0, 14),
      ])
      toast({ title: `${product.name} stock updated to ${newStock}` })
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-[#5E121B]">Inventory Management</h2>
        <p className="text-xs sm:text-sm text-[#7A5C38]">
          Monitor stock levels, low-stock alerts (&lt; {lowStockThreshold} units), and apply real-time stock adjustments
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Stock Units', value: stats.totalUnits.toLocaleString('en-IN'), icon: Boxes, cls: 'text-[#5E121B]' },
          { label: 'In-Stock Products', value: String(stats.inStock), icon: CheckCircle2, cls: 'text-emerald-700' },
          { label: 'Low-Stock Alerts', value: String(stats.lowStock), icon: AlertTriangle, cls: 'text-amber-700' },
          { label: 'Out of Stock', value: String(stats.outOfStock), icon: XCircle, cls: 'text-red-600' },
        ].map((card) => (
          <Card key={card.label} className="rounded-2xl border-[#E6DAC4] bg-white shadow-2xs">
            <CardContent className="p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#7A5C38]">{card.label}</p>
                <p className={`text-2xl font-bold mt-1 tabular-nums ${card.cls}`}>{card.value}</p>
              </div>
              <card.icon className={`w-6 h-6 shrink-0 ${card.cls}`} />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filter Bar */}
      <Card className="rounded-2xl border-[#E6DAC4] bg-white shadow-2xs">
        <CardContent className="p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9E6822]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search inventory"
              placeholder="Search inventory by product or category..."
              className="pl-9 h-9 text-sm border-[#E6DAC4]"
            />
          </div>
          <select
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value as typeof stockFilter)}
            aria-label="Filter stock status"
            className="h-9 rounded-lg border border-[#E6DAC4] bg-white px-3 text-xs text-[#3D0D14]"
          >
            <option value="all">All Stock Levels</option>
            <option value="in_stock">In Stock</option>
            <option value="low_stock">Low Stock (&lt; {lowStockThreshold})</option>
            <option value="out_of_stock">Out of Stock</option>
          </select>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 rounded-2xl border-[#E6DAC4] bg-white shadow-2xs overflow-hidden">
          <CardHeader className="pb-3 border-b border-[#E6DAC4]/60">
            <CardTitle className="text-base font-bold text-[#5E121B]">Product Stock Overview</CardTitle>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6DAC4] bg-[#F4EBDC]/75 text-left text-[11px] font-semibold uppercase tracking-wider text-[#5E121B]">
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3 text-right">Quick Adjust</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => {
                  const isOut = p.stock <= 0 || p.status === 'Out of Stock'
                  const isLow = !isOut && (p.stock < lowStockThreshold)
                  return (
                    <tr key={p.id} className="border-b border-[#E6DAC4]/60 hover:bg-[#FAF6EE]/80">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className="relative w-9 h-9 rounded-lg bg-[#FAF6EE] overflow-hidden border border-[#E6DAC4] shrink-0 p-0.5">
                            <ProductImage src={resolveProductImage(p)} alt={p.name} sizes="36px" fit="contain" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-[#3D0D14] truncate max-w-[200px]">{p.name}</p>
                            <p className="text-[11px] text-[#7A5C38]">{p.category}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            isOut
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : isLow
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          {isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-bold tabular-nums text-[#5E121B]">
                        {p.stock}
                        {(p.held ?? 0) > 0 && (
                          <span className="block text-[11px] font-normal text-[#7A5C38]">+ {p.held} held by orders</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busyId === p.id || p.stock <= 0}
                            onClick={() => void adjustStock(p, p.stock - 10)}
                            className="h-7 px-2 text-xs border-[#E6DAC4]"
                            title="Decrease by 10"
                            aria-label={`Decrease ${p.name} stock by 10`}
                          >
                            <Minus className="w-3 h-3 mr-0.5" />
                            10
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busyId === p.id}
                            onClick={() => void adjustStock(p, p.stock + 10)}
                            className="h-7 px-2 text-xs border-[#E6DAC4]"
                            title="Increase by 10"
                            aria-label={`Increase ${p.name} stock by 10`}
                          >
                            <Plus className="w-3 h-3 mr-0.5" />
                            10
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-xs text-[#7A5C38]">
                      No products match the current inventory filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="rounded-2xl border-[#E6DAC4] bg-white shadow-2xs">
          <CardHeader className="pb-3 border-b border-[#E6DAC4]/60">
            <CardTitle className="text-base font-bold text-[#5E121B]">Stock Adjustment Log</CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            {history.length === 0 ? (
              <p className="text-xs text-[#7A5C38] py-6 text-center">
                Recent stock adjustments made in this session will appear here.
              </p>
            ) : (
              <div className="space-y-2.5">
                {history.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between gap-2 text-xs p-2.5 rounded-xl border border-[#E6DAC4] bg-[#FAF6EE]/60"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#3D0D14] truncate">{h.productName}</p>
                      <p className="text-[11px] text-[#7A5C38]">
                        {h.previousStock} → {h.newStock} ({h.timestamp})
                      </p>
                    </div>
                    <span
                      className={`font-bold tabular-nums shrink-0 ${
                        h.delta >= 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {h.delta >= 0 ? `+${h.delta}` : h.delta}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
