// Resolves the active delivery partner (server-only).
//
// SHIPPING_PROVIDER unset → manual fulfilment: no courier API is ever called
// and the admin enters the courier and tracking number when marking an order
// as shipped. Set SHIPPING_PROVIDER=shiprocket to use the existing Shiprocket
// integration. Shadowfax is under evaluation: implement ShippingProvider from
// their API contract and register it below once it is approved.

import { shiprocketProvider } from './shiprocket-adapter'
import type { ShippingProvider } from './types'

export * from './types'

const PROVIDERS: Record<string, ShippingProvider> = {
  shiprocket: shiprocketProvider,
}

export function getShippingProvider(id = process.env.SHIPPING_PROVIDER): ShippingProvider | null {
  const key = (id || '').trim().toLowerCase()
  return Object.hasOwn(PROVIDERS, key) ? PROVIDERS[key] : null
}

/** The provider that created a shipment, if it is still the enabled one. */
export function providerForShipment(provider: string | undefined): ShippingProvider | null {
  const active = getShippingProvider()
  return active && active.id === provider ? active : null
}
