'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter, useSearchParams } from 'next/navigation'
import { Mail, Lock, User as UserIcon, Phone, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { useToast } from '@/hooks/use-toast'
import { ensureAdminSeed, signup } from '@/lib/auth'
import { BRAND_LOGO_URL } from '@/lib/catalog-data'
import { Navbar } from '@/components/Navbar'
import { ClientStateProvider, useClientState } from '@/lib/client-state'

function sanitizeNext(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw === '/signup') {
    return '/dashboard'
  }
  return raw
}

function SignupInner() {
  const router = useRouter()
  const params = useSearchParams()
  const rawNext = params?.get('next')
  const next = sanitizeNext(rawNext)
  const { toast } = useToast()
  const { session } = useClientState()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    ensureAdminSeed()
    if (session) router.replace(next)
  }, [router, session, next])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirm) {
      toast({
        title: 'Passwords do not match',
        description: 'Please re-enter your password.',
        variant: 'destructive',
      })
      return
    }
    setSubmitting(true)
    const result = await signup({ email, name, password, phone, role: 'customer' })
    setSubmitting(false)
    if (!result.ok) {
      toast({ title: 'Sign up failed', description: result.error, variant: 'destructive' })
      return
    }
    toast({
      title: 'Account created',
      description: `Welcome to Shri Fragrance, ${result.session?.name}!`,
    })
    router.replace(next)
  }

  const loginHref = rawNext ? `/login?next=${encodeURIComponent(next)}` : '/login'

  return (
    <div className="min-h-screen bg-[#FAF6EE]">
      <Navbar />

      <div className="flex items-center justify-center p-4 py-10">
        <div className="w-full max-w-md">
          <Link href="/" className="flex items-center justify-center gap-2.5 mb-6">
            <Image
              src={BRAND_LOGO_URL}
              alt="Shri Fragrance"
              width={40}
              height={32}
              className="h-9 w-auto object-contain"
            />
            <span className="text-xl font-bold text-[#5E121B] tracking-wide">Shri Fragrance</span>
          </Link>

          <Card className="border-[#E6DAC4] bg-white shadow-2xl shadow-[#5E121B]/10">
            <CardContent className="p-8">
              <h1 className="text-2xl font-bold text-[#5E121B]">Create an account</h1>
              <p className="text-sm text-[#5E121B]/65 mt-1 mb-6">
                Join the sacred journey of South Indian fragrances.
              </p>

              <form onSubmit={submit} className="space-y-4">
                <label className="block">
                  <span className="text-xs font-medium text-[#5E121B]/75 mb-1 block">Full Name</span>
                  <div className="relative">
                    <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5E121B]/40" />
                    <Input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      placeholder="Your name"
                      className="pl-9 h-11 border-[#E6DAC4]"
                    />
                  </div>
                </label>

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
                  <span className="text-xs font-medium text-[#5E121B]/75 mb-1 block">
                    Phone <span className="text-[#5E121B]/40">(optional)</span>
                  </span>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5E121B]/40" />
                    <Input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 ..."
                      className="pl-9 h-11 border-[#E6DAC4]"
                    />
                  </div>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs font-medium text-[#5E121B]/75 mb-1 block">Password</span>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5E121B]/40" />
                      <Input
                        type="password"
                        autoComplete="new-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min 8 chars, letters + numbers"
                        className="pl-9 h-11 border-[#E6DAC4]"
                      />
                    </div>
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-[#5E121B]/75 mb-1 block">Confirm</span>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5E121B]/40" />
                      <Input
                        type="password"
                        autoComplete="new-password"
                        required
                        value={confirm}
                        onChange={(e) => setConfirm(e.target.value)}
                        placeholder="Repeat"
                        className="pl-9 h-11 border-[#E6DAC4]"
                      />
                    </div>
                  </label>
                </div>

                <Button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 bg-[#5E121B] text-[#FAF6EE] hover:bg-[#450B12] border border-[#B88A3B]/30 font-semibold transition-all shadow-md shadow-[#5E121B]/25"
                >
                  {submitting ? 'Creating Account...' : 'Create Account'}{' '}
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </form>

              <p className="mt-6 text-center text-sm text-[#5E121B]/70">
                Already have an account?{' '}
                <Link href={loginHref} className="text-[#9E6822] font-semibold hover:underline">
                  Sign in
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAF6EE]">
          <div className="w-10 h-10 rounded-full border-4 border-[#5E121B] border-t-transparent animate-spin" />
        </div>
      }
    >
      <ClientStateProvider>
        <SignupInner />
      </ClientStateProvider>
    </Suspense>
  )
}
