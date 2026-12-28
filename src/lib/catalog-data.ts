// Catalog types + seed data. Dependency-free on purpose so it can be imported
// from both client code and server route handlers without dragging browser
// APIs into the server bundle.

export const ADMIN_PRODUCTS_KEY = 'shri:admin:products'
export const CATALOG_VERSION_KEY = 'shri:admin:catalog_version'
export const CATALOG_VERSION = 'v12-no-placeholder-figures'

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
  { label: 'SMB COMBO', url: '/assets/aistudio/image_5195317e.png' },
  { label: 'SHRI POOJA SUGANDHA', url: '/assets/aistudio/image_89db4973.png' },
  { label: 'Pooja Sugandham 4-in-1 Combo', url: '/assets/aistudio/image_7223406a.png' },
  { label: 'SHRI DIVINE INCENSE STICKS', url: '/assets/aistudio/image_b8350062.png' },
  { label: 'CHAMPA Divine Fragrance', url: '/images/products/champa-02-photoshoot.jpg' },
  { label: 'JASMINE Divine Fragrance', url: '/images/products/jasmine-02-photoshoot.jpg' },
  { label: 'LAVENDER Divine Fragrance', url: '/images/products/lavender-02-photoshoot.jpg' },
  { label: 'ROSE Divine Fragrance', url: '/images/products/rose-02-photoshoot.jpg' },
  { label: 'THALAMPOO Divine Fragrance', url: '/images/products/thalampoo-02-photoshoot.jpg' },
  { label: 'SAMBARANI Divine Fragrance', url: '/images/products/sambarani-02-photoshoot.jpg' },
  { label: 'SANDAL Divine Fragrance', url: '/images/products/sandal-02-photoshoot.jpg' },
  { label: 'JAVATHU Divine Fragrance', url: '/images/products/javathu-02-photoshoot.jpg' },
  { label: 'CHADHANA RAAJAA Agarbathi', url: '/images/products/chandana-raaja-02-photoshoot.jpg' },
  { label: 'Raja Parimala Champa', url: '/images/products/raja-parimala-champa-02-photoshoot.jpg' },
  { label: 'Sugandha Divya - gandha', url: '/images/products/divya-gandha-02-photoshoot.jpg' },
  { label: 'CHANDANMALA (jar)', url: '/images/products/chandan-02-photoshoot.jpg' },
  { label: 'Sakthi', url: '/images/products/sakthi-02-photoshoot.jpg' },
  { label: 'Mukthi', url: '/images/products/mukthi-02-photoshoot.jpg' },
  { label: 'BHAKTHI', url: '/images/products/bhakthi.jpg' },
  { label: 'Divine Fragrance Collections', url: '/images/products/divine-fragrance-collections-02-photoshoot.jpg' },
  { label: 'Turmeric Cup', url: '/images/products/turmeric-cup.jpg' },
  { label: 'CHANDANMALA CUP', url: '/images/products/chandanmala-cup.jpg' },
  { label: 'Big Stick 5" Feet', url: '/images/products/big-stick-5-feet.jpg' },
  { label: 'Big Stick 2.5" Feet', url: '/images/products/big-stick-2-5-feet.jpg' },
  { label: 'Gift Box', url: '/images/products/gift-box.jpg' },
  { label: 'White Loban', url: '/images/products/white-loban.jpg' },
  { label: 'Tikki', url: '/images/products/tikki.jpg' },
] as const

