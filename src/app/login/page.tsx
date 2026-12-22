'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Mail, Lock, ArrowRight, Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { useToast } from '@/hooks/use-toast'
import { ensureAdminSeed, login } from '@/lib/auth'
import { Navbar } from '@/components/Navbar'
import { ClientStateProvider, useClientState } from '@/lib/client-state'

function sanitizeNext(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw === '/login') {
    return '/dashboard'
  }
  return raw
}

function resolvePostLoginRoute(role: 'admin' | 'customer', rawNext: string | null, sanitizedNext: string): string {
  if (role === 'admin') {
    if (rawNext && sanitizedNext.startsWith('/admin')) return sanitizedNext
    if (rawNext && sanitizedNext !== '/dashboard') return sanitizedNext
    return '/admin'
  }
  if (sanitizedNext.startsWith('/admin')) return '/dashboard'
  return sanitizedNext
}

function LoginInner() {
  const router = useRouter()
  const params = useSearchParams()
  const rawNext = params?.get('next') ?? null
  const next = sanitizeNext(rawNext)
  const { toast } = useToast()
  const { session } = useClientState()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    ensureAdminSeed()
    if (session) {
      if (session.role !== 'admin' && rawNext?.startsWith('/admin')) {
        return
      }
      router.replace(resolvePostLoginRoute(session.role, rawNext, next))
    }
  }, [router, next, rawNext, session])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    const result = await login(email, password)
    setSubmitting(false)
    if (!result.ok || !result.session) {
      toast({ title: 'Login failed', description: result.error, variant: 'destructive' })
      return
    }
    toast({ title: 'Welcome back', description: `Signed in as ${result.session.name}` })
    router.replace(resolvePostLoginRoute(result.session.role, rawNext, next))
  }

  const signupHref = rawNext && !next.startsWith('/admin') ? `/signup?next=${encodeURIComponent(next)}` : '/signup'

  return (
    <div className="min-h-screen bg-[#FAF6EE]">
      <Navbar />

      <div className="flex items-center justify-center p-4 py-12">
        <div className="w-full max-w-md">
          <Card className="border-[#E6DAC4] bg-white shadow-2xl shadow-[#5E121B]/10">
            <CardContent className="p-8">
              <h1 className="text-2xl font-bold text-[#5E121B]">Welcome back</h1>
              <p className="text-sm text-[#5E121B]/65 mt-1 mb-6">
                Sign in to continue your sacred journey.
              </p>

              <form onSubmit={submit} className="space-y-4">
                <label className="block">
                  <span className="text-xs font-medium text-[#5E121B]/75 mb-1 block">Email</span>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5E121B]/40" />
                    <Input
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="pl-9 h-11 border-[#E6DAC4]"
                    />
                  </div>
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[#5E121B]/75 mb-1 block">Password</span>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5E121B]/40" />
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="pl-9 pr-10 h-11 border-[#E6DAC4]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5E121B]/50 hover:text-[#5E121B] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </label>

                <Button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 bg-[#5E121B] text-[#FAF6EE] hover:bg-[#450B12] border border-[#B88A3B]/30 font-semibold transition-all shadow-md shadow-[#5E121B]/25"
                >
                  {submitting ? 'Signing in...' : 'Sign In'} <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </form>

              <p className="text-center text-sm text-[#5E121B]/70 mt-6">
                New to Shri Fragrance?{' '}
                <Link href={signupHref} className="text-[#9E6822] font-semibold hover:underline">
                  Create an account
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAF6EE]">
          <div className="w-10 h-10 rounded-full border-4 border-[#5E121B] border-t-transparent animate-spin" />
        </div>
      }
    >
      <ClientStateProvider>
        <LoginInner />
      </ClientStateProvider>
    </Suspense>
  )
}
