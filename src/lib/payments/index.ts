// Resolves the active payment provider (server-only).
//
// PAYMENT_PROVIDER unset → payments are off and the store takes no orders.
// PAYMENT_PROVIDER=mock  → simulated payments, honoured only when both the
//   database and the visitor are on this machine, so the setting cannot turn
//   a deployed store into one that ships unpaid orders. A visitor can fake the
//   Host header, so a production build also needs LOCAL_PREVIEW=1, which only
//   "npm run preview" and "npm test" set; both listen on 127.0.0.1 only.

import { mockPaymentProvider } from './mock'
import type { PaymentProvider } from './types'

export * from './types'

const LIVE_PROVIDERS: Record<string, PaymentProvider> = {
  // Register the chosen gateway's adapter here.
}

const LOOPBACK = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i

/** A Request, or `{ headers: await headers() }` in a server component. */
export interface RequestLike {
  headers: Pick<Headers, 'get' | 'has'>
}

function isLocalPreview(req: RequestLike): boolean {
  if (process.env.NODE_ENV === 'production' && process.env.LOCAL_PREVIEW !== '1') return false
  const forwarded =
    req.headers.has('cf-connecting-ip') || req.headers.has('x-forwarded-proto')
      ? req.headers.get('x-forwarded-host') || ''
      : null
  if (forwarded !== null && !LOOPBACK.test(forwarded)) return false
  if (!LOOPBACK.test(req.headers.get('host') || '')) return false
  return /^mongodb:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|\?|$)/i.test(process.env.MONGODB_URI || '')
}

export function getPaymentProvider(req: RequestLike): PaymentProvider | null {
  const id = (process.env.PAYMENT_PROVIDER || '').trim().toLowerCase()
  if (id === 'mock') return isLocalPreview(req) ? mockPaymentProvider : null
  return Object.hasOwn(LIVE_PROVIDERS, id) ? LIVE_PROVIDERS[id] : null
}
