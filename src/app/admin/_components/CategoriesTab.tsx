'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { FolderTree, Plus, Search, Edit3, Trash2, CheckCircle2, XCircle, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { authHeaders } from '@/lib/client-auth'
import { useToast } from '@/hooks/use-toast'

export interface AdminCategoryItem {
  id: string
  name: string
  slug: string
  description: string
  image: string
  active: boolean
  productCount: number
  createdAt: string
  updatedAt: string
}

export default function CategoriesTab({ globalSearch }: { globalSearch: string }) {
  const { toast } = useToast()
  const [categories, setCategories] = useState<AdminCategoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'disabled'>('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<AdminCategoryItem | null>(null)
  const [saving, setSaving] = useState(false)
  const [draft, setDraft] = useState({ name: '', description: '', image: '', active: true })

  const loadCategories = useCallback(async (withSpinner = false) => {
    if (withSpinner) setLoading(true)
    try {
      const headers = await authHeaders()
      const res = await fetch('/api/admin/categories', {
        headers,
        cache: 'no-store',
      })
      const data = (await res.json()) as { ok?: boolean; categories?: AdminCategoryItem[]; error?: string }
      if (res.ok && data.ok && Array.isArray(data.categories)) {
        setCategories(data.categories)
      }
    } catch {
      toast({ title: 'Could not load categories', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const headers = await authHeaders()
        const res = await fetch('/api/admin/categories', {
          headers,
          cache: 'no-store',
        })
        const data = (await res.json()) as { ok?: boolean; categories?: AdminCategoryItem[] }
        if (active && res.ok && data.ok && Array.isArray(data.categories)) {
          setCategories(data.categories)
        }
      } catch {
        // handled cleanly
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const filtered = useMemo(() => {
    const q = (search || globalSearch).trim().toLowerCase()
    return categories.filter((c) => {
      if (statusFilter === 'active' && !c.active) return false
      if (statusFilter === 'disabled' && c.active) return false
      if (q && !c.name.toLowerCase().includes(q) && !c.description.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [categories, search, globalSearch, statusFilter])

  const openCreate = () => {
    setEditing(null)
    setDraft({ name: '', description: '', image: '', active: true })
    setDialogOpen(true)
  }

  const openEdit = (cat: AdminCategoryItem) => {
    setEditing(cat)
    setDraft({
      name: cat.name,
      description: cat.description,
      image: cat.image,
      active: cat.active,
    })
    setDialogOpen(true)
  }

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft.name.trim()) return
    setSaving(true)
    try {
      const headers = await authHeaders()
      const res = await fetch('/api/admin/categories', {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(editing ? { id: editing.id, ...draft } : draft),
      })
      const data = (await res.json()) as { ok?: boolean; error?: string }
      if (!res.ok || !data.ok) {
        toast({ title: 'Save failed', description: data.error || 'Could not save category', variant: 'destructive' })
        return
      }
      toast({ title: editing ? 'Category updated' : 'Category created' })
      setDialogOpen(false)
      await loadCategories()
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (cat: AdminCategoryItem) => {
    try {
      const headers = await authHeaders()
      const res = await fetch('/api/admin/categories', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ id: cat.id, name: cat.name, active: !cat.active }),
      })
      if (res.ok) {
        toast({ title: `${cat.name} ${!cat.active ? 'enabled' : 'disabled'}` })
        await loadCategories()
      }
    } catch {
      toast({ title: 'Update failed', variant: 'destructive' })
    }
  }

  const deleteCategory = async (cat: AdminCategoryItem) => {
    try {
      const headers = await authHeaders()
      const res = await fetch(`/api/admin/categories?id=${encodeURIComponent(cat.id)}`, {
        method: 'DELETE',
        headers,
      })
      const data = (await res.json()) as { ok?: boolean; error?: string }
      if (!res.ok || !data.ok) {
        toast({ title: 'Cannot delete category', description: data.error, variant: 'destructive' })
        return
      }
      toast({ title: `${cat.name} deleted` })
      await loadCategories()
    } catch {
      toast({ title: 'Delete failed', variant: 'destructive' })
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#5E121B]">Categories</h2>
          <p className="text-xs sm:text-sm text-[#7A5C38]">
            {categories.length} categories synced with your product catalog
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadCategories(true)}
            disabled={loading}
            className="h-9 border-[#E6DAC4] bg-white text-[#5E121B] text-xs gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>
          <Button
            size="sm"
            onClick={openCreate}
            className="h-9 bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] text-xs gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Add Category</span>
          </Button>
        </div>
      </div>

      <Card className="rounded-2xl border-[#E6DAC4] bg-white shadow-2xs">
        <CardContent className="p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9E6822]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search categories..."
              className="pl-9 h-9 text-sm border-[#E6DAC4]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'disabled')}
            aria-label="Filter category status"
            className="h-9 rounded-lg border border-[#E6DAC4] bg-white px-3 text-xs text-[#3D0D14]"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
          </select>
        </CardContent>
      </Card>

      <Card className="rounded-2xl border-[#E6DAC4] bg-white shadow-2xs overflow-hidden">
        <CardHeader className="pb-3 border-b border-[#E6DAC4]/60">
          <CardTitle className="text-base font-bold text-[#5E121B]">Category Directory</CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E6DAC4] bg-[#F4EBDC]/75 text-left text-[11px] font-semibold uppercase tracking-wider text-[#5E121B]">
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Slug</th>
                <th className="px-5 py-3">Products</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((cat) => (
                <tr key={cat.id} className="border-b border-[#E6DAC4]/60 hover:bg-[#FAF6EE]/80">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-[#FAF6EE] border border-[#E6DAC4] flex items-center justify-center shrink-0">
                        <FolderTree className="w-4 h-4 text-[#9E6822]" />
                      </div>
                      <div>
                        <p className="font-semibold text-[#3D0D14]">{cat.name}</p>
                        {cat.description && (
                          <p className="text-[11px] text-[#7A5C38] line-clamp-1">{cat.description}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3 text-xs font-mono text-[#7A5C38]">{cat.slug}</td>
                  <td className="px-5 py-3 text-xs font-semibold text-[#5E121B] tabular-nums">
                    {cat.productCount}
                  </td>
                  <td className="px-5 py-3">
                    <button
                      type="button"
                      onClick={() => void toggleActive(cat)}
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border cursor-pointer ${
                        cat.active
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-red-50 text-red-700 border-red-200'
                      }`}
                    >
                      {cat.active ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                      <span>{cat.active ? 'Active' : 'Disabled'}</span>
                    </button>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEdit(cat)}
                        className="h-8 px-2.5 text-xs text-[#9E6822]"
                      >
                        <Edit3 className="w-3.5 h-3.5 mr-1" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void deleteCategory(cat)}
                        className="h-8 px-2.5 text-xs text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5 mr-1" />
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-xs text-[#7A5C38]">
                    {loading ? 'Loading categories...' : 'No categories match your filter.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="bg-white border-[#E6DAC4] max-w-md">
          <DialogTitle className="text-base font-bold text-[#5E121B]">
            {editing ? 'Edit Category' : 'Add Category'}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#7A5C38]">
            Manage category visibility and details in MongoDB.
          </DialogDescription>
          <form onSubmit={(e) => void saveCategory(e)} className="space-y-3 mt-2">
            <div>
              <label className="text-xs font-medium text-[#5E121B] block mb-1">Category Name *</label>
              <Input
                required
                value={draft.name}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                placeholder="e.g., Agarbathis"
                className="h-9 text-sm border-[#E6DAC4]"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#5E121B] block mb-1">Description</label>
              <Input
                value={draft.description}
                onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                placeholder="Short category summary"
                className="h-9 text-sm border-[#E6DAC4]"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#3D0D14] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(e) => setDraft((d) => ({ ...d, active: e.target.checked }))}
              />
              <span>Active &amp; visible</span>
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
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Category'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
