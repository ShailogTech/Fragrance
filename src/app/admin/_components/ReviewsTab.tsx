'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Star, Search, RefreshCw, CheckCircle2, EyeOff, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { authHeaders } from '@/lib/client-auth'
import { useToast } from '@/hooks/use-toast'

export interface AdminReviewItem {
  id: string
  productId: number
  productName: string
  category: string
  reviewerLabel: string
  rating: number
  status: 'approved' | 'hidden'
  updatedAt: string
}

export default function ReviewsTab({ globalSearch }: { globalSearch: string }) {
  const { toast } = useToast()
  const [reviews, setReviews] = useState<AdminReviewItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterRating, setFilterRating] = useState<'all' | '5' | '4' | '3' | 'low'>('all')

  const loadReviews = useCallback(async (withSpinner = false) => {
    if (withSpinner) setLoading(true)
    try {
      const headers = await authHeaders()
      const res = await fetch('/api/admin/reviews', {
        headers,
        cache: 'no-store',
      })
      const data = (await res.json()) as { ok?: boolean; reviews?: AdminReviewItem[] }
      if (res.ok && data.ok && Array.isArray(data.reviews)) {
        setReviews(data.reviews)
      }
    } catch {
      toast({ title: 'Could not load reviews', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const headers = await authHeaders()
        const res = await fetch('/api/admin/reviews', {
          headers,
          cache: 'no-store',
        })
        const data = (await res.json()) as { ok?: boolean; reviews?: AdminReviewItem[] }
        if (active && res.ok && data.ok && Array.isArray(data.reviews)) {
          setReviews(data.reviews)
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
    return reviews.filter((r) => {
      if (filterRating === '5' && r.rating !== 5) return false
      if (filterRating === '4' && r.rating !== 4) return false
      if (filterRating === '3' && r.rating !== 3) return false
      if (filterRating === 'low' && r.rating > 2) return false
      if (q && !r.productName.toLowerCase().includes(q) && !r.category.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [reviews, search, globalSearch, filterRating])

  const avgRating = useMemo(() => {
    if (reviews.length === 0) return '0.0'
    const sum = reviews.reduce((s, r) => s + r.rating, 0)
    return (sum / reviews.length).toFixed(1)
  }, [reviews])

  const toggleStatus = async (r: AdminReviewItem) => {
    const nextStatus = r.status === 'approved' ? 'hidden' : 'approved'
    const headers = await authHeaders()
    const res = await fetch('/api/admin/reviews', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({ id: r.id, status: nextStatus }),
    })
    if (res.ok) {
      toast({ title: `Review marked as ${nextStatus}` })
      await loadReviews()
    }
  }

  const deleteReview = async (r: AdminReviewItem) => {
    const headers = await authHeaders()
    const res = await fetch(`/api/admin/reviews?id=${encodeURIComponent(r.id)}`, {
      method: 'DELETE',
      headers,
    })
    if (res.ok) {
      toast({ title: 'Rating removed' })
      await loadReviews()
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#5E121B]">Customer Reviews &amp; Ratings</h2>
          <p className="text-xs sm:text-sm text-[#7A5C38]">
            {reviews.length} customer ratings · Average {avgRating} / 5.0
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadReviews(true)}
          disabled={loading}
          className="h-9 border-[#E6DAC4] bg-white text-[#5E121B] text-xs gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </Button>
      </div>

      <Card className="rounded-2xl border-[#E6DAC4] bg-white shadow-2xs">
        <CardContent className="p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9E6822]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by product or category..."
              className="pl-9 h-9 text-sm border-[#E6DAC4]"
            />
          </div>
          <select
            value={filterRating}
            onChange={(e) => setFilterRating(e.target.value as typeof filterRating)}
            aria-label="Filter by star rating"
            className="h-9 rounded-lg border border-[#E6DAC4] bg-white px-3 text-xs text-[#3D0D14]"
          >
            <option value="all">All Ratings</option>
            <option value="5">5 Stars</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="low">1–2 Stars</option>
          </select>
        </CardContent>
      </Card>

      <Card className="rounded-2xl border-[#E6DAC4] bg-white shadow-2xs overflow-hidden">
        <CardHeader className="pb-3 border-b border-[#E6DAC4]/60">
          <CardTitle className="text-base font-bold text-[#5E121B]">Submitted Product Ratings</CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E6DAC4] bg-[#F4EBDC]/75 text-left text-[11px] font-semibold uppercase tracking-wider text-[#5E121B]">
                <th className="px-5 py-3">Product</th>
                <th className="px-5 py-3">Reviewer</th>
                <th className="px-5 py-3">Rating</th>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Moderation</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-b border-[#E6DAC4]/60 hover:bg-[#FAF6EE]/80">
                  <td className="px-5 py-3">
                    <p className="font-semibold text-[#3D0D14]">{r.productName}</p>
                    <p className="text-[11px] text-[#7A5C38]">{r.category}</p>
                  </td>
                  <td className="px-5 py-3 text-xs text-[#5A3A1E]">{r.reviewerLabel}</td>
                  <td className="px-5 py-3">
                    <div className="inline-flex items-center gap-1 font-bold text-[#9E6822] tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-[#F5C518] text-[#F5C518]" />
                      <span>{r.rating}.0</span>
                    </div>
                  </td>
                  <td className="px-5 py-3 text-xs text-[#7A5C38]">
                    {new Date(r.updatedAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                        r.status === 'approved'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {r.status === 'approved' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <EyeOff className="w-3 h-3" />
                      )}
                      <span>{r.status === 'approved' ? 'Approved' : 'Hidden'}</span>
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void toggleStatus(r)}
                        className="h-8 px-2.5 text-xs text-[#5E121B]"
                      >
                        {r.status === 'approved' ? 'Hide' : 'Approve'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void deleteReview(r)}
                        className="h-8 px-2.5 text-xs text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-[#7A5C38]">
                    {loading ? 'Loading ratings...' : 'No customer ratings recorded yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
