'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  Mail,
  Lock,
  User as UserIcon,
  Phone,
  ArrowRight,
  Eye,
  EyeOff,
  MapPin,
  AtSign,
} from 'lucide-react'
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

  // Account fields
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  // Address fields
  const [houseFlat, setHouseFlat] = useState('')
  const [streetArea, setStreetArea] = useState('')
  const [landmark, setLandmark] = useState('')
  const [city, setCity] = useState('')
  const [stateName, setStateName] = useState('')
  const [pincode, setPincode] = useState('')
  const [country, setCountry] = useState('India')

  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    ensureAdminSeed()
    if (session) router.replace(next)
  }, [router, session, next])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()

    const digits = phone.replace(/\D/g, '')
    if (digits.length < 10) {
      toast({
        title: 'Invalid mobile number',
        description: 'Please enter a valid 10-digit mobile number.',
        variant: 'destructive',
      })
      return
    }
    if (!username.trim()) {
      toast({
        title: 'Username required',
        description: 'Please choose a username.',
        variant: 'destructive',
      })
      return
    }
    if (password !== confirm) {
      toast({
        title: 'Passwords do not match',
        description: 'Please re-enter your password.',
        variant: 'destructive',
      })
      return
    }
    if (!/^\d{6}$/.test(pincode.trim())) {
      toast({
        title: 'Invalid PIN Code',
        description: 'Please enter a valid 6-digit PIN code.',
        variant: 'destructive',
      })
      return
    }
    if (!houseFlat.trim() || !streetArea.trim() || !city.trim() || !stateName.trim() || !country.trim()) {
      toast({
        title: 'Address details incomplete',
        description: 'Please fill in all required address fields.',
        variant: 'destructive',
      })
      return
    }

    setSubmitting(true)
    const result = await signup({
      email,
      name,
      username,
      password,
      phone,
      address: {
        houseFlat: houseFlat.trim(),
        streetArea: streetArea.trim(),
        landmark: landmark.trim() || undefined,
        city: city.trim(),
        state: stateName.trim(),
        pincode: pincode.trim(),
        country: country.trim(),
      },
      role: 'customer',
    })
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

      <div className="flex items-center justify-center p-4 py-8 sm:py-10">
        <div className="w-full max-w-2xl">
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
            <CardContent className="p-5 sm:p-8">
              <h1 className="text-2xl font-bold text-[#5E121B]">Create an account</h1>
              <p className="text-sm text-[#5E121B]/65 mt-1 mb-6">
                Enter your account and delivery address details in one step.
              </p>

              <form onSubmit={submit} className="space-y-6">
                {/* Account Details Section */}
                <div className="space-y-4">
                  <div className="border-b border-[#E6DAC4] pb-2">
                    <h2 className="text-sm font-bold uppercase tracking-wider text-[#5E121B]">
                      Account Details
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <label className="block">
                      <span className="text-xs font-medium text-[#5E121B]/75 mb-1 block">
                        Full Name *
                      </span>
                      <div className="relative">
                        <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5E121B]/40" />
                        <Input
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          required
                          placeholder="Your full name"
                          className="pl-9 h-11 border-[#E6DAC4]"
                        />
                      </div>
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-[#5E121B]/75 mb-1 block">
                        Username *
                      </span>
                      <div className="relative">
                        <AtSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5E121B]/40" />
                        <Input
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          required
                          placeholder="Choose a username"
                          className="pl-9 h-11 border-[#E6DAC4]"
                        />
                      </div>
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-[#5E121B]/75 mb-1 block">
                        Email *
                      </span>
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
                        Mobile Number *
                      </span>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5E121B]/40" />
                        <Input
                          type="tel"
                          inputMode="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="pl-9 h-11 border-[#E6DAC4]"
                        />
                      </div>
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-[#5E121B]/75 mb-1 block">
                        Password *
                      </span>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5E121B]/40" />
                        <Input
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Min 8 chars, letters + numbers"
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

                    <label className="block">
                      <span className="text-xs font-medium text-[#5E121B]/75 mb-1 block">
                        Confirm Password *
                      </span>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5E121B]/40" />
                        <Input
                          type={showConfirm ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          value={confirm}
                          onChange={(e) => setConfirm(e.target.value)}
                          placeholder="Re-enter password"
                          className="pl-9 pr-10 h-11 border-[#E6DAC4]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirm((v) => !v)}
                          aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5E121B]/50 hover:text-[#5E121B] cursor-pointer"
                        >
                          {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Delivery Address Section */}
                <div className="space-y-4">
                  <div className="border-b border-[#E6DAC4] pb-2 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-[#B88A3B]" />
                    <h2 className="text-sm font-bold uppercase tracking-wider text-[#5E121B]">
                      Delivery Address
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <label className="block">
                      <span className="text-xs font-medium text-[#5E121B]/75 mb-1 block">
                        House / Flat Number *
                      </span>
                      <Input
                        value={houseFlat}
                        onChange={(e) => setHouseFlat(e.target.value)}
                        required
                        placeholder="e.g., Flat 4B, Sri Towers"
                        className="h-11 border-[#E6DAC4]"
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-[#5E121B]/75 mb-1 block">
                        Street / Area *
                      </span>
                      <Input
                        value={streetArea}
                        onChange={(e) => setStreetArea(e.target.value)}
                        required
                        placeholder="e.g., Temple Main Road, Anna Nagar"
                        className="h-11 border-[#E6DAC4]"
                      />
                    </label>

                    <label className="block sm:col-span-2">
                      <span className="text-xs font-medium text-[#5E121B]/75 mb-1 block">
                        Landmark <span className="text-[#5E121B]/40">(Optional)</span>
                      </span>
                      <Input
                        value={landmark}
                        onChange={(e) => setLandmark(e.target.value)}
                        placeholder="e.g., Near Karpaga Vinayagar Temple"
                        className="h-11 border-[#E6DAC4]"
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-[#5E121B]/75 mb-1 block">
                        City *
                      </span>
                      <Input
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        required
                        placeholder="e.g., Salem"
                        className="h-11 border-[#E6DAC4]"
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-[#5E121B]/75 mb-1 block">
                        State *
                      </span>
                      <Input
                        value={stateName}
                        onChange={(e) => setStateName(e.target.value)}
                        required
                        placeholder="e.g., Tamil Nadu"
                        className="h-11 border-[#E6DAC4]"
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-[#5E121B]/75 mb-1 block">
                        PIN Code *
                      </span>
                      <Input
                        value={pincode}
                        onChange={(e) =>
                          setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        inputMode="numeric"
                        maxLength={6}
                        required
                        placeholder="6-digit PIN code"
                        className="h-11 border-[#E6DAC4]"
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-[#5E121B]/75 mb-1 block">
                        Country *
                      </span>
                      <Input
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        required
                        placeholder="India"
                        className="h-11 border-[#E6DAC4]"
                      />
                    </label>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 bg-[#5E121B] text-[#FAF6EE] hover:bg-[#450B12] border border-[#B88A3B]/30 font-semibold transition-all shadow-md shadow-[#5E121B]/25 cursor-pointer"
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
