import { createShiprocketOrder, ShiprocketError, trackOrder } from '../shiprocket'
import { ShippingError, type ShippingProvider } from './types'

async function translate<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run()
  } catch (e) {
    if (e instanceof ShiprocketError) throw new ShippingError(e.status || 502, e.message)
    throw e
  }
}

export const shiprocketProvider: ShippingProvider = {
  id: 'shiprocket',
  createShipment: (r) =>
    translate(async () => {
      const res = await createShiprocketOrder({
        id: r.orderId,
        createdAt: r.createdAt,
        total: r.total,
        customer: r.customer,
        shipment: {
          address: r.address.line,
          city: r.address.city,
          state: r.address.state,
          pincode: r.address.pincode,
          notes: r.address.notes,
        },
        items: r.items,
      })
      return {
        provider: 'shiprocket',
        reference: res.shiprocketOrderId,
        awbCode: res.awbCode,
        courierName: res.courierName,
        status: res.status || 'NEW',
      }
    }),
  track: (s) => translate(() => trackOrder({ awbCode: s.awbCode, shiprocketOrderId: s.reference })),
}
