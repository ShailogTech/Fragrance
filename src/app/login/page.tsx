'use client'

import { Suspense, useState, type FormEvent } from 'react'
import Link from '@/components/ShopLink'
import { Lock, Mail } from 'lucide-react'
import { login } from '@/lib/auth'
import { ClientStateProvider } from '@/lib/client-state'
import { AuthFallback, AuthPage, Field, FormError, SubmitButton, useAuthRedirect } from './_components/AuthForm'

function LoginInner() {
  const { next, finish } = useAuthRedirect()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setError('')
    const result = await login(email, password)
    if (result.ok && result.session) {
      finish(result.session) // keep the button busy until the next page is there
      return
    }
    setError(result.error || 'Could not sign you in. Please try again.')
    setSubmitting(false)
  }

  return (
    <AuthPage
      title="Welcome back"
      intro={next?.startsWith('/checkout') ? 'Sign in to continue to checkout. Your cart is saved.' : 'Sign in to your account.'}
    >
      <form method="post" onSubmit={submit} className="space-y-4">
        <FormError>{error}</FormError>
        <Field
          label="Email"
          icon={Mail}
          type="email"
          name="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Field
          label="Password"
          icon={Lock}
          type="password"
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <p className="-mt-2 text-right text-sm">
          <Link href="/forgot-password" className="inline-block py-2 font-semibold text-[#8A5A1C] underline underline-offset-2">
            Forgot password?
          </Link>
        </p>
        <SubmitButton busy={submitting}>{submitting ? 'Signing in…' : 'Sign in'}</SubmitButton>
      </form>

      <p className="text-center text-sm text-[#5E121B]/80 mt-5">
        New to Shri Fragrance?{' '}
        <Link
          href={next ? `/signup?next=${encodeURIComponent(next)}` : '/signup'}
          className="inline-block py-2 font-semibold text-[#8A5A1C] underline underline-offset-2"
        >
          Create an account
        </Link>
      </p>
    </AuthPage>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthFallback />}>
      <ClientStateProvider>
        <LoginInner />
      </ClientStateProvider>
    </Suspense>
  )
}
