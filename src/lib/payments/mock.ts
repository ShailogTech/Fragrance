// Simulated gateway for local previews and tests. Takes no money.

import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import { PaymentSignatureError, type PaymentEvent, type PaymentProvider } from './types'

export const MOCK_SIGNATURE_HEADER = 'x-mock-signature'

export function signMockPayload(rawBody: string): string {
  return createHmac('sha256', `mock-payments:${process.env.AUTH_SECRET || ''}`).update(rawBody).digest('hex')
}

export const mockPaymentProvider: PaymentProvider = {
  id: 'mock',
  label: 'Test payment (no money is taken)',
  async createSession() {
    return { sessionId: `mock_${randomUUID()}`, action: { type: 'mock' } }
  },
  async parseWebhook(headers, rawBody) {
    const got = Buffer.from(headers.get(MOCK_SIGNATURE_HEADER) || '', 'hex')
    const expected = Buffer.from(signMockPayload(rawBody), 'hex')
    if (got.length !== expected.length || !timingSafeEqual(got, expected)) {
      throw new PaymentSignatureError('Bad signature')
    }
    const body = JSON.parse(rawBody) as PaymentEvent
    return { ...body, provider: 'mock' }
  },
}
