// Client for the order API. The server is the only source of truth: orders
// contain addresses and phone numbers, so nothing is cached in the browser.

import type { CartLine } from './cart'
import { authHeaders } from './client-auth'

/** Earlier versions cached orders here; kept only so it can be cleared. */
export const ORDERS_KEY = 'shri:orders'

export interface CustomerDetails {
  name: string
  email: string
  phone: string
}

export interface ShipmentDetails {
  address: string
  city: string
  state: string
  pincode: string
  notes?: string
  method?: 'standard' | 'express'
}

export interface StoredOrder {
  id: string
  /** Display date, derived from createdAt. */
  date: string
  items: CartLine[]
  total: number
  subtotal?: number
  discountAmount?: number
  couponCode?: string
  shippingFee?: number
  status: string
  /** 'online'; older rows may hold 'upi' or 'card'. */
  payment?: string
  paymentInfo?: {
    provider?: string
    status: 'created' | 'paid' | 'failed'
    refundDue?: boolean
    paidAt?: number
    expiresAt?: number
    reviewNotes?: string[]
    refund?: { amount: number; references: string[]; at: number }
  }
  courierCancelDue?: string
  bookingFailed?: boolean
  shipping?: { provider?: string; reference?: string; awbCode?: string; courierName?: string; status?: string }
  customer?: CustomerDetails
  shipment?: ShipmentDetails
  uid?: string
  userEmail?: string
  createdAt?: number
}

type ApiResult<T> = ({ ok: true } & T) | { ok: false; error: string; code?: string; [key: string]: unknown }

async function call<T>(path: string, init: { method?: string; body?: unknown }, fallback: string): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      method: init.method,
      headers: await authHeaders(),
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
      cache: 'no-store',
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.ok) return { ...data, ok: false, error: data.error || fallback }
    return data
  } catch {
    return { ok: false, error: 'You seem to be offline. Please check your connection and try again.', code: 'NETWORK' }
  }
}

function withDate(order: StoredOrder): StoredOrder {
  if (!order.createdAt) return order
  const date = new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  return { ...order, date }
}

async function listOrders(path: string): Promise<{ ok: boolean; orders: StoredOrder[]; error?: string }> {
  const data = await call<{ orders: StoredOrder[] }>(path, {}, 'Could not load orders.')
  return data.ok ? { ok: true, orders: data.orders.map(withDate) } : { ok: false, orders: [], error: data.error }
}

export function fetchMyOrdersResult() {
  try {
    localStorage.removeItem(ORDERS_KEY)
  } catch {
    /* storage unavailable */
  }
  return listOrders('/api/orders')
}

export async function fetchMyOrders(): Promise<StoredOrder[]> {
  return (await fetchMyOrdersResult()).orders
}

export function fetchAllOrdersResult() {
  return listOrders('/api/orders?all=1')
}

export async function fetchAllOrders(): Promise<StoredOrder[]> {
  return (await fetchAllOrdersResult()).orders
}

export async function updateOrderStatusOnServer(
  id: string,
  status: string,
  tracking?: { courierName?: string; awbCode?: string },
): Promise<{ ok: boolean; error?: string }> {
  return call(`/api/orders/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status, tracking } }, 'Could not update the order.')
}

export function cancelOrder(id: string): Promise<{ ok: boolean; error?: string }> {
  return updateOrderStatusOnServer(id, 'Cancelled')
}

export interface CreatedOrder {
  order: { id: string; status: string; total: number; expiresAt?: number }
  payment: { provider: string; action: { type: string; url?: string; params?: Record<string, string> } | null }
}

/** Create an order awaiting payment. `total` must be what the customer saw. */
export function submitOrder(input: {
  items: CartLine[]
  total: number
  customer: CustomerDetails
  shipment: ShipmentDetails
  couponCode?: string
  idempotencyKey: string
}) {
  const items = input.items.map(({ id, quantity }) => ({ id, quantity }))
  return call<CreatedOrder>('/api/orders', { method: 'POST', body: { ...input, items } }, 'Could not place your order. Please try again.')
}

/** Continue paying for an order that is still reserved. */
export function resumePayment(orderId: string) {
  return call<CreatedOrder>(`/api/orders/${encodeURIComponent(orderId)}/payment`, {}, 'Could not open the payment. Please try again.')
}

export function completeMockPayment(orderId: string, outcome: 'paid' | 'failed') {
  return call<{ result: string }>('/api/payments/mock', { method: 'POST', body: { orderId, outcome } }, 'Test payment failed.')
}
