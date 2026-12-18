// Catalog types + seed data. Dependency-free on purpose so it can be imported
// from both client code and server route handlers without dragging browser
// APIs into the server bundle.

export const ADMIN_PRODUCTS_KEY = 'shri:admin:products'
export const CATALOG_VERSION_KEY = 'shri:admin:catalog_version'
export const CATALOG_VERSION = 'v8-gifts-whatsapp'

export const BRAND_LOGO_URL =
  '/assets/aistudio/WhatsApp_Image_2026-09-09_at_11.48.19_AM_02f77946.png'

export const MAIN_CATEGORIES = ['Agarbathis', 'Sambrani Cups', 'Combos', 'Others'] as const
export type MainCategory = (typeof MAIN_CATEGORIES)[number]

export interface SubcategoryDefinition {
  label: string
  children?: readonly string[]
}

export const AGARBATHIS_SUBCATEGORIES: readonly SubcategoryDefinition[] = [
  { label: 'Floral' },
  { label: 'Traditional', children: ['Sandal', 'Javathu', 'Sambrani'] },
  { label: 'Fancy' },
  { label: 'Jumbo' },
] as const

// Authoritative product image catalog. Each entry's label mirrors the product
// name printed on that image, so internal asset pickers stay aligned too.
export const EXISTING_PRODUCT_IMAGES = [
  { label: 'BLR COMBO', url: '/assets/aistudio/image_03d49030.png' },
  { label: 'குங்குலியம்', url: '/assets/aistudio/image_969cdce9.png' },
  { label: 'DIVINE GIFT HAMPER', url: '/assets/aistudio/image_236a1368.png' },
  { label: 'SHRI POOJA SUGANDHA', url: '/assets/aistudio/image_89db4973.png' },
  { label: 'Pooja Sugandham 4-in-1 Combo', url: '/assets/aistudio/image_7223406a.png' },
  { label: 'SHRI DIVINE INCENSE STICKS', url: '/assets/aistudio/image_b8350062.png' },
  { label: 'SMB COMBO', url: '/assets/aistudio/image_5195317e.png' },
  { label: 'SAMBARANI Divine Fragrance', url: '/images/drive/sambrani-2.png' },
  { label: 'Karthigai Deepam Wishes (image label unreadable)', url: '/images/drive/karthigai-deepam.png' },
  { label: 'CHAMPA Divine Fragrance', url: '/images/drive/champa.png' },
  { label: 'JASMINE Divine Fragrance', url: '/images/drive/jasmine.png' },
  { label: 'LAVENDER Divine Fragrance', url: '/images/drive/lavender.png' },
  { label: 'THALAMPOO Divine Fragrance', url: '/images/drive/thalampoo.png' },
] as const

export interface AdminProduct {
  id: number
  name: string
  category: string
  subcategory?: string
  price: string // "₹300"
  stock: number
  status: string
  sales: number
  rating: number
  image?: string
  images?: string[]
  description?: string
  benefits?: string[]
  fragranceNotes?: string
  burnTime?: string
  weight?: string
  numberOfSticks?: number
  keywords?: string[]
  // Storefront display controls managed from the existing Admin Dashboard.
  // Optional so legacy database records remain 100% compatible.
  visible?: boolean
  showOnHomepage?: boolean
  sortOrder?: number
  isBestSeller?: boolean
}

