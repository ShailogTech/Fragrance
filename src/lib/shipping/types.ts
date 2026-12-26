// Delivery-partner contract. Adding a partner means implementing this
// interface and registering it in ./index.ts; nothing else in the app knows
// which courier company is behind it.

export interface ShipmentRequest {
  orderId: string
  createdAt: number
  /** Goods value actually charged. Orders are always prepaid. */
  total: number
  customer: { name: string; email: string; phone: string }
  address: { line: string; city: string; state: string; pincode: string; notes?: string }
  items: Array<{ name: string; quantity: number; price: number }>
}

export interface ShipmentRecord {
  provider: string
  /** The partner's reference used for later lookups. */
  reference: string
  awbCode?: string
  courierName?: string
  status?: string
}

export interface TrackingResult {
  currentStatus: string
  courier?: string
  awb?: string
  deliveredDate?: string | null
  activities: Array<{ date: string; time?: string; location?: string; status: string; remark?: string }>
}

export interface ShippingProvider {
  id: string
  createShipment(request: ShipmentRequest): Promise<ShipmentRecord>
  track(shipment: ShipmentRecord): Promise<TrackingResult>
}

export class ShippingError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
