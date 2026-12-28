// Approved delivery policy. Shared by checkout, order pricing, and the store UI.
export const TAMIL_NADU_DELIVERY = 60
export const OTHER_INDIA_DELIVERY = 100
export const FREE_DELIVERY_ABOVE = 500
const FREE_DELIVERY_PAise = FREE_DELIVERY_ABOVE * 100

export const INDIAN_STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
] as const

export type IndianState = (typeof INDIAN_STATES)[number]
export function isIndianState(value: unknown): value is IndianState {
  return typeof value === 'string' && (INDIAN_STATES as readonly string[]).includes(value)
}

function paise(value: number): number {
  if (!Number.isFinite(value) || value < 0 || !Number.isSafeInteger(Math.round(value * 100))) throw new Error('Invalid monetary value')
  return Math.round(value * 100)
}

export function netMerchandiseSubtotal(subtotal: number, discount = 0): number {
  return Math.max(0, paise(subtotal) - paise(discount)) / 100
}

export function qualifiesForFreeDelivery(subtotal: number, discount = 0): boolean {
  return paise(netMerchandiseSubtotal(subtotal, discount)) > FREE_DELIVERY_PAise
}

/** A valid delivery state is required even for a free shipment. */
export function deliveryFee(state: unknown, subtotal: number, discount = 0): number | null {
  if (!isIndianState(state)) return null
  if (qualifiesForFreeDelivery(subtotal, discount)) return 0
  return state === 'Tamil Nadu' ? TAMIL_NADU_DELIVERY : OTHER_INDIA_DELIVERY
}

export function checkoutTotal(subtotal: number, discount: number, fee: number): number {
  return (paise(netMerchandiseSubtotal(subtotal, discount)) + paise(fee)) / 100
}

// Existing products and discounts use whole rupees. Present the next usable
// rupee, rather than promising free delivery for exactly ₹500.
export function amountToFreeDelivery(subtotal: number, discount = 0): number {
  const missing = FREE_DELIVERY_PAise + 1 - paise(netMerchandiseSubtotal(subtotal, discount))
  return Math.max(0, Math.ceil(missing / 100))
}

export const DELIVERY_NOTE = 'Delivery: ₹60 within Tamil Nadu, ₹100 elsewhere in India. Free delivery above ₹500 after discounts.'