export const adminProductsSeed: AdminProduct[] = [
  {
    id: 1,
    name: 'BLR COMBO',
    category: 'Combos',
    subcategory: 'Festival Combos',
    price: '₹450',
    stock: 150,
    status: 'Active',
    sales: 264,
    rating: 4.9,
    image: '/assets/aistudio/image_03d49030.png',
    images: ['/assets/aistudio/image_03d49030.png'],
    description:
      'A curated 3-pack temple flower agarbathi combo crafted from sacred blossoms to fill your prayer space with calm, lasting devotion.',
    benefits: [
      'Hand-rolled from recycled temple flowers with zero charcoal',
      'Balanced floral and resinous aroma suited for daily pooja and festivals',
      'Value 3-pack curated for gifting and home sanctuaries',
    ],
    fragranceNotes: 'Temple Rose · Sacred Champa · Warm Sandal',
    burnTime: '45–50 mins per stick',
    weight: '3 Packs (270g total)',
    keywords: ['combo', 'blr', 'temple flowers', 'agarbathi', 'gift', 'pack'],
    visible: true,
    showOnHomepage: true,
    sortOrder: 1,
    isBestSeller: true,
  },
  {
    id: 2,
    name: 'Kumkumiyam — Thiruvasagam Divine Agarbathi',
    category: 'Agarbathis',
    subcategory: 'Sambrani',
    price: '₹50',
    stock: 300,
    status: 'Active',
    sales: 340,
    rating: 4.9,
    image: '/assets/aistudio/image_969cdce9.png',
    images: ['/assets/aistudio/image_969cdce9.png'],
    description:
      'Traditional South Indian Kunguliyam and Sambrani resin incense sticks inspired by temple sanctums for purifying morning and evening rituals.',
    benefits: [
      'Pure natural Kunguliyam resin for authentic temple sanctum fragrance',
      'Low-smoke, charcoal-free burn safe for daily indoor prayers',
      'Crafted using heritage South Indian formulations since 1948',
    ],
    fragranceNotes: 'Natural Kunguliyam · Sacred Sambrani · Warm Woods',
    burnTime: '40–45 mins per stick',
    weight: '90g Box & Packet',
    keywords: ['agarbathi', 'traditional', 'sambrani', 'kumkumiyam', 'kunguliyam', 'thiruvasagam', 'resin', 'pooja'],
    visible: true,
    showOnHomepage: true,
    sortOrder: 2,
    isBestSeller: true,
  },
  {
    id: 3,
    name: 'DIVINE GIFT HAMPER',
    category: 'Combos',
    subcategory: 'Gift Hampers',
    price: '₹699',
    stock: 80,
    status: 'Active',
    sales: 195,
    rating: 4.9,
    image: '/assets/aistudio/image_236a1368.png',
    images: ['/assets/aistudio/image_236a1368.png'],
    description:
      'An auspicious festive gift basket combining Shri Fragrance signature agarbathis and traditional pooja essentials in an heirloom presentation.',
    benefits: [
      'Ready-to-gift festive basket for weddings, housewarmings, and temple offerings',
      'Includes an assortment of floral, traditional, and resinous blends',
      'Crafted in small batches for rich, enduring fragrance',
    ],
    fragranceNotes: 'Mysore Sandal · Madurai Jasmine · Sacred Sambrani',
    burnTime: '45–55 mins per stick',
    weight: 'Festive Assortment Hamper',
    keywords: ['hamper', 'gift', 'festive', 'combo', 'pooja', 'basket'],
    visible: false,
    showOnHomepage: false,
    sortOrder: 3,
    isBestSeller: false,
  },
  {
    id: 4,
    name: 'SHRI POOJA SUGANDHA',
    category: 'Combos',
    subcategory: 'Customizable Combos',
    price: '₹300',
    stock: 180,
    status: 'Active',
    sales: 285,
    rating: 4.8,
    image: '/assets/aistudio/image_89db4973.png',
    images: ['/assets/aistudio/image_89db4973.png'],
    description:
      'Dual-fragrance pooja pack pairing uplifting morning floral notes with calming evening temple blends for complete daily worship.',
    benefits: [
      'Two complementary sacred fragrances in one convenient combo',
      'Handcrafted with essential oils and botanical resins',
      'Ideal for daily home altar rituals and meditation',
    ],
    fragranceNotes: 'Sacred Jasmine · Warm Sandalwood',
    burnTime: '45 mins per stick',
    weight: '2-in-1 Value Pack',
    keywords: ['combo', 'sugandha', 'pooja', '2-in-1', 'sandal', 'jasmine'],
    visible: true,
    showOnHomepage: true,
    sortOrder: 4,
    isBestSeller: true,
  },
  {
    id: 5,
    // Bottle label reads "Pooja Sugandham" with a "4 in 1 Combo" callout.
    name: 'Pooja Sugandham 4-in-1 Combo',
    category: 'Combos',
    subcategory: 'Customizable Combos',
    price: '₹300',
    stock: 160,
    status: 'Active',
    sales: 210,
    rating: 4.8,
    image: '/assets/aistudio/image_7223406a.png',
    images: ['/assets/aistudio/image_7223406a.png'],
    description:
      'Four distinct temple fragrances brought together in one value pack so every day of prayer carries a fresh, serene aroma.',
    benefits: [
      'Four assorted traditional and floral incense packs',
      'Charcoal-free slow burn for gentle, non-overpowering fragrance',
      'Great everyday family value pack',
    ],
    fragranceNotes: 'Sandal · Jasmine · Champa · Rose',
    burnTime: '45 mins per stick',
    weight: '4-in-1 Value Pack',
    keywords: ['combo', 'sugandham', '4-in-1', 'sandal', 'floral', 'pooja'],
    visible: true,
    showOnHomepage: true,
    sortOrder: 5,
    isBestSeller: false,
  },
  {
    id: 6,
    name: 'SHRI DIVINE INCENSE STICKS',
    category: 'Agarbathis',
    subcategory: 'Jumbo',
    price: '₹349',
    stock: 220,
    status: 'Active',
    sales: 312,
    rating: 4.9,
    image: '/assets/aistudio/image_b8350062.png',
    images: ['/assets/aistudio/image_b8350062.png'],
    description:
      'Jumbo 6-in-1 Agarbathi collection featuring six classic temple and floral fragrances rolled in long-lasting sticks.',
    benefits: [
      'Jumbo multi-pack with 6 distinct sacred aromas',
      'Extended burn time for long pooja ceremonies and meditation',
      '100% charcoal-free natural botanical base',
    ],
    fragranceNotes: 'Sandal · Javathu · Jasmine · Champa · Lavender · Sambrani',
    burnTime: '50–60 mins per stick',
    weight: '6-in-1 Jumbo Pack',
    keywords: ['agarbathi', 'jumbo', '6-in-1', 'incense', 'sandal', 'javathu', 'floral'],
    visible: true,
    showOnHomepage: true,
    sortOrder: 6,
    isBestSeller: true,
  },
  {
    id: 7,
    name: 'SMB COMBO',
    category: 'Combos',
    subcategory: 'Temple Flower Combos',
    price: '₹399',
    stock: 140,
    status: 'Active',
    sales: 248,
    rating: 4.9,
    image: '/assets/aistudio/image_5195317e.png',
    images: ['/assets/aistudio/image_5195317e.png'],
    description:
      'Our iconic SMB trio — Mukthi, Bhakthi, and Sakthi — crafted from sacred temple flowers to bring clarity, devotion, and positive energy.',
    benefits: [
      'Signature trio loved across South Indian households',
      'Made from upcycled temple blossoms and pure natural resins',
      'Balanced, long-lasting aroma for home and temple use',
    ],
    fragranceNotes: 'Temple Blossoms · Traditional Sandal · Sacred Herbs',
    burnTime: '45–50 mins per stick',
    weight: '3 Signature Packs',
    keywords: ['combo', 'smb', 'mukthi', 'bhakthi', 'sakthi', 'temple'],
    visible: true,
    showOnHomepage: true,
    sortOrder: 7,
    isBestSeller: true,
  },
  {
    id: 8,
    name: 'Shri Sambrani Divine Agarbathi',
    category: 'Agarbathis',
    subcategory: 'Sambrani',
    price: '₹180',
    stock: 175,
    status: 'Active',
    sales: 230,
    rating: 4.9,
    image: '/images/drive/sambrani-2.png',
    images: ['/images/drive/sambrani-2.png'],
    description:
      'Pure South Indian Sambrani Cups filled with natural benzoin resin and temple botanicals to purify the atmosphere with sacred warmth.',
    benefits: [
      'Ready-to-light natural Sambrani cups with rich benzoin resin',
      'Purifies air and creates an authentic temple ambiance at home',
      'Charcoal-free formulation with clean ash retention',
    ],
    fragranceNotes: 'Pure Benzoin Sambrani · Frankincense · Warm Woods',
    burnTime: '20–25 mins per cup',
    weight: '12 Sambrani Cups + Burner Plate',
    keywords: [
      'sambrani',
      'sambarani',
      'சாம்பிராணி',
      'cups',
      'sambrani cups',
      'kabsa',
      'resin',
      'dhoop',
      'incense sticks',
    ],
    visible: true,
    showOnHomepage: false,
    sortOrder: 8,
    isBestSeller: true,
  },
  {
    id: 9,
    // MANUAL VERIFICATION: this is a Karthigai Deepam greeting poster. The
    // product box on the tray is too small/blurred to read, so its name is
    // intentionally left unchanged rather than guessed.
    name: 'Karthigai Deepam Pooja Sambrani Pack',
    category: 'Sambrani Cups',
    subcategory: 'Deepam & Pooja',
    price: '₹249',
    stock: 110,
    status: 'Active',
    sales: 142,
    rating: 4.8,
    image: '/images/drive/karthigai-deepam.png',
    images: ['/images/drive/karthigai-deepam.png'],
    description:
      'Special festival Sambrani Cups pack inspired by Karthigai Deepam celebrations, blending natural loban, camphor hints, and sacred herbs.',
    benefits: [
      'Festive Sambrani Cups crafted for Deepam, Navaratri, and Friday poojas',
      'Easy ignition with steady, fragrant smoke',
      'Includes protective ceramic/metal dhoop holder',
    ],
    fragranceNotes: 'Pure Sambrani · Sacred Camphor · Herbal Resin',
    burnTime: '25 mins per cup',
    weight: '16 Sambrani Cups Pack',
    keywords: ['sambrani', 'cups', 'sambrani cups', 'karthigai', 'deepam', 'pooja'],
    visible: true,
    showOnHomepage: false,
    sortOrder: 9,
    isBestSeller: false,
  },
  {
    id: 10,
    name: 'Shri Champa Divine Agarbathi',
    category: 'Agarbathis',
    subcategory: 'Floral',
    price: '₹120',
    stock: 210,
    status: 'Active',
    sales: 198,
    rating: 4.7,
    image: '/images/drive/champa.png',
    images: ['/images/drive/champa.png'],
    description:
      'Classic golden Champa agarbathis made with Nag Champa blossoms, natural halmaddi resin, and warm sandalwood.',
    benefits: [
      'Beloved sweet-earthy Champa aroma for meditation and evening aarti',
      'Hand-rolled masala agarbathi sticks with slow, even burn',
      'Zero synthetic accelerants or harsh charcoal smoke',
    ],
    fragranceNotes: 'Golden Champa Blossom · Halmaddi · Mysore Sandal',
    burnTime: '45 mins per stick',
    weight: '100g Box',
    keywords: ['agarbathi', 'floral', 'champa', 'nag champa', 'சம்பா', 'divine fragrance', 'temple', 'meditation'],
    visible: true,
    showOnHomepage: false,
    sortOrder: 10,
    isBestSeller: false,
  },
  {
    id: 11,
    name: 'Shri Jasmine (Malligai) Divine Agarbathi',
    category: 'Agarbathis',
    subcategory: 'Floral',
    price: '₹110',
    stock: 260,
    status: 'Active',
    sales: 276,
    rating: 4.9,
    image: '/images/drive/jasmine.png',
    images: ['/images/drive/jasmine.png'],
    description:
      'Freshly plucked Madurai Malligai (Jasmine) essence captured in delicate, hand-rolled agarbathis for serene morning prayers.',
    benefits: [
      'Authentic Madurai Malligai floral sweetness',
      'Lifts mood and refreshes indoor living and prayer rooms',
      'Crafted from natural flower extracts without charcoal',
    ],
    fragranceNotes: 'Madurai Jasmine (Malligai) · Soft White Florals',
    burnTime: '45 mins per stick',
    weight: '100g Box',
    keywords: ['agarbathi', 'floral', 'jasmine', 'malligai', 'மல்லிகை', 'divine fragrance', 'flower'],
    visible: true,
    showOnHomepage: false,
    sortOrder: 11,
    isBestSeller: true,
  },
  {
    id: 12,
    name: 'Shri Lavender Divine Agarbathi',
    category: 'Agarbathis',
    subcategory: 'Floral',
    price: '₹130',
    stock: 165,
    status: 'Active',
    sales: 154,
    rating: 4.7,
    image: '/images/drive/lavender.png',
    images: ['/images/drive/lavender.png'],
    description:
      'Soothing floral lavender agarbathis blended with gentle herbal notes for yoga, meditation, and peaceful evening unwinding.',
    benefits: [
      'Calming lavender oil infusion promotes relaxation and focus',
      'Clean, gentle aroma suitable for bedrooms, studios, and pooja rooms',
      'Charcoal-free natural bamboo core',
    ],
    fragranceNotes: 'Fresh Lavender · Calm Herbal Undertones',
    burnTime: '45 mins per stick',
    weight: '100g Box',
    keywords: ['agarbathi', 'floral', 'lavender', 'லாவெண்டர்', 'divine fragrance', 'calm', 'meditation'],
    visible: true,
    showOnHomepage: false,
    sortOrder: 12,
    isBestSeller: false,
  },
  {
    id: 13,
    name: 'Shri Thalampoo Divine Agarbathi',
    category: 'Agarbathis',
    subcategory: 'Fancy',
    price: '₹140',
    stock: 145,
    status: 'Active',
    sales: 168,
    rating: 4.8,
    image: '/images/drive/thalampoo.png',
    images: ['/images/drive/thalampoo.png'],
    description:
      'Exotic Thalampoo (Kewda) fancy agarbathis prized in South Indian festivals for their distinctive, lingering sacred floral bouquet.',
    benefits: [
      'Rich, celebratory Thalampoo fragrance ideal for special occasions',
      'Long-lasting scent trail that lingers hours after burning',
      'Small-batch South Indian artisanal blend',
    ],
    fragranceNotes: 'Sacred Thalampoo (Kewda) · Warm Floral Musk',
    burnTime: '50 mins per stick',
    weight: '100g Box',
    keywords: ['agarbathi', 'fancy', 'thalampoo', 'தாழம்பூ', 'kewda', 'divine fragrance', 'festive'],
    visible: true,
    showOnHomepage: false,
    sortOrder: 13,
    isBestSeller: false,
  },
]

