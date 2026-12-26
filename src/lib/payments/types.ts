// Payment gateway contract. The store is prepaid only and no gateway has been
// chosen yet: adding one means writing a single adapter that implements
// PaymentProvider and registering it in ./index.ts. Card/UPI details are
// collected by the gateway, never by this app.

export interface PaymentSessionInput {
  orderId: string
  /** Integer paise — never floats — so the amount can be compared exactly. */
  amountPaise: number
  currency: 'INR'
  customer: { name: string; email: string; phone: string }
}

export interface PaymentSession {
  /** The gateway's own reference for this payment attempt. */
  sessionId: string
  /** What the browser must do next. */
  action:
    | { type: 'redirect'; url: string }
    | { type: 'widget'; params: Record<string, string> }
    | { type: 'mock' }
}

/** A payment outcome whose authenticity the adapter has already verified. */
export interface PaymentEvent {
  provider: string
  orderId: string
  paymentId: string
  amountPaise: number
  /** ISO code as the gateway reports it; anything but INR is held for review. */
  currency: string
  outcome: 'paid' | 'failed'
}

export interface PaymentProvider {
  id: string
  /** Shown to customers, e.g. "UPI, cards and netbanking". */
  label: string
  createSession(input: PaymentSessionInput): Promise<PaymentSession>
  /**
   * Verify the signature of a webhook over the raw body and translate it.
   * Return null for authentic events that don't concern order payment; throw
   * PaymentSignatureError when the signature is missing or wrong.
   */
  parseWebhook(headers: Headers, rawBody: string): Promise<PaymentEvent | null>
}

export class PaymentSignatureError extends Error {}
