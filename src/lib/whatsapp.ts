// Centralized WhatsApp Business Configuration for Sri Fragrance.
// Primary and secondary numbers are order-receiving destinations.
// Switching the active destination only requires changing `activeDestination`.

export type WhatsAppDestinationKey = 'primary' | 'secondary'

export const whatsappConfig = {
  primary: '919080321831',
  secondary: '919751530987',
  activeDestination: 'primary' as WhatsAppDestinationKey,
} as const

export const GIFT_OCCASIONS = [
  'Birthday',
  'Anniversary',
  'Wedding',
  'Festival',
  'Other',
] as const

export type GiftOccasion = (typeof GIFT_OCCASIONS)[number]

export interface GiftHamperOrderPayload {
  recipientName: string
  senderName: string
  occasion: GiftOccasion
  personalMessage: string
  selectedProducts: string[]
  quantity: number
}

/**
 * Resolve and validate the active WhatsApp destination number.
 */
export function getActiveWhatsAppNumber(
  destination: WhatsAppDestinationKey = whatsappConfig.activeDestination,
): string {
  const candidate =
    destination === 'secondary' ? whatsappConfig.secondary : whatsappConfig.primary
  const digits = candidate.replace(/\D/g, '')
  if (!/^91[6-9]\d{9}$/.test(digits)) {
    throw new Error('Invalid WhatsApp business destination configuration.')
  }
  return digits
}

/**
 * Format an active WhatsApp number for human-readable display (+91 XXXXX XXXXX).
 */
export function formatWhatsAppDisplayNumber(digits: string): string {
  const clean = digits.replace(/\D/g, '')
  if (clean.length === 12 && clean.startsWith('91')) {
    return `+91 ${clean.slice(2, 7)} ${clean.slice(7)}`
  }
  return `+${clean}`
}

/**
 * Normalize and validate an Indian mobile number for WhatsApp opt-in.
 * Accepts 10 digits (6-9xxxxxxxxx), 91XXXXXXXXXX, or +91XXXXXXXXXX.
 */
export function normalizeIndianWhatsAppNumber(raw: string): {
  valid: boolean
  e164?: string
  error?: string
} {
  const digits = raw.replace(/\D/g, '')
  let tenDigit = ''
  if (digits.length === 10) {
    tenDigit = digits
  } else if (digits.length === 12 && digits.startsWith('91')) {
    tenDigit = digits.slice(2)
  } else if (digits.length === 11 && digits.startsWith('0')) {
    tenDigit = digits.slice(1)
  }

  if (!/^[6-9]\d{9}$/.test(tenDigit)) {
    return {
      valid: false,
      error: 'Please enter a valid 10-digit Indian mobile number.',
    }
  }

  return {
    valid: true,
    e164: `91${tenDigit}`,
  }
}

/**
 * Return the production website URL from environment configuration,
 * never falling back to localhost in outgoing greeting messages.
 */
export function getProductionSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim()
  if (configured && /^https?:\/\//i.test(configured) && !/localhost|127\.0\.0\.1/i.test(configured)) {
    return configured.replace(/\/+$/, '')
  }
  return 'https://shrifragrance.in'
}

/**
 * Build a properly encoded WhatsApp click-to-chat URL.
 */
export function buildWhatsAppClickToChatUrl(
  message: string,
  destination: WhatsAppDestinationKey = whatsappConfig.activeDestination,
): string {
  const phone = getActiveWhatsAppNumber(destination)
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
}

/**
 * Format the customized Gift Hamper order message for WhatsApp.
 */
export function buildGiftHamperWhatsAppMessage(payload: GiftHamperOrderPayload): string {
  const productsText = payload.selectedProducts.join(', ')
  const messageText = payload.personalMessage.trim() || 'None'
  return [
    'Hello Sri Fragrance!',
    '',
    'I would like to place a customized Gift Hamper order.',
    '',
    `Recipient Name: ${payload.recipientName.trim()}`,
    `Sender Name: ${payload.senderName.trim()}`,
    `Occasion: ${payload.occasion}`,
    `Personal Message: ${messageText}`,
    `Selected Products: ${productsText}`,
    `Quantity: ${payload.quantity}`,
    '',
    'Please contact me regarding order confirmation and payment.',
  ].join('\n')
}

export function buildGreetingCtaWhatsAppMessage(): string {
  return 'Hello Sri Fragrance! I received your greeting and would like to explore your products and place an order.'
}

export function buildVisitorGreetingText(siteUrl: string = getProductionSiteUrl()): string {
  return [
    'Hello!',
    '',
    'Welcome to Sri Fragrance!',
    '',
    'Thank you for exploring our fragrance collections.',
    '',
    'Discover our premium Agarbathis, Sambrani Cups, Combos, and personalized Gift Hampers.',
    '',
    'Visit our website:',
    siteUrl,
    '',
    'Looking for a special gift? Explore our customized Gift Hamper collection.',
    '',
    'We would love to help you find something special!',
    '',
    'Thank you,',
    'Sri Fragrance',
  ].join('\n')
}