const SEED_BY_ID = new Map<number, AdminProduct>(
  adminProductsSeed.map((p) => [p.id, p]),
)

export function resolveProductImage(p: Partial<AdminProduct>, _index = 0): string {
  if (p.image && p.image.trim().length > 0 && !/^\/images\/product\d+\.png$/i.test(p.image.trim())) {
    return p.image
  }
  if (typeof p.id === 'number' && SEED_BY_ID.has(p.id)) {
    return SEED_BY_ID.get(p.id)!.image || BRAND_LOGO_URL
  }
  // Never borrow another product's photo just because this record has no image.
  // A neutral brand placeholder keeps the image/name pairing truthful until the
  // admin uploads the correct product photo.
  return BRAND_LOGO_URL
}

export function resolveProductImages(p: Partial<AdminProduct>, index = 0): string[] {
  const primary = resolveProductImage(p, index)
  const seedImages = typeof p.id === 'number' ? SEED_BY_ID.get(p.id)?.images : undefined
  const rawList = Array.isArray(p.images) && p.images.length > 0 ? p.images : seedImages ?? []
  const unique = new Set<string>([primary])
  for (const url of rawList) {
    if (typeof url === 'string' && url.trim() && !/^\/images\/product\d+\.png$/i.test(url.trim())) {
      unique.add(url.trim())
    }
  }
  return Array.from(unique)
}

