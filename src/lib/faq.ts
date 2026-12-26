// Questions shown on /faq and repeated there as structured data.
// Answers state only what the store itself does or shows. Delivery times and a
// returns policy are left out until the owner confirms them.

import { SHIPPING_EXPRESS, SHIPPING_STANDARD } from './constants'

export interface FaqItem {
  id: string
  question: string
  answer: string
  link?: { href: string; label: string }
}
export interface FaqGroup {
  title: string
  items: FaqItem[]
}

export interface StoreTerms {
  minOrder: number
  /** False while no payment gateway is connected. */
  ordersOpen: boolean
}

const CONTACT = 'WhatsApp or call +91 90803 21831, or write to info@shrifragrance.com'

export function buildFaq({ minOrder, ordersOpen }: StoreTerms): FaqGroup[] {
  return [
    {
      title: 'Ordering and payment',
      items: [
        {
          id: 'minimum-order',
          question: 'Is there a minimum order?',
          answer: `Yes. The products in your bag must add up to at least ₹${minOrder}, before delivery. You can mix any products to reach it.`,
          link: { href: '/collection', label: 'See all products and prices' },
        },
        {
          id: 'payment',
          question: 'How can I pay? Do you offer cash on delivery?',
          answer: ordersOpen
            ? 'Orders are prepaid online at checkout. We do not offer cash on delivery. Your order is confirmed once the payment has succeeded.'
            : `Orders are prepaid only; we do not offer cash on delivery. Online payment is not available on this website yet, so checkout cannot take an order. ${CONTACT} if you would like to buy now.`,
        },
        {
          id: 'account',
          question: 'Do I need an account to order?',
          answer:
            'You can browse and fill your bag without one. You sign in or create an account at checkout, so that you can follow the order and find it again later.',
        },
        {
          id: 'cancel',
          question: 'Can I cancel an order?',
          answer: 'Yes, from My Account, until we have confirmed it for dispatch. After that, please contact us.',
          link: { href: '/dashboard', label: 'Open My Account' },
        },
      ],
    },
    {
      title: 'Delivery and help',
      items: [
        {
          id: 'delivery-cost',
          question: 'How much does delivery cost?',
          answer: `Standard delivery is ₹${SHIPPING_STANDARD} per order and express delivery is ₹${SHIPPING_EXPRESS} per order, whatever the size of the order. You choose one at checkout and see the full total before paying.`,
        },
        {
          id: 'track',
          question: 'How do I follow my order?',
          answer:
            'Sign in and open My Account. Each order shows its current status and, once it has been shipped, the courier and tracking number.',
          link: { href: '/dashboard', label: 'Open My Account' },
        },
        {
          id: 'problem',
          question: 'What if something arrives damaged or I want to return it?',
          answer: `Please contact us with your order number before sending anything back. ${CONTACT}.`,
        },
      ],
    },
    {
      title: 'Agarbathi and sambrani',
      items: [
        {
          id: 'difference',
          question: 'What is the difference between agarbathi, sambrani, loban and dhoop?',
          answer:
            'Agarbathi is a thin incense stick that you light at the tip. Sambrani is an aromatic tree resin, usually benzoin; a sambrani cup presses it into a small cup that you light at the rim. Loban is another Indian name for resin incense. Dhoop, including tikki, is incense pressed into a solid shape without a bamboo stick.',
          link: { href: '/blog/sambrani-the-fragrance-of-tradition', label: 'Read more about sambrani' },
        },
        {
          id: 'choose',
          question: 'Which fragrance should I choose for daily pooja?',
          answer:
            'It is a matter of taste and family custom. Jasmine, rose and champa are floral. Sandal and javathu are warm and traditional. Sambrani is resinous and stronger in the room. If you are not sure, a combo pack lets you try several.',
          link: { href: '/collection?category=Combos', label: 'See combo packs' },
        },
        {
          id: 'light',
          question: 'How do I light an agarbathi or sambrani cup safely?',
          answer:
            'Light the tip of the stick or the rim of the cup, let it catch for a few seconds, then blow out the flame so that it glows and smokes. Stand it in a heat-safe holder, away from curtains, paper, children and pets. Keep the room aired and never leave it burning unattended.',
        },
        {
          id: 'charcoal',
          question: 'What does charcoal-free mean?',
          answer:
            'Many incense sticks use charcoal powder to keep them burning. Where one of our products says charcoal-free, it is made without added charcoal. It still burns and makes smoke, so keep the room aired.',
          link: { href: '/carbon-free', label: 'What charcoal-free means' },
        },
      ],
    },
    {
      title: 'About Shri Fragrance',
      items: [
        {
          id: 'who',
          question: 'Who makes Shri Fragrance?',
          answer:
            'SHRI is the consumer brand of Arudhra Creations Private Limited, started in 2025 by G. C. Saranya. The office is at the Sona Incubation Foundation in Salem, Tamil Nadu.',
          link: { href: '/our-story', label: 'Read our story' },
        },
      ],
    },
  ]
}
