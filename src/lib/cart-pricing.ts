// What the cart looks like against the current catalog. Shared by the cart and
// checkout pages; the server prices the order again when it is placed.

import type { CartLine } from './cart'
import { isProductVisible, resolveProductDetails, type AdminProduct } from './catalog-data'

export type LineProblem = 'unavailable' | 'sold-out' | 'too-many'

export interface PricedLine extends CartLine {
  originalPrice: number
  /** Units on sale now; undefined until the live catalog has loaded. */
  stock?: number
  problem?: LineProblem
}

export function priceCart(cart: CartLine[], catalog: AdminProduct[], catalogReady: boolean): PricedLine[] {
  const byId = new Map(catalog.filter(isProductVisible).map((p, i) => [p.id, { p, i }]))
  return cart.map((line) => {
    const entry = byId.get(line.id)
    if (!catalogReady) return { ...line, originalPrice: line.price }
    if (!entry) return { ...line, originalPrice: line.price, problem: 'unavailable' }
    const live = resolveProductDetails(entry.p, entry.i)
    const stock = entry.p.status === 'Out of Stock' ? 0 : live.stock
    const problem: LineProblem | undefined =
      live.price <= 0 ? 'unavailable' : stock < 1 ? 'sold-out' : line.quantity > stock ? 'too-many' : undefined
    return { ...line, name: live.name, image: live.image, price: live.price || line.price, originalPrice: live.originalPrice, stock, problem }
  })
}

/** Lines that cannot be bought at all do not count towards the total. */
export function cartSubtotal(lines: PricedLine[]): number {
  return lines
    .filter((l) => l.problem !== 'unavailable' && l.problem !== 'sold-out')
    .reduce((sum, l) => sum + l.price * l.quantity, 0)
}