export interface ProductDetailsView {
  id: number
  name: string
  parentCategory: MainCategory
  subcategory: string
  price: number
  originalPrice: number
  stock: number
  inStock: boolean
  status: string
  rating: number
  reviews: number
  image: string
  images: string[]
  description: string
  benefits: string[]
  fragranceNotes: string
  burnTime: string
  weight: string
  numberOfSticks?: number
  offers: string[]
}

export function resolveProductDetails(p: AdminProduct, index = 0): ProductDetailsView {
  const seed = SEED_BY_ID.get(p.id)
  const parentCategory = resolveParentCategory(p)
  const subcategory = resolveSubcategory(p)
  const price = parseProductPrice(p.price)
  const stock = Number.isFinite(Number(p.stock)) ? Math.max(0, Number(p.stock)) : 0
  const status = p.status || (stock > 0 ? 'Active' : 'Out of Stock')
  const inStock = status !== 'Out of Stock' && stock > 0
  const images = resolveProductImages(p, index)

  const defaultDesc =
    parentCategory === 'Sambrani Cups'
      ? `${p.name} is handcrafted with pure natural resins and traditional South Indian botanicals to bring an authentic temple aroma into your home.`
      : parentCategory === 'Combos'
        ? `${p.name} brings together thoughtfully paired Shri Fragrance blends crafted in small batches from sacred temple traditions.`
        : `${p.name} is hand-rolled with natural botanicals and sacred temple fragrance oils for a clean, calming daily prayer experience.`

  const defaultBenefits = [
    'Crafted using heritage South Indian temple fragrance traditions since 1948',
    'Charcoal-free, low-smoke formulation for comfortable indoor rituals',
    'Small-batch quality packed to preserve freshness and natural aroma',
  ]

  return {
    id: p.id,
    name: p.name,
    parentCategory,
    subcategory,
    price,
    originalPrice: price,
    stock,
    inStock,
    status,
    rating: p.rating ?? seed?.rating ?? 4.8,
    reviews: p.sales ?? seed?.sales ?? 0,
    image: images[0],
    images,
    description: p.description || seed?.description || defaultDesc,
    benefits: (p.benefits && p.benefits.length > 0 ? p.benefits : seed?.benefits) ?? defaultBenefits,
    fragranceNotes: p.fragranceNotes || seed?.fragranceNotes || `${subcategory} · Sacred Temple Blend`,
    burnTime: p.burnTime || seed?.burnTime || (parentCategory === 'Sambrani Cups' ? '20–25 mins per cup' : '45 mins per stick'),
    weight: p.weight || seed?.weight || 'Standard Pack',
    numberOfSticks:
      typeof p.numberOfSticks === 'number' && p.numberOfSticks > 0
        ? p.numberOfSticks
        : seed?.numberOfSticks,
    offers: [
      'Minimum order value ₹500 across the store',
      'Orders ship within 24–48 business hours with tracking',
      '100% authentic South Indian craftsmanship since 1948',
    ],
  }
}