export interface AdminProduct {
  id: number
  name: string
  category: string
  subcategory?: string
  price: string // discounted selling price used for billing/checkout, e.g. "₹150"
  mrp?: string // actual printed price / MRP shown struck through, e.g. "₹210"
  stock: number
  /** Units in paid or unpaid open orders, already taken off `stock`. Admin list only. */
  held?: number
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

interface SeedProductInput {
  id: number
  name: string
  category: string
  subcategory?: string
  price: string
  mrp?: string
  image?: string
  keywords?: string[]
  stock?: number
  status?: string
  visible?: boolean
  showOnHomepage?: boolean
  sortOrder: number
  isBestSeller?: boolean
  description?: string
  benefits?: string[]
  fragranceNotes?: string
  burnTime?: string
  weight?: string
}

function seedProduct(input: SeedProductInput): AdminProduct {
  const isCup = input.category === 'Sambrani Cups'
  const isCombo = input.category === 'Combos'
  const isJumbo = input.subcategory === 'Jumbo'
  const notes = input.fragranceNotes || 'Sacred Temple Blend'
  const defaultDescription = isCup
    ? `${input.name} is a traditional South Indian Sambrani dhoop cup crafted with natural resins and botanicals for an authentic temple aroma at home.`
    : isCombo
      ? `${input.name} brings together thoughtfully paired Shri Fragrance blends crafted in small batches from sacred temple traditions.`
      : `${input.name} is hand-rolled with natural botanicals and temple fragrance blends for a clean, calming daily prayer experience.`
  const defaultBenefits = isCup
    ? [
        'Traditional South Indian Sambrani dhoop cup for daily pooja and evening rituals',
        'Made with natural resins and aromatic botanicals for a pure, lasting fragrance',
        'Convenient ready-to-use format for home, office, and prayer spaces',
      ]
    : isJumbo
      ? [
          'Extra-long agarbathi sticks designed for extended pooja and temple rituals',
          'Hand-rolled with natural botanicals and temple fragrance blends',
          'Long-lasting aroma with a steady, even burn',
        ]
      : isCombo
        ? [
            'Curated multi-fragrance pack offering variety for daily pooja and festivals',
            'Each pack is crafted with natural botanicals and temple fragrance blends',
            'Great value for families, gifting, and festive occasions',
          ]
        : [
            'Hand-rolled agarbathis crafted with natural botanicals and temple fragrance blends',
            'Charcoal-free, gentle aroma suited for daily pooja and meditation',
            'Packed to preserve freshness and deliver a long-lasting fragrance',
          ]

  return {
    id: input.id,
    name: input.name,
    category: input.category,
    subcategory: input.subcategory,
    price: input.price,
    ...(input.mrp ? { mrp: input.mrp } : {}),
    stock: input.stock ?? 100,
    status: input.status ?? 'Active',
    // Real figures only: these fill in from orders and customer ratings.
    sales: 0,
    rating: 0,
    ...(input.image ? { image: input.image, images: [input.image] } : {}),
    description: input.description ?? defaultDescription,
    benefits: input.benefits ?? defaultBenefits,
    fragranceNotes: notes,
    burnTime:
      input.burnTime ??
      (isCup ? '20–25 mins per cup' : isJumbo ? '50–60 mins per stick' : isCombo ? '40–50 mins per stick' : 'Approx. 40–45 mins per stick'),
    weight: input.weight ?? 'Standard Pack',
    keywords: input.keywords ?? [],
    visible: input.visible ?? true,
    showOnHomepage: input.showOnHomepage ?? false,
    sortOrder: input.sortOrder,
    isBestSeller: input.isBestSeller ?? false,
  }
}

export const adminProductsSeed: AdminProduct[] = [
  seedProduct({
    id: 1,
    name: 'BLR COMBO',
    category: 'Combos',
    subcategory: 'Festival Combos',
    price: '₹150',
    mrp: '₹210',
    stock: 150,
    image: '/assets/aistudio/image_03d49030.png',
    sortOrder: 1,
    showOnHomepage: true,
    isBestSeller: true,
    fragranceNotes: 'Raja Parimala Champa · Sugandha Divya - gandha · CHADHANA RAAJAA',
    weight: '3 Agarbathi Packs',
    keywords: ['combo', 'blr', 'blr combo', 'temple flowers', 'agarbathi', 'festival', 'pack', 'raja parimala', 'divya gandha', 'chadhana raajaa'],
  }),
  seedProduct({
    id: 2,
    name: 'Kumkumiyam — Thiruvasagam Divine Agarbathi',
    category: 'Agarbathis',
    subcategory: 'Sambrani',
    price: '₹50',
    stock: 300,
    image: '/assets/aistudio/image_969cdce9.png',
    visible: false,
    showOnHomepage: false,
    sortOrder: 90,
    isBestSeller: false,
    keywords: ['kumkumiyam', 'kunguliyam', 'thiruvasagam'],
  }),
  seedProduct({
    id: 3,
    name: 'DIVINE GIFT HAMPER',
    category: 'Combos',
    subcategory: 'Gift Hampers',
    price: '₹699',
    stock: 80,
    image: '/assets/aistudio/image_236a1368.png',
    visible: false,
    showOnHomepage: false,
    sortOrder: 91,
    isBestSeller: false,
  }),
  seedProduct({
    id: 4,
    name: 'SHRI POOJA SUGANDHA',
    category: 'Combos',
    subcategory: 'Customizable Combos',
    price: '₹150',
    mrp: '₹225',
    stock: 180,
    image: '/assets/aistudio/image_89db4973.png',
    sortOrder: 3,
    showOnHomepage: true,
    isBestSeller: true,
    fragranceNotes: 'Choose any 2 — Sambrani · Sandal · Lavender · Thalampoo · Javvadhu · Jasmine · Champa · Rose',
    weight: '2-in-1 Customizable Pack',
    keywords: ['combo', 'sugandha', 'shri pooja sugandha', 'pooja', '2-in-1', '2 in 1', '2 in 1 combo', 'customizable', 'sandal', 'jasmine'],
  }),
  seedProduct({
    id: 5,
    name: 'Pooja Sugandham 4-in-1 Combo',
    category: 'Combos',
    subcategory: 'Customizable Combos',
    price: '₹200',
    mrp: '₹300',
    stock: 160,
    image: '/assets/aistudio/image_7223406a.png',
    sortOrder: 4,
    showOnHomepage: true,
    isBestSeller: false,
    fragranceNotes: 'Four assorted sacred fragrances — Sandal · Jasmine · Champa · Rose',
    weight: '4-in-1 Customizable Pack',
    keywords: ['combo', 'sugandham', 'sugandha', 'pooja', '4-in-1', '4 in 1', '4 in 1 combo', 'customizable', 'sandal', 'floral'],
  }),
  seedProduct({
    id: 6,
    name: 'SHRI DIVINE INCENSE STICKS',
    category: 'Combos',
    subcategory: 'Multi-Fragrance Combos',
    price: '₹100',
    mrp: '₹120',
    stock: 220,
    image: '/assets/aistudio/image_b8350062.png',
    sortOrder: 5,
    showOnHomepage: false,
    isBestSeller: true,
    fragranceNotes: 'Sandal · Javathu · Jasmine · Champa · Lavender · Sambrani · Thalampoo · Rose',
    weight: '6-in-1 Pack | 8 Fragrances',
    keywords: ['combo', '6 combo', '6-in-1', '6 in 1', '6 in 1 combo', 'multi fragrance', 'incense sticks', 'shri divine', 'sandal', 'javathu', 'floral'],
  }),
  seedProduct({
    id: 7,
    name: 'SMB COMBO',
    category: 'Combos',
    subcategory: 'Temple Flower Combos',
    price: '₹150',
    mrp: '₹210',
    stock: 140,
    image: '/assets/aistudio/image_5195317e.png',
    sortOrder: 2,
    showOnHomepage: true,
    isBestSeller: true,
    fragranceNotes: 'Mukthi · BHAKTHI · Sakthi — Temple Flower Blend',
    weight: '3 Signature Packs',
    keywords: ['combo', 'smb', 'smb combo', 'mukthi', 'bhakthi', 'bakthi', 'sakthi', 'temple flowers', 'temple'],
  }),
  seedProduct({
    id: 8,
    name: 'SAMBARANI Divine Fragrance',
    category: 'Agarbathis',
    subcategory: 'Sambrani',
    price: '₹20',
    mrp: '₹20',
    stock: 175,
    image: '/images/products/sambarani-02-photoshoot.jpg',
    sortOrder: 12,
    isBestSeller: false,
    fragranceNotes: 'Sacred Sambrani · Natural Resin · Temple Blooms',
    weight: 'Standard Pack',
    keywords: ['sambarani', 'sambrani', 'சாம்பிராணி', 'sambrani sticks', 'classic', 'divine fragrance', 'resin'],
  }),
  seedProduct({
    id: 9,
    name: 'Karthigai Deepam Pooja Sambrani Pack',
    category: 'Sambrani Cups',
    subcategory: 'Deepam & Pooja',
    price: '₹249',
    stock: 110,
    image: '/images/drive/karthigai-deepam.png',
    visible: false,
    showOnHomepage: false,
    sortOrder: 92,
    isBestSeller: false,
  }),
  seedProduct({
    id: 10,
    name: 'CHAMPA Divine Fragrance',
    category: 'Agarbathis',
    subcategory: 'Floral',
    price: '₹20',
    mrp: '₹20',
    stock: 210,
    image: '/images/products/champa-02-photoshoot.jpg',
    sortOrder: 7,
    isBestSeller: true,
    fragranceNotes: 'Golden Champa Blossom · Halmaddi · Mysore Sandal',
    weight: 'Standard Pack',
    keywords: ['agarbathi', 'floral', 'champa', 'nag champa', 'சம்பா', 'divine fragrance', 'temple'],
  }),
  seedProduct({
    id: 11,
    name: 'JASMINE Divine Fragrance',
    category: 'Agarbathis',
    subcategory: 'Floral',
    price: '₹20',
    mrp: '₹20',
    stock: 260,
    image: '/images/products/jasmine-02-photoshoot.jpg',
    sortOrder: 8,
    isBestSeller: true,
    fragranceNotes: 'Madurai Jasmine (Malligai) · Soft White Florals',
    weight: 'Standard Pack',
    keywords: ['agarbathi', 'floral', 'jasmine', 'malligai', 'மல்லிகை', 'divine fragrance', 'flower'],
  }),
  seedProduct({
    id: 12,
    name: 'LAVENDER Divine Fragrance',
    category: 'Agarbathis',
    subcategory: 'Floral',
    price: '₹20',
    mrp: '₹20',
    stock: 165,
    image: '/images/products/lavender-02-photoshoot.jpg',
    sortOrder: 9,
    isBestSeller: false,
    fragranceNotes: 'Fresh Lavender · Calm Herbal Undertones',
    weight: 'Standard Pack',
    keywords: ['agarbathi', 'floral', 'lavender', 'லாவண்டர்', 'divine fragrance', 'calm'],
  }),
  seedProduct({
    id: 13,
    name: 'THALAMPOO Divine Fragrance',
    category: 'Agarbathis',
    subcategory: 'Fancy',
    price: '₹20',
    mrp: '₹20',
    stock: 145,
    image: '/images/products/thalampoo-02-photoshoot.jpg',
    sortOrder: 11,
    isBestSeller: false,
    fragranceNotes: 'Sacred Thalampoo (Kewda) · Warm Floral Musk',
    weight: 'Standard Pack',
    keywords: ['agarbathi', 'fancy', 'thalampoo', 'தாழம்பூ', 'kewda', 'divine fragrance', 'festive'],
  }),
  seedProduct({
    id: 14,
    name: 'ROSE Divine Fragrance',
    category: 'Agarbathis',
    subcategory: 'Floral',
    price: '₹20',
    mrp: '₹20',
    stock: 200,
    image: '/images/products/rose-02-photoshoot.jpg',
    sortOrder: 10,
    isBestSeller: true,
    fragranceNotes: 'Rose Petals · Soft Floral Bloom',
    weight: 'Standard Pack',
    keywords: ['agarbathi', 'floral', 'rose', 'roja', 'ரோஜா', 'divine fragrance'],
  }),
  seedProduct({
    id: 15,
    name: 'SANDAL Divine Fragrance',
    category: 'Agarbathis',
    subcategory: 'Sandal',
    price: '₹20',
    mrp: '₹20',
    stock: 190,
    image: '/images/products/sandal-02-photoshoot.jpg',
    sortOrder: 13,
    isBestSeller: false,
    fragranceNotes: 'Mysore Sandalwood · Warm Woods',
    weight: 'Standard Pack',
    keywords: ['agarbathi', 'sandal', 'sandalwood', 'chandan', 'சந்தனம்', 'divine fragrance', 'traditional'],
  }),
  seedProduct({
    id: 16,
    name: 'JAVATHU Divine Fragrance',
    category: 'Agarbathis',
    subcategory: 'Javathu',
    price: '₹20',
    mrp: '₹20',
    stock: 180,
    image: '/images/products/javathu-02-photoshoot.jpg',
    sortOrder: 14,
    isBestSeller: false,
    fragranceNotes: 'Javathu · Herbal Floral · Temple Blend',
    weight: 'Standard Pack',
    keywords: ['agarbathi', 'javathu', 'javvadhu', 'ஜவ்வாது', 'divine fragrance', 'traditional'],
  }),
  seedProduct({
    id: 17,
    name: 'CHADHANA RAAJAA Agarbathi',
    category: 'Agarbathis',
    subcategory: 'Sandal',
    price: '₹60',
    mrp: '₹70',
    stock: 130,
    image: '/images/products/chandana-raaja-02-photoshoot.jpg',
    sortOrder: 15,
    isBestSeller: true,
    fragranceNotes: 'Sandalwood · Temple Flowers · Sacred Herbs',
    weight: 'Standard Pack',
    keywords: ['chadhana raajaa', 'chandhana raaja', 'chandana raja', 'sandal', 'sandalwood', 'made from temple flowers', 'agarbathi', 'blr'],
  }),
  seedProduct({
    id: 18,
    name: 'Raja Parimala Champa',
    category: 'Agarbathis',
    subcategory: 'Floral',
    price: '₹60',
    mrp: '₹70',
    stock: 135,
    image: '/images/products/raja-parimala-champa-02-photoshoot.jpg',
    sortOrder: 16,
    isBestSeller: false,
    fragranceNotes: 'Raja Parimala Champa · Temple Flowers',
    weight: 'Standard Pack',
    keywords: ['raja parimala', 'raja parimala champa', 'champa', 'floral', 'temple flowers', 'blr'],
  }),
  seedProduct({
    id: 19,
    name: 'Sugandha Divya - gandha',
    category: 'Agarbathis',
    subcategory: 'Traditional',
    price: '₹60',
    mrp: '₹70',
    stock: 130,
    image: '/images/products/divya-gandha-02-photoshoot.jpg',
    sortOrder: 18,
    isBestSeller: false,
    fragranceNotes: 'Sugandha · Divya Gandha · Temple Flowers',
    weight: 'Standard Pack',
    keywords: ['sugandha', 'divya gandha', 'divya-gandha', 'divya', 'gandha', 'temple flowers', 'blr'],
  }),
  seedProduct({
    id: 20,
    name: 'CHANDANMALA',
    category: 'Agarbathis',
    subcategory: 'Sandal',
    price: '₹100',
    mrp: '₹100',
    stock: 140,
    image: '/images/products/chandan-02-photoshoot.jpg',
    sortOrder: 17,
    isBestSeller: true,
    fragranceNotes: 'Pure Natural Sandalwood · Sacred Divine Temple Fragrance',
    weight: '180 g Jar',
    keywords: ['chandanmala', 'chandanamala', 'chandan', 'sandalwood', 'sandal', 'jar', 'made from temple flowers', 'pet'],
  }),
  seedProduct({
    id: 21,
    name: 'Sakthi',
    category: 'Agarbathis',
    subcategory: 'Fancy',
    price: '₹60',
    mrp: '₹70',
    stock: 130,
    image: '/images/products/sakthi-02-photoshoot.jpg',
    sortOrder: 19,
    isBestSeller: false,
    fragranceNotes: 'Temple Flowers · Sacred Floral Blend',
    weight: 'Standard Pack',
    keywords: ['sakthi', 'sakti', 'shakthi', 'made from temple flowers', 'smb'],
  }),
  seedProduct({
    id: 22,
    name: 'Mukthi',
    category: 'Agarbathis',
    subcategory: 'Fancy',
    price: '₹60',
    mrp: '₹70',
    stock: 130,
    image: '/images/products/mukthi-02-photoshoot.jpg',
    sortOrder: 20,
    isBestSeller: false,
    fragranceNotes: 'Temple Flowers · Serene Floral Blend',
    weight: 'Standard Pack',
    keywords: ['mukthi', 'mukti', 'made from temple flowers', 'smb'],
  }),
  seedProduct({
    id: 23,
    name: 'BHAKTHI',
    category: 'Agarbathis',
    subcategory: 'Fancy',
    price: '₹60',
    mrp: '₹70',
    stock: 130,
    image: '/images/products/bhakthi.jpg',
    sortOrder: 21,
    isBestSeller: false,
    fragranceNotes: 'Temple Flowers · Devotional Floral Blend',
    weight: 'Standard Pack',
    keywords: ['bhakthi', 'bakthi', 'bhakti', 'made from temple flowers', 'smb'],
  }),
  seedProduct({
    id: 24,
    name: 'Divine Fragrance Collections',
    category: 'Combos',
    subcategory: 'Gift Combos',
    price: '₹150',
    mrp: '₹210',
    stock: 100,
    image: '/images/products/divine-fragrance-collections-02-photoshoot.jpg',
    sortOrder: 6,
    showOnHomepage: false,
    isBestSeller: false,
    fragranceNotes: 'Premium Incense Sticks · Temple Blessed Flowers',
    weight: 'Premium Collection Box',
    keywords: ['divine fragrance collections', 'collection', 'gift box', 'gift', 'premium incense', 'temple flowers', 'combo'],
  }),
  seedProduct({
    id: 25,
    name: 'Turmeric Cup',
    category: 'Sambrani Cups',
    subcategory: 'Dhoop Cups',
    price: '₹50',
    mrp: '₹120',
    stock: 120,
    image: '/images/products/turmeric-cup.jpg',
    sortOrder: 24,
    isBestSeller: false,
    fragranceNotes: 'Turmeric · Sambrani · Natural Resin',
    weight: 'Sambrani Cup Pack',
    keywords: ['turmeric cup', 'turmeric', 'manjal', 'sambrani cup', 'sambrani cups', 'dhoop cup', 'cup', 'kabsa', 'pooja'],
  }),
  seedProduct({
    id: 26,
    name: 'CHANDANMALA CUP',
    category: 'Sambrani Cups',
    subcategory: 'Dhoop Cups',
    price: '₹50',
    mrp: '₹120',
    stock: 120,
    image: '/images/products/chandanmala-cup.jpg',
    sortOrder: 25,
    isBestSeller: false,
    fragranceNotes: 'CHANDANMALA · Sandalwood · Sambrani',
    weight: 'Sambrani Cup Pack',
    keywords: ['chandanmala cup', 'chandanamala cup', 'sandal cup', 'sambrani cup', 'sambrani cups', 'dhoop cup', 'cup', 'kabsa', 'chandan'],
  }),
  seedProduct({
    id: 27,
    name: 'Big Stick 5" Feet',
    category: 'Agarbathis',
    subcategory: 'Jumbo',
    price: '₹400',
    mrp: '₹1000',
    stock: 60,
    image: '/images/products/big-stick-5-feet.jpg',
    sortOrder: 22,
    isBestSeller: false,
    fragranceNotes: 'Extra Long Temple Agarbathi · Sacred Flora',
    weight: '5 Feet Big Stick Pack',
    keywords: ['big stick', '5 feet', '5 ft', '5 inch', 'jumbo', 'long agarbathi', 'extra long', 'agarbathi'],
  }),
  seedProduct({
    id: 28,
    name: 'Big Stick 2.5" Feet',
    category: 'Agarbathis',
    subcategory: 'Jumbo',
    price: '₹250',
    mrp: '₹500',
    stock: 80,
    image: '/images/products/big-stick-2-5-feet.jpg',
    sortOrder: 23,
    isBestSeller: false,
    fragranceNotes: 'Long Temple Agarbathi · Sacred Flora',
    weight: '2.5 Feet Big Stick Pack',
    keywords: ['big stick', '2.5 feet', '2.5 ft', 'jumbo', 'long agarbathi', 'agarbathi'],
  }),
  seedProduct({
    id: 29,
    name: 'Gift Box',
    category: 'Combos',
    subcategory: 'Gift Combos',
    price: '₹300',
    mrp: '₹400',
    stock: 100,
    image: '/images/products/gift-box.jpg',
    sortOrder: 26,
    isBestSeller: false,
    description:
      'Gift Box is a curated Shri Fragrance assortment bringing together sacred temple-inspired fragrances for festive gifting and celebrations.',
    fragranceNotes: 'Curated Incense Assortment · Temple Flowers · Sacred Blends',
    weight: 'Curated Gift Box',
    keywords: ['gift box', 'gift', 'gift box combo', 'hamper', 'festive', 'present', 'combo'],
  }),
  seedProduct({
    id: 30,
    name: 'White Loban',
    category: 'Sambrani Cups',
    subcategory: 'Loban & Tikki',
    price: '₹80',
    mrp: '₹100',
    stock: 100,
    image: '/images/products/white-loban.jpg',
    sortOrder: 27,
    isBestSeller: false,
    description:
      'White Loban is a pure natural resin incense crafted for daily pooja, evening aarti, and a calm, sacred home atmosphere.',
    benefits: [
      'Natural white loban resin for traditional pooja and evening rituals',
      'Slow-burning aromatic resin with a warm, sacred fragrance',
      'Convenient ready-to-use format for home, office, and prayer spaces',
    ],
    fragranceNotes: 'White Loban Resin · Natural Sambrani · Temple Aroma',
    burnTime: 'Approx. 20–25 mins',
    weight: 'Standard Pack',
    keywords: ['white loban', 'loban', 'loban resin', 'sambrani', 'dhoop', 'resin', 'natural', 'traditional'],
  }),
  seedProduct({
    id: 31,
    name: 'Tikki',
    category: 'Sambrani Cups',
    subcategory: 'Loban & Tikki',
    price: '₹60',
    mrp: '₹80',
    stock: 100,
    image: '/images/products/tikki.jpg',
    sortOrder: 28,
    isBestSeller: false,
    description:
      'Tikki is a traditional pressed dhoop cake made with natural resins and sacred botanicals for a steady, temple-inspired aroma.',
    benefits: [
      'Traditional dhoop tikki for daily pooja and festive rituals',
      'Made with natural resins and aromatic botanicals for a lasting fragrance',
      'Convenient ready-to-use format for home, office, and prayer spaces',
    ],
    fragranceNotes: 'Traditional Dhoop Tikki · Natural Resin · Sacred Herbs',
    burnTime: 'Approx. 20–25 mins',
    weight: 'Standard Pack',
    keywords: ['tikki', 'dhoop tikki', 'sambrani tikki', 'dhoop', 'sambrani', 'traditional', 'resin'],
  }),
]

const SEED_BY_ID = new Map<number, AdminProduct>(
  adminProductsSeed.map((p) => [p.id, p]),
)

function exactSeed(p: Partial<AdminProduct>): AdminProduct | undefined {
  if (typeof p.id !== 'number' || !p.name) return undefined
  const seed = SEED_BY_ID.get(p.id)
  return seed?.name.trim().toLowerCase() === p.name.trim().toLowerCase() ? seed : undefined
}

export function resolveProductImage(p: Partial<AdminProduct>, _index = 0): string {
  if (p.image && p.image.trim().length > 0 && !/^\/images\/product\d+\.png$/i.test(p.image.trim())) {
    return p.image
  }
  const seed = exactSeed(p)
  if (seed) {
    return seed.image || BRAND_LOGO_URL
  }
  // Never borrow another product's photo just because this record has no image.
  // A neutral brand placeholder keeps the image/name pairing truthful until the
  // admin uploads the correct product photo.
  return BRAND_LOGO_URL
}

export function resolveProductImages(p: Partial<AdminProduct>, index = 0): string[] {
  const primary = resolveProductImage(p, index)
  const seedImages = exactSeed(p)?.images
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
  /** Average of real customer ratings; 0 when there are none. */
  rating: number
  image: string
  images: string[]
  description: string
  benefits: string[]
  fragranceNotes: string
  burnTime: string
  weight: string
  numberOfSticks?: number
}

export function resolveProductDetails(p: AdminProduct, index = 0): ProductDetailsView {
  const seed = exactSeed(p)
  const parentCategory = resolveParentCategory(p)
  const subcategory = resolveSubcategory(p)
  const price = parseProductPrice(p.price)
  const originalPrice = resolveProductOriginalPrice(p, price)
  const stock = Number.isFinite(Number(p.stock)) ? Math.max(0, Number(p.stock)) : 0
  const status = p.status || (stock > 0 ? 'Active' : 'Out of Stock')
  const inStock = status !== 'Out of Stock' && stock > 0
  const images = resolveProductImages(p, index)

  return {
    id: p.id,
    name: p.name,
    parentCategory,
    subcategory,
    price,
    originalPrice,
    stock,
    inStock,
    status,
    rating: p.rating || 0,
    image: images[0],
    images,
    // Text the shop owner has not entered stays empty; pages leave it out
    // instead of showing a generated claim about the product.
    description: p.description || seed?.description || '',
    benefits: p.benefits ?? [],
    fragranceNotes: p.fragranceNotes || seed?.fragranceNotes || '',
    burnTime: p.burnTime ?? '',
    weight: p.weight ?? '',
    numberOfSticks:
      typeof p.numberOfSticks === 'number' && p.numberOfSticks > 0 ? p.numberOfSticks : undefined,
  }
}

export function parseProductPrice(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  if (typeof value !== 'string') return 0
  // First amount in the text: "₹1,299.50" is 1300 rupees, not 129950.
  const match = value.match(/\d[\d,]*(?:\.\d+)?/)
  return match ? Math.round(Number(match[0].replace(/,/g, ''))) : 0
}

/** "₹2 per stick" or "₹56 per 100 g", only when the pack size is known. */
export function resolveUnitPrice(d: Pick<ProductDetailsView, 'price' | 'numberOfSticks' | 'weight'>): string | null {
  const money = (n: number) => `₹${n < 10 ? Number(n.toFixed(2)) : Math.round(n)}`
  if (d.price <= 0) return null
  if (d.numberOfSticks && d.numberOfSticks > 1) return `${money(d.price / d.numberOfSticks)} per stick`
  const grams = d.weight.match(/(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|grams)\b/i)
  if (!grams) return null
  const weight = Number(grams[1]) * (grams[2].toLowerCase() === 'kg' ? 1000 : 1)
  return weight > 0 ? `${money((d.price / weight) * 100)} per 100 g` : null
}

// Actual printed price / MRP. Falls back to the selling price when no higher
// MRP is configured, so legacy products without an `mrp` field keep working.
export function resolveProductOriginalPrice(
  p: Partial<AdminProduct>,
  price = parseProductPrice(p.price),
): number {
  const mrp = parseProductPrice(p.mrp)
  return mrp > price ? mrp : price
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

/** Chosen by the shop in the admin panel; not derived from sales figures. */
export function isProductBestSeller(p: AdminProduct): boolean {
  return p.isBestSeller === true
}

export function normalizeCategoryParam(value: string): string {
  const trimmed = value.trim()
  const lower = trimmed.toLowerCase()
  if (!lower || lower === 'all') return 'All'
  if (['best sellers', 'bestsellers', 'our picks'].includes(lower)) return 'Best Sellers'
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
  const explicitAgarbathi =
    cat === 'agarbathis' || cat === 'agarbathi' || cat === 'bathis' || cat === 'baththis'
  const cupCat =
    cat === 'sambrani cups' ||
    cat === 'cups' ||
    cat === 'kabsa' ||
    cat.includes('cup') ||
    cat.includes('kabsa') ||
    cat.includes('resin') ||
    cat.includes('dhoop')
  const cupName = name.includes('cup') || name.includes('kabsa') || name.includes('deepam')
  if (
    cupCat ||
    cupName ||
    (!explicitAgarbathi && name.includes('sambrani'))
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
  const seedMatch = exactSeed(p)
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

/** Levenshtein distance, or `max + 1` as soon as it must exceed `max`. */
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(
        prev[j] + 1,
        row[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
    }
    if (Math.min(...row) > max) return max + 1
    prev = row
  }
  return prev[b.length]
}

// Other spellings, Tamil and Hindi words shoppers type → the word used in the
// catalog.
const SEARCH_ALIASES: Record<string, string> = Object.fromEntries(
  Object.entries({
    agarbathi: 'agarbatti agarbattis agarbathies agarbati bathi bathis incense oodhubathi udhubathi oothupathi ஊதுபத்தி ஊதுவத்தி அகர்பத்தி',
    sambrani: 'sambarani sambirani samrani samprani benzoin சாம்பிராணி',
    dhoop: 'dhup dhoopam தூபம் தூப்',
    sandal: 'chandanam chandhanam santhanam sandhanam சந்தனம்',
    jasmine: 'malli malligai mallige mogra மல்லிகை மல்லி',
    rose: 'roja gulab ரோஜா',
    champa: 'champak sampangi shenbagam சம்பா செண்பகம் சம்பங்கி',
    turmeric: 'manjal haldi மஞ்சள்',
    thalampoo: 'thazhampoo thazhampu kewda தாழம்பூ',
    javathu: 'javvadhu javvathu javadhu ஜவ்வாது',
    lavender: 'லாவண்டர் லாவெண்டர்',
    loban: 'lobaan',
    gift: 'gifts hamper hampers present பரிசு',
    cup: 'cups கப்',
    combo: 'combos காம்போ',
    stick: 'sticks',
  }).flatMap(([word, variants]) => variants.split(' ').map((v) => [v, word])),
)

const SEARCH_VOCABULARY = [
  ...new Set(Object.entries(SEARCH_ALIASES).flat()),
]

/** The word itself plus the catalog spelling it stands for. */
function searchTerms(token: string, fuzzy: boolean): string[] {
  const terms = [token]
  if (SEARCH_ALIASES[token]) terms.push(SEARCH_ALIASES[token])
  if (fuzzy && token.length >= 4) {
    const max = token.length >= 7 ? 2 : 1
    for (const word of SEARCH_VOCABULARY) {
      if (word[0] === token[0] && editDistance(token, word, max) <= max) {
        terms.push(SEARCH_ALIASES[word] ?? word)
      }
    }
  }
  return terms
}

export interface SearchResultItem {
  id: number
  name: string
  category: MainCategory
  subcategory: string
  price: number
  originalPrice: number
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
  const q = rawQuery.normalize('NFC').trim().toLowerCase()
  const tokens = q
    .split(/\s+/)
    .map((t) => t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, ''))
    .filter(Boolean)
  if (tokens.length === 0) return []

  const entries = sortCatalogProducts(rawProducts)
    .filter(isProductVisible)
    .map((p, idx) => {
      const details = resolveProductDetails(p, idx)
      const keywords = [...(p.keywords ?? []), ...(SEED_BY_ID.get(p.id)?.keywords ?? [])]
      const name = p.name.toLowerCase()
      const category = `${details.parentCategory} ${details.subcategory}`.toLowerCase()
      const haystack = [name, p.category, category, details.fragranceNotes, details.description, ...keywords]
        .join(' ')
        .toLowerCase()
      return { details, name, category, haystack, words: haystack.split(/[^\p{L}\p{M}\p{N}]+/u) }
    })

  const scoreTerm = (e: (typeof entries)[number], term: string, fuzzy: boolean): number => {
    if (e.name.split(/\s+/).some((w) => w.startsWith(term))) return 40
    if (e.name.includes(term)) return 30
    if (e.category.includes(term)) return 24
    if (e.haystack.includes(term)) return 14
    if (fuzzy && term.length >= 4) {
      const max = term.length >= 7 ? 2 : 1
      if (e.words.some((w) => w.length >= 4 && w[0] === term[0] && editDistance(w, term, max) <= max)) return 8
    }
    return 0
  }

  const run = (fuzzy: boolean): SearchResultItem[] => {
    const terms = tokens.map((t) => searchTerms(t, fuzzy))
    const results: SearchResultItem[] = []
    for (const entry of entries) {
      let score = entry.name.includes(q) ? 25 : 0
      const matchesAll = terms.every((options) => {
        const best = Math.max(...options.map((term) => scoreTerm(entry, term, fuzzy)))
        score += best
        return best > 0
      })
      if (!matchesAll) continue
      const { id, name, parentCategory, subcategory, price, originalPrice, image, inStock, description } =
        entry.details
      results.push({ id, name, category: parentCategory, subcategory, price, originalPrice, image, inStock, description, score })
    }
    return results.sort((a, b) => b.score - a.score)
  }

  // Typo matching only when nothing matches as typed, so it never adds noise.
  const exact = run(false)
  return (exact.length > 0 ? exact : run(true)).slice(0, limit)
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
      label: 'Our Picks',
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

/**
 * Return up to `limit` visible products for a given mega-menu category key
 * (and optional subcategory label), used by both desktop and mobile mega menus.
 */
export function getMegaMenuProducts(
  rawProducts: AdminProduct[],
  categoryKey: CategoryTreeNode['key'],
  subLabel?: string | null,
  limit = 4,
): AdminProduct[] {
  const visible = sortCatalogProducts(rawProducts).filter(isProductVisible)
  let pool: AdminProduct[]

  if (categoryKey === 'View All Products') {
    pool = visible
  } else if (categoryKey === 'Best Sellers') {
    pool = visible.filter(isProductBestSeller)
  } else {
    pool = visible.filter((p) => resolveParentCategory(p) === categoryKey)
  }

  const trimmedSub = (subLabel || '').trim()
  if (trimmedSub) {
    const subLower = trimmedSub.toLowerCase()
    const subMatches = pool.filter((p) => {
      if (categoryKey === 'Agarbathis') {
        return matchesAgarbathisSubcategory(
          { name: p.name, subcategory: resolveSubcategory(p), category: p.category },
          trimmedSub,
        )
      }
      return (
        resolveSubcategory(p).toLowerCase() === subLower ||
        p.name.toLowerCase().includes(subLower)
      )
    })
    if (subMatches.length > 0) {
      pool = subMatches
    }
  }

  return pool.slice(0, limit)
}
