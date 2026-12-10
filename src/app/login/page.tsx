'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Flame, Mail, Lock, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { useToast } from '@/hooks/use-toast'
import { ensureAdminSeed, login, getSession } from '@/lib/auth'
import { Navbar } from '@/components/Navbar'
import { ClientStateProvider, useClientState } from '@/lib/client-state'

function LoginInner() {
  const router = useRouter()
  const params = useSearchParams()
  const next = params?.get('next') || '/'
  const { toast } = useToast()
  const { session } = useClientState()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    ensureAdminSeed()
    if (session) router.replace(next)
  }, [router, next, session])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    const result = await login(email, password)
    setSubmitting(false)
    if (!result.ok) {
      toast({ title: 'Login failed', description: result.error })
      return
    }
    toast({ title: 'Welcome back', description: `Signed in as ${result.session?.name}` })
    if (result.session?.role === 'admin') router.replace('/admin')
    else router.replace(next === '/login' ? '/' : next)
  }

  return (
    <div className="min-h-screen bg-[#FAF6EE]">
      <Navbar />

      <div className="flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="w-full max-w-md">
            <Card className="border-[#E6DAC4] bg-white shadow-2xl shadow-[#5E121B]/10">
              <CardContent className="p-8">
                <h1 className="text-2xl font-bold text-[#5E121B]">Welcome back</h1>
                <p className="text-sm text-[#5E121B]/60 mt-1 mb-6">Sign in to continue your sacred journey.</p>

                <form onSubmit={submit} className="space-y-4">
                  <label className="block">
                    <span className="text-xs font-medium text-[#5E121B]/70 mb-1 block">Email</span>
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
                    <span className="text-xs font-medium text-[#5E121B]/70 mb-1 block">Password</span>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5E121B]/40" />
                      <Input
                        type="password"
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="pl-9 h-11 border-[#E6DAC4]"
                      />
                    </div>
                  </label>

                  <Button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-11 bg-[#5E121B] text-[#FAF6EE] hover:bg-[#450B12] border border-[#B88A3B]/30 font-semibold transition-all shadow-md shadow-[#5E121B]/25"
                  >
                    Sign In <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </form>

                <p className="text-center text-sm text-[#5E121B]/70 mt-6">
                  New to Shri Fragrance?{' '}
                  <Link href="/signup" className="text-[#D4A853] font-semibold hover:underline">
                    Create an account
                  </Link>
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <ClientStateProvider>
      <Suspense fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAF6EE]">
          <div className="w-10 h-10 rounded-full border-4 border-[#5E121B] border-t-transparent animate-spin" />
        </div>
      }>
        <LoginInner />
      </Suspense>
    </ClientStateProvider>
  )
}