export function parseProductPrice(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  if (typeof value !== 'string') return 0
  const n = parseInt(value.replace(/[^\d]/g, ''), 10)
  return Number.isFinite(n) ? n : 0
}

export function isProductVisible(p: AdminProduct): boolean {
  if (p.id === 3) return false
  if (/divine\s*gift\s*(hamper|empire)/i.test(p.name || '')) return false
  return p.visible !== false
}

export function isProductOnHomepage(p: AdminProduct, index: number): boolean {
  if (!isProductVisible(p)) return false
  if (typeof p.showOnHomepage === 'boolean') return p.showOnHomepage
  return index < 7
}

export function isProductBestSeller(p: AdminProduct): boolean {
  if (typeof p.isBestSeller === 'boolean') return p.isBestSeller
  return (p.sales ?? 0) >= 200
}

export function normalizeCategoryParam(value: string): string {
  const trimmed = value.trim()
  const lower = trimmed.toLowerCase()
  if (!lower || lower === 'all') return 'All'
  if (lower === 'best sellers' || lower === 'bestsellers') return 'Best Sellers'
  if (lower === 'combos' || lower === 'combo') return 'Combos'
  if (
    lower === 'bathis' ||
    lower === 'baththis' ||
    lower === 'agarbathi' ||
    lower === 'agarbathis' ||
    lower === 'agarbatti' ||
    lower === 'agarbattis' ||
    lower === 'agarbathies'
  ) {
    return 'Agarbathis'
  }
  if (lower === 'others' || lower === 'other') {
    return 'Others'
  }
  if (
    lower === 'cups' ||
    lower === 'cup' ||
    lower === 'kabsa' ||
    lower === 'sambrani cups'
  ) {
    return 'Sambrani Cups'
  }
  return trimmed
}

