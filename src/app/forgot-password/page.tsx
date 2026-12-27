'use client'

import { useState, type FormEvent } from 'react'
import Link from '@/components/ShopLink'
import { Mail } from 'lucide-react'
import { ClientStateProvider } from '@/lib/client-state'
import { AuthPage, Field, FormError, SubmitButton } from '../login/_components/AuthForm'

function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = (await res.json()) as { ok?: boolean; error?: string }
      if (data.ok) setSent(true)
      else setError(data.error || 'Could not send the email. Please try again.')
    } catch {
      setError('Could not reach the server. Please try again.')
    }
    setBusy(false)
  }

  return (
    <AuthPage title="Forgot your password?" intro="Enter your email and we will send a link to choose a new one.">
      <div role="status">
        {sent && (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900">
            If {email.trim()} has an account, a link is on its way. It works once, for 30 minutes. Check your spam folder too.
          </p>
        )}
      </div>
      {!sent && (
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
          <SubmitButton busy={busy}>{busy ? 'Sending…' : 'Send link'}</SubmitButton>
        </form>
      )}
      <p className="mt-5 text-center text-sm">
        <Link href="/login" className="inline-block py-2 font-semibold text-[#8A5A1C] underline underline-offset-2">
          Back to sign in
        </Link>
      </p>
    </AuthPage>
  )
}

export default function ForgotPasswordPage() {
  return (
    <ClientStateProvider>
      <ForgotPassword />
    </ClientStateProvider>
  )
}
