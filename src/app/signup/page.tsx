'use client'

import { Suspense, useState, type ChangeEvent, type FormEvent } from 'react'
import Link from '@/components/ShopLink'
import { Lock, Mail, Phone, User } from 'lucide-react'
import { signup } from '@/lib/auth'
import { ClientStateProvider } from '@/lib/client-state'
import {
  AuthFallback,
  AuthPage,
  Field,
  focusFirstError,
  FormError,
  SubmitButton,
  useAuthRedirect,
} from '../login/_components/AuthForm'

const EMPTY = {
  name: '',
  email: '',
  phone: '',
  password: '',
  houseFlat: '',
  streetArea: '',
  landmark: '',
  city: '',
  state: '',
  pincode: '',
}
type Values = typeof EMPTY
type Errors = Partial<Record<keyof Values, string>>

function validate(v: Values, withAddress: boolean): Errors {
  const errors: Errors = {}
  if (v.name.trim().length < 2) errors.name = 'Enter your full name.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email.trim())) errors.email = 'Enter a valid email address.'
  if (v.phone.replace(/\D/g, '').length < 10) errors.phone = 'Enter a 10-digit mobile number.'
  if (v.password.length < 8 || !/[a-zA-Z]/.test(v.password) || !/\d/.test(v.password)) {
    errors.password = 'Use at least 8 characters with letters and numbers.'
  }
  if (withAddress) {
    if (!v.houseFlat.trim()) errors.houseFlat = 'Enter your house or flat number.'
    if (!v.streetArea.trim()) errors.streetArea = 'Enter your street or area.'
    if (!v.city.trim()) errors.city = 'Enter your city.'
    if (!v.state.trim()) errors.state = 'Enter your state.'
    if (!/^[1-9]\d{5}$/.test(v.pincode)) errors.pincode = 'Enter a 6-digit PIN code.'
  }
  return errors
}

function SignupInner() {
  const { next, finish } = useAuthRedirect()
  const [values, setValues] = useState(EMPTY)
  const [withAddress, setWithAddress] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const bind = (name: keyof Values) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      const value = name === 'pincode' ? e.target.value.replace(/\D/g, '').slice(0, 6) : e.target.value
      setValues((prev) => ({ ...prev, [name]: value }))
      setErrors((prev) => (prev[name] ? { ...prev, [name]: undefined } : prev))
    },
  })

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (submitting) return
    const form = e.currentTarget
    setFormError('')
    const found = validate(values, withAddress)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      focusFirstError(form)
      return
    }

    setSubmitting(true)
    const { name, email, phone, password, ...address } = values
    const result = await signup({ name, email, phone, password, ...(withAddress ? { address } : {}) })
    if (result.ok && result.session) {
      finish(result.session)
      return
    }
    const message = result.error || 'Could not create the account. Please try again.'
    if (result.field && result.field in EMPTY) {
      setErrors({ [result.field]: message })
      focusFirstError(form)
    } else {
      setFormError(message)
    }
    setSubmitting(false)
  }

  const loginHref = next ? `/login?next=${encodeURIComponent(next)}` : '/login'

  return (
    <AuthPage
      title="Create an account"
      intro={next?.startsWith('/checkout') ? 'Your cart is saved and waiting at checkout.' : 'Save favourites, keep addresses and follow your orders.'}
    >
      <form method="post" onSubmit={submit} noValidate className="space-y-4">
        <FormError>{formError}</FormError>
        <Field label="Full name" icon={User} autoComplete="name" {...bind('name')} />
        <Field
          label="Email"
          icon={Mail}
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          {...bind('email')}
        />
        <Field
          label="Mobile number"
          icon={Phone}
          type="tel"
          autoComplete="tel"
          hint="For questions about your delivery."
          {...bind('phone')}
        />
        <Field
          label="Password"
          icon={Lock}
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters with letters and numbers."
          {...bind('password')}
        />

        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-[#5E121B]">
          <input
            type="checkbox"
            checked={withAddress}
            onChange={(e) => setWithAddress(e.target.checked)}
            className="h-5 w-5 accent-[#5E121B]"
          />
          Add a delivery address now (optional)
        </label>

        {withAddress && (
          <fieldset className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-4">
            <legend className="sr-only">Delivery address</legend>
            <Field label="House / flat number" autoComplete="address-line1" className="col-span-full" {...bind('houseFlat')} />
            <Field label="Street / area" autoComplete="address-line2" className="col-span-full" {...bind('streetArea')} />
            <Field label="Landmark" optional autoComplete="address-line3" className="col-span-full" {...bind('landmark')} />
            <Field label="City" autoComplete="address-level2" {...bind('city')} />
            <Field label="State" autoComplete="address-level1" {...bind('state')} />
            <Field label="PIN code" inputMode="numeric" autoComplete="postal-code" {...bind('pincode')} />
          </fieldset>
        )}

        <SubmitButton busy={submitting}>{submitting ? 'Creating account…' : 'Create account'}</SubmitButton>
      </form>

      <p className="mt-5 text-center text-sm text-[#5E121B]/80">
        Already have an account?{' '}
        <Link href={loginHref} className="inline-block py-2 font-semibold text-[#8A5A1C] underline underline-offset-2">
          Sign in
        </Link>
      </p>
    </AuthPage>
  )
}

export default function SignupPage() {
  return (
    <Suspense fallback={<AuthFallback />}>
      <ClientStateProvider>
        <SignupInner />
      </ClientStateProvider>
    </Suspense>
  )
}