export function resolveParentCategory(p: AdminProduct): MainCategory {
  const cat = (p.category || '').trim().toLowerCase()
  const name = (p.name || '').trim().toLowerCase()
  const sub = (p.subcategory || '').trim().toLowerCase()

  if (
    cat === 'combos' ||
    cat.includes('combo') ||
    cat.includes('kit') ||
    cat.includes('bundle') ||
    cat.includes('hamper') ||
    name.includes('combo') ||
    name.includes('hamper') ||
    sub.includes('combo') ||
    sub.includes('hamper')
  ) {
    return 'Combos'
  }
  if (
    cat === 'sambrani cups' ||
    cat === 'cups' ||
    cat === 'kabsa' ||
    cat.includes('cup') ||
    cat.includes('kabsa') ||
    cat.includes('resin') ||
    cat.includes('dhoop') ||
    (name.includes('sambrani') && !name.includes('agarbathi')) ||
    name.includes('deepam') ||
    name.includes('cup') ||
    name.includes('kabsa')
  ) {
    return 'Sambrani Cups'
  }
  if (cat === 'others' || cat === 'other') {
    return 'Others'
  }
  return 'Agarbathis'
}

const LEGACY_SUBCATEGORY_MAP: Record<string, string> = {
  'box & packet': 'Sambrani',
  'multi-fragrance packs': 'Jumbo',
  'herbal & calm': 'Floral',
  'temple blends': 'Fancy',
}

export function resolveSubcategory(p: AdminProduct): string {
  const rawSub = (p.subcategory || '').trim()
  if (rawSub) {
    return LEGACY_SUBCATEGORY_MAP[rawSub.toLowerCase()] ?? rawSub
  }
  const cat = (p.category || '').trim()
  const ignored = new Set([
    'Agarbathis',
    'Sambrani Cups',
    'Combos',
    'Others',
    'Bathis',
    'Baththis',
    'Cups',
    'Kabsa',
  ])
  if (cat && !ignored.has(cat)) {
    return cat
  }
  const seedMatch = adminProductsSeed.find((s) => s.id === p.id)
  if (seedMatch?.subcategory) return seedMatch.subcategory
  const parent = resolveParentCategory(p)
  if (parent === 'Combos') return 'Festival Combos'
  if (parent === 'Sambrani Cups') return 'Sambrani & Resin'
  return 'Floral'
}

