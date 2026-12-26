'use client'

import type { InputHTMLAttributes } from 'react'
import { SHIPPING_EXPRESS, SHIPPING_STANDARD } from '@/lib/constants'

export interface SavedAddress {
  id: number
  label: string
  name: string
  line1: string
  line2?: string
  city?: string
  state?: string
  pincode: string
  phone: string
  isDefault?: boolean
}

export const EMPTY_FORM = {
  name: '', email: '', phone: '', address: '', city: '', state: '', pincode: '', notes: '',
  method: 'standard' as 'standard' | 'express',
}
export type CheckoutForm = typeof EMPTY_FORM
export type FormErrors = Partial<Record<keyof CheckoutForm, string>>

const STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
]

/** Same rules as POST /api/orders, in the order the fields appear. */
export function validateForm(f: CheckoutForm): FormErrors {
  const errors: FormErrors = {}
  const digits = f.phone.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '')
  if (f.name.trim().length < 2) errors.name = 'Enter the full name for delivery.'
  if (!/^[6-9]\d{9}$/.test(digits)) errors.phone = 'Enter a 10-digit Indian mobile number.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) errors.email = 'Enter an email like name@example.com.'
  if (!f.address.trim()) errors.address = 'Enter the house number, street and area.'
  if (!/^[1-9]\d{5}$/.test(f.pincode.trim())) errors.pincode = 'Enter a 6-digit PIN code.'
  if (!f.city.trim()) errors.city = 'Enter the city or town.'
  if (!STATES.includes(f.state)) errors.state = 'Choose a state.'
  return errors
}

interface Props {
  form: CheckoutForm
  errors: FormErrors
  addresses: SavedAddress[]
  onUse: (address: SavedAddress) => void
  onChange: (patch: Partial<CheckoutForm>) => void
}

const CONTROL = 'mt-1 h-12 w-full rounded-lg border bg-white px-3 text-base text-[#2D1410] focus-visible:outline-2 focus-visible:outline-[#B88A3B]'
const border = (error?: string) => (error ? 'border-red-600' : 'border-[#B9A587]')

export function AddressForm({ form, errors, addresses, onUse, onChange }: Props) {
  const field = (
    key: Exclude<keyof CheckoutForm, 'method'>,
    label: string,
    props: InputHTMLAttributes<HTMLInputElement>,
    wide = false,
  ) => {
    const id = `checkout-${key}`
    const error = errors[key]
    return (
      <div className={wide ? 'sm:col-span-2' : ''}>
        <label htmlFor={id} className="text-sm font-semibold text-[#2D1410]">{label}</label>
        <input
          id={id}
          name={key}
          value={form[key]}
          onChange={(e) => onChange({ [key]: e.target.value })}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`${CONTROL} ${border(error)}`}
          {...props}
        />
        {error && <p id={`${id}-error`} className="mt-1 text-sm text-red-700">{error}</p>}
      </div>
    )
  }

  return (
    <>
      {addresses.length > 0 && (
        <fieldset className="mb-5">
          <legend className="mb-2 text-sm font-semibold text-[#2D1410]">Saved addresses</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {addresses.map((a) => {
              const selected = form.address === a.line1 && form.pincode === a.pincode && form.name === a.name
              return (
                <label key={a.id} className={`flex cursor-pointer gap-3 rounded-xl border p-3 text-sm ${selected ? 'border-[#5E121B] bg-[#FAF6EE]' : 'border-[#D9C7A8]'}`}>
                  <input type="radio" name="saved-address" checked={selected} onChange={() => onUse(a)} className="mt-0.5 h-5 w-5 accent-[#5E121B]" />
                  <span>
                    <strong className="block text-[#2D1410]">{a.label}</strong>
                    <span className="text-[#6B4A32]">{a.name}, {a.line1}, {a.line2} {a.pincode}</span>
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {field('name', 'Full name', { autoComplete: 'name', maxLength: 100 })}
        {field('phone', 'Mobile number', { type: 'tel', inputMode: 'tel', autoComplete: 'tel', maxLength: 16 })}
        {field('email', 'Email for order updates', { type: 'email', inputMode: 'email', autoComplete: 'email', maxLength: 200 }, true)}
        {field('address', 'House number, street and area', { autoComplete: 'street-address', maxLength: 300 }, true)}
        {field('pincode', 'PIN code', { inputMode: 'numeric', autoComplete: 'postal-code', maxLength: 6 })}
        {field('city', 'City or town', { autoComplete: 'address-level2', maxLength: 60 })}
        <div>
          <label htmlFor="checkout-state" className="text-sm font-semibold text-[#2D1410]">State</label>
          <select
            id="checkout-state"
            name="state"
            autoComplete="address-level1"
            value={STATES.includes(form.state) ? form.state : ''}
            onChange={(e) => onChange({ state: e.target.value })}
            aria-invalid={Boolean(errors.state)}
            aria-describedby={errors.state ? 'checkout-state-error' : undefined}
            className={`${CONTROL} ${border(errors.state)}`}
          >
            <option value="">Choose a state</option>
            {STATES.map((s) => <option key={s}>{s}</option>)}
          </select>
          {errors.state && <p id="checkout-state-error" className="mt-1 text-sm text-red-700">{errors.state}</p>}
        </div>
        {field('notes', 'Delivery note (optional)', { autoComplete: 'off', maxLength: 300 })}
      </div>

      <fieldset className="mt-5">
        <legend className="mb-2 text-sm font-semibold text-[#2D1410]">Delivery speed</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {([
            ['standard', 'Standard', '3–5 business days', SHIPPING_STANDARD],
            ['express', 'Express', '1–2 business days', SHIPPING_EXPRESS],
          ] as const).map(([method, name, time, fee]) => (
            <label key={method} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm ${form.method === method ? 'border-[#5E121B] bg-[#FAF6EE]' : 'border-[#D9C7A8]'}`}>
              <input type="radio" name="method" checked={form.method === method} onChange={() => onChange({ method })} className="h-5 w-5 accent-[#5E121B]" />
              <span className="flex-1"><strong className="block text-[#2D1410]">{name}</strong><span className="text-[#6B4A32]">Usually {time}</span></span>
              <span className="font-semibold text-[#2D1410]">₹{fee}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  )
}
