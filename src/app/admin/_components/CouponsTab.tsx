'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Ticket, Plus, Edit3, Trash2, Search, RefreshCw, CheckCircle2, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { adminApi } from './admin-api'
import { useToast } from '@/hooks/use-toast'

export interface AdminCouponItem {
  id: string
  code: string
  discountType: 'percentage' | 'fixed'
  discountValue: number
  minOrderValue: number
  usageLimit: number | null
  usedCount: number
  expiresAt: string | null
  active: boolean
  description?: string
}

export default function CouponsTab({ globalSearch }: { globalSearch: string }) {
  const { toast } = useToast()
  const [coupons, setCoupons] = useState<AdminCouponItem[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<AdminCouponItem | null>(null)
  const [saving, setSaving] = useState(false)
  const [draft, setDraft] = useState({
    code: '',
    discountType: 'percentage' as 'percentage' | 'fixed',
    discountValue: '10',
    minOrderValue: '0',
    usageLimit: '',
    expiresAt: '',
    description: '',
    active: true,
  })

  const loadCoupons = useCallback(async () => {
    try {
      const data = await adminApi<{ coupons: AdminCouponItem[] }>('/api/admin/coupons')
      setCoupons(data.coupons)
      setLoadError(null)
    } catch (e) {
      setLoadError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    queueMicrotask(() => void loadCoupons())
  }, [loadCoupons])

  /** Run a change, report the outcome, then show what the server has now. */
  const run = async (change: () => Promise<unknown>, success: string): Promise<boolean> => {
    setSaving(true)
    try {
      await change()
      toast({ title: success })
      return true
    } catch (e) {
      toast({ title: 'Nothing was changed', description: (e as Error).message, variant: 'destructive' })
      return false
    } finally {
      setSaving(false)
      await loadCoupons()
    }
  }

  const filtered = useMemo(() => {
    const q = (search || globalSearch).trim().toLowerCase()
    return coupons.filter((c) => {
      if (!q) return true
      return (
        c.code.toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q)
      )
    })
  }, [coupons, search, globalSearch])

  const openCreate = () => {
    setEditing(null)
    setDraft({
      code: '',
      discountType: 'percentage',
      discountValue: '10',
      minOrderValue: '0',
      usageLimit: '',
      expiresAt: '',
      description: '',
      active: true,
    })
    setDialogOpen(true)
  }

  const openEdit = (c: AdminCouponItem) => {
    setEditing(c)
    setDraft({
      code: c.code,
      discountType: c.discountType,
      discountValue: String(c.discountValue),
      minOrderValue: String(c.minOrderValue),
      usageLimit: c.usageLimit ? String(c.usageLimit) : '',
      expiresAt: c.expiresAt ? c.expiresAt.slice(0, 10) : '',
      description: c.description || '',
      active: c.active,
    })
    setDialogOpen(true)
  }

  const saveCoupon = async (e: React.FormEvent) => {
    e.preventDefault()
    const payload = {
      ...(editing ? { id: editing.id } : {}),
      code: draft.code,
      discountType: draft.discountType,
      discountValue: Number(draft.discountValue),
      minOrderValue: Number(draft.minOrderValue),
      usageLimit: draft.usageLimit ? Number(draft.usageLimit) : null,
      expiresAt: draft.expiresAt || null,
      description: draft.description,
      active: draft.active,
    }
    const saved = await run(
      () => adminApi('/api/admin/coupons', editing ? 'PUT' : 'POST', payload),
      editing ? 'Coupon updated' : 'Coupon created',
    )
    if (saved) setDialogOpen(false)
  }

  const toggleActive = (c: AdminCouponItem) =>
    run(
      () => adminApi('/api/admin/coupons', 'PUT', { id: c.id, active: !c.active }),
      `${c.code} ${c.active ? 'disabled' : 'enabled'}`,
    )

  const deleteCoupon = async (c: AdminCouponItem) => {
    if (!window.confirm(`Delete coupon ${c.code}? This cannot be undone.`)) return
    await run(() => adminApi(`/api/admin/coupons?id=${encodeURIComponent(c.id)}`, 'DELETE'), `${c.code} deleted`)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#5E121B]">Coupons &amp; Offers</h2>
          <p className="text-xs sm:text-sm text-[#7A5C38]">
            Manage percentage &amp; fixed-amount promo codes with minimum order rules and expiry dates
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setLoading(true)
              void loadCoupons()
            }}
            disabled={loading}
            className="h-9 border-[#E6DAC4] bg-white text-[#5E121B] text-xs gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : (loadError ?? '')}`} />
            <span>Refresh</span>
          </Button>
          <Button
            size="sm"
            onClick={openCreate}
            className="h-9 bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] text-xs gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Create Coupon</span>
          </Button>
        </div>
      </div>

      <Card className="rounded-2xl border-[#E6DAC4] bg-white shadow-2xs">
        <CardContent className="p-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9E6822]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search coupon codes..."
              aria-label="Search coupons"
              className="pl-9 h-9 text-sm border-[#E6DAC4]"
            />
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl border-[#E6DAC4] bg-white shadow-2xs overflow-hidden">
        <CardHeader className="pb-3 border-b border-[#E6DAC4]/60">
          <CardTitle className="text-base font-bold text-[#5E121B]">All Coupons</CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E6DAC4] bg-[#F4EBDC]/75 text-left text-[11px] font-semibold uppercase tracking-wider text-[#5E121B]">
                <th className="px-5 py-3">Code</th>
                <th className="px-5 py-3">Discount</th>
                <th className="px-5 py-3">Min Order</th>
                <th className="px-5 py-3">Used</th>
                <th className="px-5 py-3">Expiry</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id} className="border-b border-[#E6DAC4]/60 hover:bg-[#FAF6EE]/80">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <Ticket className="w-4 h-4 text-[#9E6822] shrink-0" />
                      <div>
                        <p className="font-mono font-bold text-[#5E121B]">{c.code}</p>
                        {c.description && <p className="text-[11px] text-[#7A5C38]">{c.description}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3 font-semibold text-[#3D0D14] tabular-nums">
                    {c.discountType === 'percentage' ? `${c.discountValue}%` : `₹${c.discountValue}`}
                  </td>
                  <td className="px-5 py-3 text-xs text-[#7A5C38] tabular-nums">
                    {c.minOrderValue > 0 ? `₹${c.minOrderValue}` : 'None'}
                  </td>
                  <td className="px-5 py-3 text-xs text-[#7A5C38] tabular-nums">
                    {c.usedCount || 0}
                    {c.usageLimit ? ` / ${c.usageLimit}` : ''}
                  </td>
                  <td className="px-5 py-3 text-xs text-[#7A5C38]">
                    {c.expiresAt ? c.expiresAt.slice(0, 10) : 'No expiry'}
                  </td>
                  <td className="px-5 py-3">
                    <button
                      type="button"
                      onClick={() => void toggleActive(c)}
                      disabled={saving}
                      aria-label={`${c.active ? 'Disable' : 'Enable'} coupon ${c.code}`}
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border cursor-pointer ${
                        c.active
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-red-50 text-red-700 border-red-200'
                      }`}
                    >
                      {c.active ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                      <span>{c.active ? 'Active' : 'Disabled'}</span>
                    </button>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(c)} aria-label={`Edit coupon ${c.code}`} className="h-8 px-2.5 text-xs text-[#9E6822]">
                        <Edit3 className="w-3.5 h-3.5 mr-1" />
                        Edit
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => void deleteCoupon(c)} disabled={saving} aria-label={`Delete coupon ${c.code}`} className="h-8 px-2.5 text-xs text-red-600 hover:bg-red-50">
                        <Trash2 className="w-3.5 h-3.5 mr-1" />
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-xs text-[#7A5C38]">
                    {loading ? 'Loading coupons...' : 'No coupons created yet. Click Create Coupon to add one.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="bg-white border-[#E6DAC4] sm:max-w-md">
          <DialogTitle className="text-base font-bold text-[#5E121B]">
            {editing ? 'Edit Coupon' : 'Create Coupon'}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#7A5C38]">
            Customers enter the code at checkout.
          </DialogDescription>
          <form onSubmit={(e) => void saveCoupon(e)} className="space-y-3 mt-2">
            <div>
              <label htmlFor="coupon-coupon-code" className="text-xs font-medium text-[#5E121B] block mb-1">Coupon Code *</label>
              <Input
                id="coupon-coupon-code"
                required
                value={draft.code}
                onChange={(e) => setDraft((d) => ({ ...d, code: e.target.value.toUpperCase() }))}
                placeholder="FESTIVE15"
                className="h-9 text-sm font-mono border-[#E6DAC4]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="coupon-discount-type" className="text-xs font-medium text-[#5E121B] block mb-1">Discount Type</label>
                <select
                  id="coupon-discount-type"
                  value={draft.discountType}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, discountType: e.target.value as 'percentage' | 'fixed' }))
                  }
                  className="w-full h-9 rounded-lg border border-[#E6DAC4] bg-white px-2.5 text-xs"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed Amount (₹)</option>
                </select>
              </div>
              <div>
                <label htmlFor="coupon-value" className="text-xs font-medium text-[#5E121B] block mb-1">Value *</label>
                <Input
                  id="coupon-value"
                  type="number"
                  min={1}
                  max={draft.discountType === 'percentage' ? 100 : undefined}
                  required
                  value={draft.discountValue}
                  onChange={(e) => setDraft((d) => ({ ...d, discountValue: e.target.value }))}
                  className="h-9 text-sm border-[#E6DAC4]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="coupon-min-order" className="text-xs font-medium text-[#5E121B] block mb-1">Min Order (₹)</label>
                <Input
                  id="coupon-min-order"
                  type="number"
                  min={0}
                  value={draft.minOrderValue}
                  onChange={(e) => setDraft((d) => ({ ...d, minOrderValue: e.target.value }))}
                  className="h-9 text-sm border-[#E6DAC4]"
                />
              </div>
              <div>
                <label htmlFor="coupon-usage-limit" className="text-xs font-medium text-[#5E121B] block mb-1">Usage Limit</label>
                <Input
                  id="coupon-usage-limit"
                  type="number"
                  min={1}
                  value={draft.usageLimit}
                  onChange={(e) => setDraft((d) => ({ ...d, usageLimit: e.target.value }))}
                  placeholder="Unlimited"
                  className="h-9 text-sm border-[#E6DAC4]"
                />
              </div>
            </div>
            <div>
              <label htmlFor="coupon-expiry-date-valid-through-th" className="text-xs font-medium text-[#5E121B] block mb-1">Expiry Date (valid through this day)</label>
              <Input
                id="coupon-expiry-date-valid-through-th"
                type="date"
                value={draft.expiresAt}
                onChange={(e) => setDraft((d) => ({ ...d, expiresAt: e.target.value }))}
                className="h-9 text-sm border-[#E6DAC4]"
              />
            </div>
            <div>
              <label htmlFor="coupon-description" className="text-xs font-medium text-[#5E121B] block mb-1">Description</label>
              <Input
                id="coupon-description"
                value={draft.description}
                onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                placeholder="Festival temple offer"
                className="h-9 text-sm border-[#E6DAC4]"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#3D0D14] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(e) => setDraft((d) => ({ ...d, active: e.target.checked }))}
              />
              <span>Coupon is active</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={saving}
                className="bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE]"
              >
                {saving ? 'Saving...' : editing ? 'Save Coupon' : 'Create Coupon'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