export function matchesAgarbathisSubcategory(
  p: { name: string; subcategory: string; category: string },
  selectedSub: string,
): boolean {
  const target = selectedSub.trim().toLowerCase()
  if (!target) return true
  const sub = p.subcategory.trim().toLowerCase()
  const name = p.name.trim().toLowerCase()
  const cat = p.category.trim().toLowerCase()

  if (target === 'traditional') {
    return (
      sub === 'traditional' ||
      sub === 'sandal' ||
      sub === 'javathu' ||
      sub === 'sambrani' ||
      name.includes('sandal') ||
      name.includes('chandan') ||
      name.includes('javathu') ||
      name.includes('sambrani') ||
      name.includes('kunguliyam')
    )
  }
  if (target === 'sandal') {
    return sub === 'sandal' || name.includes('sandal') || name.includes('chandan')
  }
  if (target === 'javathu') {
    return sub === 'javathu' || name.includes('javathu')
  }
  if (target === 'sambrani') {
    return sub === 'sambrani' || name.includes('sambrani') || name.includes('kunguliyam')
  }
  if (target === 'floral') {
    return (
      sub === 'floral' ||
      name.includes('champa') ||
      name.includes('jasmine') ||
      name.includes('malligai') ||
      name.includes('lavender') ||
      name.includes('rose')
    )
  }
  if (target === 'fancy') {
    return sub === 'fancy' || name.includes('thalampoo')
  }
  if (target === 'jumbo') {
    return sub === 'jumbo' || name.includes('6-in-1') || name.includes('jumbo')
  }
  return sub === target || cat === target
}

function editDistanceAtMostOne(a: string, b: string): boolean {
  if (a === b) return true
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  let j = 0
  let edits = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++
      j++
    } else {
      edits++
      if (edits > 1) return false
      if (a.length > b.length) i++
      else if (b.length > a.length) j++
      else {
        i++
        j++
      }
    }
  }
  if (i < a.length || j < b.length) edits++
  return edits <= 1
}

export interface SearchResultItem {
  id: number
  name: string
  category: MainCategory
  subcategory: string
  price: number
  image: string
  inStock: boolean
  description: string
  score: number
}

export function searchCatalogProducts(
  rawProducts: AdminProduct[],
  rawQuery: string,
  limit = 10,
): SearchResultItem[] {
  const q = rawQuery.trim().toLowerCase()
  if (!q) return []

  const tokens = q.split(/\s+/).filter(Boolean)
  const visible = sortCatalogProducts(rawProducts).filter(isProductVisible)
  const results: SearchResultItem[] = []

  for (let idx = 0; idx < visible.length; idx++) {
    const p = visible[idx]
    const details = resolveProductDetails(p, idx)
    const seed = SEED_BY_ID.get(p.id)
    const keywords = [...(p.keywords ?? []), ...(seed?.keywords ?? [])]
    const haystack = [
      p.name,
      p.category,
      details.parentCategory,
      details.subcategory,
      details.fragranceNotes,
      details.description,
      ...keywords,
    ]
      .join(' ')
      .toLowerCase()
    const words = haystack.split(/[^a-z0-9]+/).filter(Boolean)

    let score = 0
    let allTokensMatch = true

    for (const token of tokens) {
      const nameLower = p.name.toLowerCase()
      const catLower = `${details.parentCategory} ${details.subcategory}`.toLowerCase()

      if (nameLower.startsWith(token) || nameLower.split(/\s+/).some((w) => w.startsWith(token))) {
        score += 40
      } else if (nameLower.includes(token)) {
        score += 30
      } else if (catLower.includes(token)) {
        score += 24
      } else if (haystack.includes(token)) {
        score += 14
      } else if (
        token.length >= 4 &&
        words.some((w) => w.length >= 4 && (w.startsWith(token.slice(0, 3)) && editDistanceAtMostOne(w, token)))
      ) {
        score += 8
      } else {
        allTokensMatch = false
        break
      }
    }

    if (allTokensMatch && score > 0) {
      if (p.name.toLowerCase().includes(q)) score += 25
      results.push({
        id: details.id,
        name: details.name,
        category: details.parentCategory,
        subcategory: details.subcategory,
        price: details.price,
        image: details.image,
        inStock: details.inStock,
        description: details.description,
        score,
      })
    }
  }

  return results
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
}

export function sortCatalogProducts(list: AdminProduct[]): AdminProduct[] {
  return [...list]
    .map((item, idx) => ({ item, idx }))
    .sort((a, b) => {
      const orderA = typeof a.item.sortOrder === 'number' ? a.item.sortOrder : a.idx + 1
      const orderB = typeof b.item.sortOrder === 'number' ? b.item.sortOrder : b.idx + 1
      if (orderA !== orderB) return orderA - orderB
      return a.idx - b.idx
    })
    .map((entry) => entry.item)
}

export interface CategoryTreeChild {
  label: string
  href: string
  image: string
  count: number
  children?: CategoryTreeChild[]
}

export interface CategoryTreeNode {
  key: 'Best Sellers' | 'Combos' | 'Agarbathis' | 'Sambrani Cups' | 'Others' | 'View All Products'
  label: string
  href: string
  image: string
  count: number
  children: CategoryTreeChild[]
}

