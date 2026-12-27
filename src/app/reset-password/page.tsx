'use client'

import { useState, type FormEvent } from 'react'
import Link from '@/components/ShopLink'
import { Lock } from 'lucide-react'
import { ClientStateProvider } from '@/lib/client-state'
import { AuthPage, Field, FormError, SubmitButton } from '../login/_components/AuthForm'

const LINK = 'inline-block py-2 font-semibold text-[#8A5A1C] underline underline-offset-2'

function ResetPassword() {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      // The token sits behind "#", which browsers never send to any server.
      const token = new URLSearchParams(window.location.hash.slice(1)).get('token') ?? ''
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      })
      const data = (await res.json()) as { ok?: boolean; error?: string }
      if (data.ok) {
        window.history.replaceState(null, '', window.location.pathname)
        setDone(true)
      } else setError(data.error || 'Could not save the password. Please try again.')
    } catch {
      setError('Could not reach the server. Please try again.')
    }
    setBusy(false)
  }

  return (
    <AuthPage title="Choose a new password" intro="You will be signed out on every device.">
      <div role="status">
        {done && (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900">
            Your password is changed. <Link href="/login" className="font-semibold underline">Sign in</Link>
          </p>
        )}
      </div>
      {!done && (
        <form method="post" onSubmit={submit} className="space-y-4">
          <FormError>{error}</FormError>
          <Field
            label="New password"
            icon={Lock}
            type="password"
            name="password"
            autoComplete="new-password"
            hint="At least 8 characters with letters and numbers."
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <SubmitButton busy={busy}>{busy ? 'Saving…' : 'Save password'}</SubmitButton>
          <p className="text-center text-sm">
            <Link href="/forgot-password" className={LINK}>Send me a new link</Link>
          </p>
        </form>
      )}
    </AuthPage>
  )
}

export default function ResetPasswordPage() {
  return (
    <ClientStateProvider>
      <ResetPassword />
    </ClientStateProvider>
  )
}
