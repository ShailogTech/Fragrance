// Order lifecycle, shared by client and server. The API is the only writer;
// UIs use these helpers so no screen invents its own rules.
//
//   Pending Payment → Processing → Confirmed → Shipped → Delivered
//          └─────────────┴────────────┴──→ Cancelled   Shipped/Delivered → Returned
//
// An order is created as 'Pending Payment' (stock reserved). Only a payment
// verified by the server moves it to 'Processing'; nobody can do that by hand.

export const ORDER_STATUSES = [
  'Pending Payment',
  'Processing',
  'Confirmed',
  'Shipped',
  'Delivered',
  'Cancelled',
  'Returned',
] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

const ADMIN_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  'Pending Payment': ['Cancelled'],
  Processing: ['Confirmed', 'Shipped', 'Cancelled'],
  Confirmed: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered', 'Returned'],
  Delivered: ['Returned'],
  Cancelled: [],
  Returned: [],
}

const CUSTOMER_CANCELLABLE: ReadonlySet<string> = new Set(['Pending Payment', 'Processing'])

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && (ORDER_STATUSES as readonly string[]).includes(value)
}

/** Statuses an admin may move this order to (never includes the current one). */
export function nextAdminStatuses(current: string | undefined): readonly OrderStatus[] {
  return isOrderStatus(current) ? ADMIN_TRANSITIONS[current] : []
}

export function canCustomerCancel(status: string | undefined): boolean {
  return CUSTOMER_CANCELLABLE.has(status ?? '')
}

/** Whether the order counts as a sale (paid, and neither cancelled nor returned). */
export function countsAsRevenue(status: string | undefined): boolean {
  return isOrderStatus(status) && status !== 'Pending Payment' && status !== 'Cancelled' && status !== 'Returned'
}
