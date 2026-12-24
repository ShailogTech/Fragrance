'use client'

import React, { useMemo, useState } from 'react'
import { Download, FileSpreadsheet, IndianRupee, ShoppingCart, Package, Boxes } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { AdminProduct } from '@/lib/catalog-data'
import type { StoredOrder } from '@/lib/orders'

const formatInr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number | undefined>>) {
  const esc = (v: string | number | undefined) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const csv = '\uFEFF' + [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export default function ReportsTab({
  orders,
  products,
  lowStockThreshold,
}: {
  orders: StoredOrder[]
  products: AdminProduct[]
  lowStockThreshold: number
}) {
  const [daysFilter, setDaysFilter] = useState<'7' | '30' | '90' | 'all'>('30')

  const filteredOrders = useMemo(() => {
    if (daysFilter === 'all') return orders
    const cutoff = Date.now() - Number(daysFilter) * 24 * 60 * 60 * 1000
    return orders.filter((o) => (o.createdAt || 0) >= cutoff)
  }, [orders, daysFilter])

  const summary = useMemo(() => {
    const valid = filteredOrders.filter((o) => o.status !== 'Cancelled')
    const revenue = valid.reduce((s, o) => s + (o.total || 0), 0)
    const delivered = valid.filter((o) => o.status === 'Delivered').length
    const stockUnits = products.reduce((s, p) => s + Math.max(0, p.stock || 0), 0)
    return {
      totalOrders: filteredOrders.length,
      validOrders: valid.length,
      revenue,
      delivered,
      stockUnits,
      lowStock: products.filter((p) => p.stock < lowStockThreshold).length,
    }
  }, [filteredOrders, products, lowStockThreshold])

  const exportSalesCsv = () => {
    downloadCsv(
      `shri-sales-report-${daysFilter}d.csv`,
      ['Order ID', 'Date', 'Customer', 'Status', 'Payment', 'Total (INR)'],
      filteredOrders.map((o) => [
        o.id,
        o.date,
        o.customer?.name || 'Guest',
        o.status,
        o.payment,
        o.total,
      ]),
    )
  }

  const exportProductsCsv = () => {
    downloadCsv(
      'shri-product-inventory-report.csv',
      ['ID', 'Name', 'Category', 'Price', 'Stock', 'Sales', 'Status'],
      products.map((p) => [p.id, p.name, p.category, p.price, p.stock, p.sales, p.status]),
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#5E121B]">Reports &amp; Exports</h2>
          <p className="text-xs sm:text-sm text-[#7A5C38]">
            Database-backed sales, revenue, order, product, and inventory reports
          </p>
        </div>
        <select
          value={daysFilter}
          onChange={(e) => setDaysFilter(e.target.value as typeof daysFilter)}
          aria-label="Report date range"
          className="h-9 rounded-lg border border-[#E6DAC4] bg-white px-3 text-xs font-medium text-[#5E121B] self-start sm:self-auto"
        >
          <option value="7">Last 7 Days</option>
          <option value="30">Last 30 Days</option>
          <option value="90">Last 90 Days</option>
          <option value="all">All Time</option>
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Net Revenue', value: formatInr(summary.revenue), icon: IndianRupee },
          { label: 'Orders in Period', value: String(summary.totalOrders), icon: ShoppingCart },
          { label: 'Catalog Products', value: String(products.length), icon: Package },
          { label: 'Total Stock Units', value: summary.stockUnits.toLocaleString('en-IN'), icon: Boxes },
        ].map((c) => (
          <Card key={c.label} className="rounded-2xl border-[#E6DAC4] bg-white shadow-2xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-[#7A5C38]">{c.label}</p>
                <p className="text-xl font-bold text-[#5E121B] mt-1 tabular-nums">{c.value}</p>
              </div>
              <c.icon className="w-5 h-5 text-[#9E6822]" />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card className="rounded-2xl border-[#E6DAC4] bg-white shadow-2xs">
          <CardHeader className="pb-3 border-b border-[#E6DAC4]/60">
            <CardTitle className="text-base font-bold text-[#5E121B] flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[#9E6822]" />
              <span>Sales &amp; Order Report</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-3">
            <p className="text-xs text-[#7A5C38]">
              Includes {filteredOrders.length} order(s) with Order ID, customer name, payment method, status, and INR total.
            </p>
            <Button
              size="sm"
              onClick={exportSalesCsv}
              className="bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] text-xs gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Sales CSV</span>
            </Button>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-[#E6DAC4] bg-white shadow-2xs">
          <CardHeader className="pb-3 border-b border-[#E6DAC4]/60">
            <CardTitle className="text-base font-bold text-[#5E121B] flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[#9E6822]" />
              <span>Product &amp; Inventory Report</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-3">
            <p className="text-xs text-[#7A5C38]">
              Includes all {products.length} products with category, selling price, current stock, sales count, and {summary.lowStock} low-stock flag(s).
            </p>
            <Button
              size="sm"
              onClick={exportProductsCsv}
              className="bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] text-xs gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Inventory CSV</span>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