export function buildCategoryTree(rawProducts: AdminProduct[]): CategoryTreeNode[] {
  const visible = sortCatalogProducts(rawProducts).filter(isProductVisible)

  const bestSellers = visible.filter(isProductBestSeller)
  const combos = visible.filter((p) => resolveParentCategory(p) === 'Combos')
  const agarbathis = visible.filter((p) => resolveParentCategory(p) === 'Agarbathis')
  const sambraniCups = visible.filter((p) => resolveParentCategory(p) === 'Sambrani Cups')
  const others = visible.filter((p) => resolveParentCategory(p) === 'Others')

  const groupSubcategories = (
    items: AdminProduct[],
    parentKey: string,
  ): CategoryTreeChild[] => {
    const map = new Map<string, { count: number; image: string }>()
    items.forEach((item, idx) => {
      const sub = resolveSubcategory(item)
      const existing = map.get(sub)
      const img = resolveProductImage(item, idx)
      if (!existing) {
        map.set(sub, { count: 1, image: img })
      } else {
        existing.count += 1
      }
    })
    return Array.from(map.entries()).map(([sub, info]) => ({
      label: sub,
      href: `/collection?category=${encodeURIComponent(parentKey)}&sub=${encodeURIComponent(sub)}`,
      image: info.image,
      count: info.count,
    }))
  }

  const agarbathiChildren: CategoryTreeChild[] = AGARBATHIS_SUBCATEGORIES.map((def) => {
    const matching = agarbathis.filter((p) =>
      matchesAgarbathisSubcategory(
        { name: p.name, subcategory: resolveSubcategory(p), category: p.category },
        def.label,
      ),
    )
    const fallbackImg = agarbathis[0]
      ? resolveProductImage(agarbathis[0], 1)
      : '/assets/aistudio/image_969cdce9.png'
    return {
      label: def.label,
      href: `/collection?category=${encodeURIComponent('Agarbathis')}&sub=${encodeURIComponent(def.label)}`,
      image: matching[0] ? resolveProductImage(matching[0], 0) : fallbackImg,
      count: matching.length,
      children: def.children?.map((nested) => {
        const nestedMatches = agarbathis.filter((p) =>
          matchesAgarbathisSubcategory(
            { name: p.name, subcategory: resolveSubcategory(p), category: p.category },
            nested,
          ),
        )
        return {
          label: nested,
          href: `/collection?category=${encodeURIComponent('Agarbathis')}&sub=${encodeURIComponent(nested)}`,
          image: nestedMatches[0] ? resolveProductImage(nestedMatches[0], 0) : fallbackImg,
          count: nestedMatches.length,
        }
      }),
    }
  })

  const bestSellerChildren: CategoryTreeChild[] = bestSellers.map((item, idx) => ({
    label: item.name,
    href: `/products/${item.id}`,
    image: resolveProductImage(item, idx),
    count: 1,
  }))

  return [
    {
      key: 'Best Sellers',
      label: 'Best Sellers',
      href: '/collection?category=Best+Sellers',
      image: bestSellers[0] ? resolveProductImage(bestSellers[0], 0) : '/assets/aistudio/image_03d49030.png',
      count: bestSellers.length,
      children: bestSellerChildren,
    },
    {
      key: 'Combos',
      label: 'Combos',
      href: '/collection?category=Combos',
      image: combos[0] ? resolveProductImage(combos[0], 0) : '/assets/aistudio/image_89db4973.png',
      count: combos.length,
      children: combos.length > 0 ? groupSubcategories(combos, 'Combos') : [],
    },
    {
      key: 'Agarbathis',
      label: 'Agarbathis',
      href: '/collection?category=Agarbathis',
      image: agarbathis[0] ? resolveProductImage(agarbathis[0], 1) : '/assets/aistudio/image_969cdce9.png',
      count: agarbathis.length,
      children: agarbathiChildren,
    },
    {
      key: 'Sambrani Cups',
      label: 'Sambrani Cups',
      href: '/collection?category=Sambrani+Cups',
      image: sambraniCups[0] ? resolveProductImage(sambraniCups[0], 7) : '/images/drive/sambrani-2.png',
      count: sambraniCups.length,
      children: groupSubcategories(sambraniCups, 'Sambrani Cups'),
    },
    ...(others.length > 0
      ? [
          {
            key: 'Others' as const,
            label: 'Others',
            href: '/collection?category=Others',
            image: resolveProductImage(others[0], 0),
            count: others.length,
            children: groupSubcategories(others, 'Others'),
          },
        ]
      : []),
    {
      key: 'View All Products',
      label: 'View All Products',
      href: '/collection',
      image: visible[0] ? resolveProductImage(visible[0], 0) : '/assets/aistudio/image_03d49030.png',
      count: visible.length,
      children: [],
    },
  ]
}
