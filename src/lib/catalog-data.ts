// Catalog types + seed data. Dependency-free on purpose so it can be imported
// from both client code and server route handlers without dragging browser
// APIs into the server bundle.

export const ADMIN_PRODUCTS_KEY = 'shri:admin:products'
export const CATALOG_VERSION_KEY = 'shri:admin:catalog_version'
export const CATALOG_VERSION = 'v2-drive-assets'

export const BRAND_LOGO_URL =
  '/assets/aistudio/WhatsApp_Image_2026-09-09_at_11.48.19_AM_02f77946.png'

export const MAIN_CATEGORIES = ['Bathis', 'Cups', 'Combos'] as const
export type MainCategory = (typeof MAIN_CATEGORIES)[number]

export const EXISTING_PRODUCT_IMAGES = [
  { label: 'BLR Combo (3-Pack)', url: '/assets/aistudio/image_03d49030.png' },
  { label: 'Kunguliyam Box & Packet', url: '/assets/aistudio/image_969cdce9.png' },
  { label: 'Divine Gift Hamper', url: '/assets/aistudio/image_236a1368.png' },
  { label: 'Pooja Sugandha 2-in-1 Combo', url: '/assets/aistudio/image_89db4973.png' },
  { label: 'Pooja Sugandham 4-in-1 Combo', url: '/assets/aistudio/image_7223406a.png' },
  { label: 'Shri Divine 6-in-1 Pack', url: '/assets/aistudio/image_b8350062.png' },
  { label: 'SMB Combo (Mukthi · Bhakthi · Sakthi)', url: '/assets/aistudio/image_5195317e.png' },
  { label: 'Shri Sambrani Divine Fragrance', url: '/images/drive/sambrani-2.png' },
  { label: 'Karthigai Deepam Pooja Pack', url: '/images/drive/karthigai-deepam.png' },
  { label: 'Shri Champa Agarbathi', url: '/images/drive/champa.png' },
  { label: 'Shri Jasmine Agarbathi', url: '/images/drive/jasmine.png' },
  { label: 'Shri Lavender Agarbathi', url: '/images/drive/lavender.png' },
  { label: 'Shri Thalampoo Agarbathi', url: '/images/drive/thalampoo.png' },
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
    name: 'BLR Combo — Sacred Temple Flowers 3-Pack',
    category: 'Combos',
    subcategory: 'Festival Combos',
    price: '₹450',
    stock: 150,
    status: 'Active',
    sales: 264,
    rating: 4.9,
    image: '/assets/aistudio/image_03d49030.png',
    visible: true,
    showOnHomepage: true,
    sortOrder: 1,
    isBestSeller: true,
  },
  {
    id: 2,
    name: 'Kunguliyam — Thiruvasagam Divine Agarbathi',
    category: 'Bathis',
    subcategory: 'Box & Packet',
    price: '₹50',
    stock: 300,
    status: 'Active',
    sales: 340,
    rating: 4.9,
    image: '/assets/aistudio/image_969cdce9.png',
    visible: true,
    showOnHomepage: true,
    sortOrder: 2,
    isBestSeller: true,
  },
  {
    id: 3,
    name: 'Divine Gift Hamper — Festive Basket',
    category: 'Combos',
    subcategory: 'Gift Hampers',
    price: '₹699',
    stock: 80,
    status: 'Active',
    sales: 195,
    rating: 4.9,
    image: '/assets/aistudio/image_236a1368.png',
    visible: true,
    showOnHomepage: true,
    sortOrder: 3,
    isBestSeller: true,
  },
  {
    id: 4,
    name: 'Shri Pooja Sugandha 2-in-1 Customizable Combo',
    category: 'Combos',
    subcategory: 'Customizable Combos',
    price: '₹300',
    stock: 180,
    status: 'Active',
    sales: 285,
    rating: 4.8,
    image: '/assets/aistudio/image_89db4973.png',
    visible: true,
    showOnHomepage: true,
    sortOrder: 4,
    isBestSeller: true,
  },
  {
    id: 5,
    name: 'Shri Pooja Sugandham 4-in-1 Combo',
    category: 'Combos',
    subcategory: 'Customizable Combos',
    price: '₹300',
    stock: 160,
    status: 'Active',
    sales: 210,
    rating: 4.8,
    image: '/assets/aistudio/image_7223406a.png',
    visible: true,
    showOnHomepage: true,
    sortOrder: 5,
    isBestSeller: false,
  },
  {
    id: 6,
    name: 'Shri Divine Incense Sticks 6-in-1 Pack',
    category: 'Bathis',
    subcategory: 'Multi-Fragrance Packs',
    price: '₹349',
    stock: 220,
    status: 'Active',
    sales: 312,
    rating: 4.9,
    image: '/assets/aistudio/image_b8350062.png',
    visible: true,
    showOnHomepage: true,
    sortOrder: 6,
    isBestSeller: true,
  },
  {
    id: 7,
    name: 'SMB Combo — Mukthi · Bhakthi · Sakthi',
    category: 'Combos',
    subcategory: 'Temple Flower Combos',
    price: '₹399',
    stock: 140,
    status: 'Active',
    sales: 248,
    rating: 4.9,
    image: '/assets/aistudio/image_5195317e.png',
    visible: true,
    showOnHomepage: true,
    sortOrder: 7,
    isBestSeller: true,
  },
  {
    id: 8,
    name: 'Shri Sambrani Divine Fragrance',
    category: 'Cups',
    subcategory: 'Sambrani & Resin',
    price: '₹180',
    stock: 175,
    status: 'Active',
    sales: 230,
    rating: 4.9,
    image: '/images/drive/sambrani-2.png',
    visible: true,
    showOnHomepage: false,
    sortOrder: 8,
    isBestSeller: true,
  },
  {
    id: 9,
    name: 'Karthigai Deepam Pooja Sambrani Pack',
    category: 'Cups',
    subcategory: 'Deepam & Pooja',
    price: '₹249',
    stock: 110,
    status: 'Active',
    sales: 142,
    rating: 4.8,
    image: '/images/drive/karthigai-deepam.png',
    visible: true,
    showOnHomepage: false,
    sortOrder: 9,
    isBestSeller: false,
  },
  {
    id: 10,
    name: 'Shri Champa Divine Agarbathi',
    category: 'Bathis',
    subcategory: 'Floral',
    price: '₹120',
    stock: 210,
    status: 'Active',
    sales: 198,
    rating: 4.7,
    image: '/images/drive/champa.png',
    visible: true,
    showOnHomepage: false,
    sortOrder: 10,
    isBestSeller: false,
  },
  {
    id: 11,
    name: 'Shri Jasmine (Malligai) Divine Agarbathi',
    category: 'Bathis',
    subcategory: 'Floral',
    price: '₹110',
    stock: 260,
    status: 'Active',
    sales: 276,
    rating: 4.9,
    image: '/images/drive/jasmine.png',
    visible: true,
    showOnHomepage: false,
    sortOrder: 11,
    isBestSeller: true,
  },
  {
    id: 12,
    name: 'Shri Lavender Divine Agarbathi',
    category: 'Bathis',
    subcategory: 'Herbal & Calm',
    price: '₹130',
    stock: 165,
    status: 'Active',
    sales: 154,
    rating: 4.7,
    image: '/images/drive/lavender.png',
    visible: true,
    showOnHomepage: false,
    sortOrder: 12,
    isBestSeller: false,
  },
  {
    id: 13,
    name: 'Shri Thalampoo Divine Agarbathi',
    category: 'Bathis',
    subcategory: 'Temple Blends',
    price: '₹140',
    stock: 145,
    status: 'Active',
    sales: 168,
    rating: 4.8,
    image: '/images/drive/thalampoo.png',
    visible: true,
    showOnHomepage: false,
    sortOrder: 13,
    isBestSeller: false,
  },
]

