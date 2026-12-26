'use client'

// Building blocks shared by the sign-in and sign-up pages.

import { useEffect, useId, useState, useSyncExternalStore, type ComponentProps, type ComponentType, type ReactNode } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { AlertCircle, Eye, EyeOff } from 'lucide-react'
import { Navbar } from '@/components/Navbar'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { getSession, safeNextPath, verifySession, type Session } from '@/lib/auth'

/** Where this account goes after signing in. */
function destination(session: Session, next: string | null): string {
  const adminPage = next !== null && /^\/(admin|analytics)(\/|\?|#|$)/.test(next)
  if (session.role === 'admin') return next && !next.startsWith('/dashboard') ? next : '/admin'
  return next && !adminPage ? next : '/dashboard'
}

/** The validated `?next=` path, and a function that goes there. */
export function useAuthRedirect() {
  const router = useRouter()
  const next = safeNextPath(useSearchParams()?.get('next'))

  useEffect(() => {
    if (!getSession()) return
    let active = true
    // The stored session may have expired. Trusting it would bounce the visitor
    // between this page and one that asks them to sign in.
    void verifySession().then((session) => {
      if (active && session) router.replace(destination(session, next))
    })
    return () => {
      active = false
    }
  }, [router, next])

  return {
    next,
    finish: (session: Session) => router.replace(destination(session, next)),
  }
}

export function AuthPage({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#FAF6EE]">
      <Navbar />
      <main className="flex justify-center px-4 py-8 sm:py-12">
        <Card className="w-full max-w-md self-start border-[#E6DAC4] bg-white shadow-xl shadow-[#5E121B]/10">
          <CardContent className="px-5 sm:px-8 py-2">
            <h1 className="text-2xl font-bold text-[#5E121B]">{title}</h1>
            <p className="text-sm text-[#5E121B]/80 mt-1 mb-6">{intro}</p>
            {children}
          </CardContent>
        </Card>
      </main>
    </div>
  )
}

export function AuthFallback() {
  return (
    <div role="status" className="min-h-screen flex items-center justify-center bg-[#FAF6EE]">
      <div className="w-10 h-10 rounded-full border-4 border-[#5E121B] border-t-transparent animate-spin" />
      <span className="sr-only">Loading</span>
    </div>
  )
}

/** Error for the whole form; announced as soon as it appears. */
export function FormError({ children }: { children?: ReactNode }) {
  return (
    <div role="alert">
      {children && (
        <p className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{children}</span>
        </p>
      )}
    </div>
  )
}

type FieldProps = Omit<ComponentProps<typeof Input>, 'id'> & {
  label: string
  icon?: ComponentType<{ className?: string }>
  hint?: string
  error?: string
  optional?: boolean
}

export function Field({ label, icon: Icon, hint, error, optional, type, className = '', ...input }: FieldProps) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  const isPassword = type === 'password'
  const note = error || hint
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-[#5E121B]">
        {label}
        {optional && <span className="font-normal text-[#7A5C38]"> (optional)</span>}
      </label>
      <div className="relative">
        {Icon && (
          <span aria-hidden="true">
            <Icon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5E121B]/50" />
          </span>
        )}
        {/* text-base: iOS zooms the page in on smaller input text. */}
        <Input
          {...input}
          id={id}
          type={isPassword && visible ? 'text' : type}
          required={!optional}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
          className={`h-11 text-base sm:text-sm border-[#CDB98F] ${Icon ? 'pl-9' : ''} ${isPassword ? 'pr-12' : ''}`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-md text-[#5E121B]/70 hover:text-[#5E121B] focus-visible:outline-2 focus-visible:outline-[#5E121B] cursor-pointer"
          >
            {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        )}
      </div>
      {note && (
        <p id={`${id}-note`} className={`mt-1 text-xs ${error ? 'font-medium text-red-700' : 'text-[#7A5C38]'}`}>
          {note}
        </p>
      )}
    </div>
  )
}

const noSubscription = () => () => {}

/**
 * Submit button that works only once the page's script runs. Before that the
 * browser would submit the form itself, which can put the password in the URL;
 * a disabled submit button also blocks submitting with Enter.
 */
export function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  const ready = useSyncExternalStore(noSubscription, () => true, () => false)
  return (
    <Button
      type="submit"
      disabled={!ready || busy}
      className={`w-full h-12 bg-[#5E121B] text-[#FAF6EE] hover:bg-[#450B12] border border-[#B88A3B]/30 text-base font-semibold cursor-pointer ${busy ? '' : 'disabled:opacity-100'}`}
    >
      {children}
    </Button>
  )
}

/** Move focus to the first field marked invalid, after React has rendered it. */
export function focusFirstError(form: HTMLFormElement) {
  setTimeout(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
}
