'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { getSession } from '@/lib/auth'

export default function AdminLoginRedirectPage() {
  const router = useRouter()

  useEffect(() => {
    const s = getSession()
    if (s?.role === 'admin') {
      router.replace('/admin')
    } else {
      router.replace('/login?next=/admin')
    }
  }, [router])

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAF6EE]">
      <div className="text-center">
        <div className="w-10 h-10 rounded-full border-4 border-[#5E121B] border-t-transparent animate-spin mx-auto mb-3" />
        <p className="text-sm text-[#5E121B]/75">Redirecting to sign in...</p>
      </div>
    </div>
  )
}