const SEED_IMAGE_BY_ID = new Map<number, string>(
  adminProductsSeed.map((p) => [p.id, p.image || '/assets/aistudio/image_03d49030.png']),
)

export function resolveProductImage(p: Partial<AdminProduct>, index = 0): string {
  if (p.image && p.image.trim().length > 0 && !/^\/images\/product\d+\.png$/i.test(p.image.trim())) {
    return p.image
  }
  if (typeof p.id === 'number' && SEED_IMAGE_BY_ID.has(p.id)) {
    return SEED_IMAGE_BY_ID.get(p.id)!
  }
  const slot = Math.abs(index) % EXISTING_PRODUCT_IMAGES.length
  return EXISTING_PRODUCT_IMAGES[slot].url
}

export function parseProductPrice(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  if (typeof value !== 'string') return 0
  const n = parseInt(value.replace(/[^\d]/g, ''), 10)
  return Number.isFinite(n) ? n : 0
}

export function isProductVisible(p: AdminProduct): boolean {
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
    cat === 'cups' ||
    cat.includes('cup') ||
    cat.includes('resin') ||
    cat.includes('dhoop') ||
    name.includes('sambrani') ||
    name.includes('deepam') ||
    name.includes('cup')
  ) {
    return 'Cups'
  }
  return 'Bathis'
}

export function resolveSubcategory(p: AdminProduct): string {
  if (p.subcategory && p.subcategory.trim()) return p.subcategory.trim()
  const cat = (p.category || '').trim()
  if (cat && !['Bathis', 'Cups', 'Combos'].includes(cat)) {
    return cat
  }
  const seedMatch = adminProductsSeed.find((s) => s.id === p.id)
  if (seedMatch?.subcategory) return seedMatch.subcategory
  const parent = resolveParentCategory(p)
  if (parent === 'Combos') return 'Festival Combos'
  if (parent === 'Cups') return 'Sambrani & Resin'
  return 'Floral'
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
}

export interface CategoryTreeNode {
  key: 'Best Sellers' | 'Combos' | 'Bathis' | 'Cups' | 'View All Products'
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
  const bathis = visible.filter((p) => resolveParentCategory(p) === 'Bathis')
  const cups = visible.filter((p) => resolveParentCategory(p) === 'Cups')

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

  const bestSellerChildren: CategoryTreeChild[] = bestSellers.map((item, idx) => ({
    label: item.name,
    href: `/collection?category=${encodeURIComponent('Best Sellers')}&q=${encodeURIComponent(item.name)}`,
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
      key: 'Bathis',
      label: 'Bathis',
      href: '/collection?category=Bathis',
      image: bathis[0] ? resolveProductImage(bathis[0], 1) : '/assets/aistudio/image_969cdce9.png',
      count: bathis.length,
      children: groupSubcategories(bathis, 'Bathis'),
    },
    {
      key: 'Cups',
      label: 'Cups',
      href: '/collection?category=Cups',
      image: cups[0] ? resolveProductImage(cups[0], 7) : '/images/drive/sambrani-2.png',
      count: cups.length,
      children: groupSubcategories(cups, 'Cups'),
    },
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
