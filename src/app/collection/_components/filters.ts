// Turns the /collection URL into a product list. Shared by the server page
// (metadata) and the client view, so both always agree.

import {
  AGARBATHIS_SUBCATEGORIES,
  MAIN_CATEGORIES,
  isProductBestSeller,
  isProductVisible,
  matchesAgarbathisSubcategory,
  normalizeCategoryParam,
  resolveParentCategory,
  resolveProductDetails,
  resolveSubcategory,
  searchCatalogProducts,
  sortCatalogProducts,
  type AdminProduct,
  type ProductDetailsView,
} from '@/lib/catalog-data'

export const SORTS = {
  featured: 'Featured',
  'price-asc': 'Price: low to high',
  'price-desc': 'Price: high to low',
} as const
export type SortKey = keyof typeof SORTS

export interface CollectionQuery {
  category: string
  sub: string
  q: string
  sort: SortKey
}

export interface GuideNote {
  question: string
  answer: string
  link: { href: string; label: string }
}

const GUIDE: Record<string, { title: string; text: string; notes?: GuideNote[] }> = {
  All: {
    title: 'All fragrances',
    text: 'Agarbathis, sambrani cups and combo packs for daily pooja, festivals and gifting.',
  },
  'Best Sellers': { title: 'Our picks', text: 'A short list chosen by our shop, if you are not sure where to start.' },
  Combos: {
    title: 'Combo packs',
    text: 'Several fragrances in one pack. A good way to find a scent you like, or to give as a gift.',
    notes: [
      {
        question: 'Can I put my own gift together?',
        answer:
          'Yes. Choose the products, add a note and send the list to us on WhatsApp. We reply with the final price before you pay.',
        link: { href: '/gifts', label: 'Build a gift hamper' },
      },
    ],
  },
  Agarbathis: {
    title: 'Agarbathis',
    text: 'Incense sticks for daily pooja. Floral for jasmine, rose or champa; Traditional for sandal, javathu or sambrani; Jumbo for long temple sticks.',
    notes: [
      {
        question: 'Which agarbathi suits daily pooja?',
        answer:
          'It is a matter of taste and family custom. Jasmine, rose and champa are floral. Sandal and javathu are warm and traditional. Sambrani is resinous and stronger in the room.',
        link: { href: '/blog/the-role-of-incense-in-daily-prayer', label: 'Incense in daily prayer' },
      },
      {
        question: 'How do I burn an agarbathi safely?',
        answer:
          'Light the tip, let it catch, then blow out the flame so that it glows. Stand it in a heat-safe holder away from curtains, children and pets, keep the room aired and never leave it unattended.',
        link: { href: '/faq#light', label: 'More answers' },
      },
    ],
  },
  'Sambrani Cups': {
    title: 'Sambrani cups',
    text: 'Sambrani cups, loban and dhoop tikki for pooja and festivals. Always burn them on a heat-safe holder.',
    notes: [
      {
        question: 'What is sambrani?',
        answer:
          'Sambrani is an aromatic tree resin, usually benzoin, burned as incense in South Indian homes and temples. A sambrani cup presses it into a small cup that you light at the rim. Loban is another Indian name for resin incense.',
        link: { href: '/blog/sambrani-the-fragrance-of-tradition', label: 'Read more about sambrani' },
      },
    ],
  },
  Others: { title: 'Other pooja items', text: 'More for your pooja room.' },
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

export function collectionHref({ category, sub, q, sort }: CollectionQuery): string {
  const params = new URLSearchParams()
  if (category !== 'All') params.set('category', category)
  if (sub) params.set('sub', sub)
  if (q) params.set('q', q)
  if (sort !== 'featured') params.set('sort', sort)
  const qs = params.toString()
  return qs ? `/collection?${qs}` : '/collection'
}

function inCategory(p: AdminProduct, category: string): boolean {
  if (category === 'All') return true
  if (category === 'Best Sellers') return isProductBestSeller(p)
  return resolveParentCategory(p) === category || same(p.category || '', category)
}

function inSub(p: AdminProduct, category: string, sub: string): boolean {
  if (!sub) return true
  const own = resolveSubcategory(p)
  if (category === 'Agarbathis') {
    return matchesAgarbathisSubcategory({ name: p.name, subcategory: own, category: p.category }, sub)
  }
  return same(own, sub) || same(p.category || '', sub)
}

export interface CollectionResult extends CollectionQuery {
  products: ProductDetailsView[]
  /** Matches for the search text in every category. */
  matchesEverywhere: number
  categories: { key: string; label: string; count: number }[]
  subs: string[]
  title: string
  text: string
  /** Short answers shown below the products of a category. */
  notes: GuideNote[]
}

export function resolveCollection(
  catalog: AdminProduct[],
  params: { get(name: string): string | null },
): CollectionResult {
  const visible = sortCatalogProducts(catalog).filter(isProductVisible)
  const q = (params.get('q') ?? '').trim().slice(0, 80)
  const rawSort = params.get('sort') ?? ''
  const sort: SortKey = Object.hasOwn(SORTS, rawSort) ? (rawSort as SortKey) : 'featured'

  const categories = ['All', 'Best Sellers', ...MAIN_CATEGORIES]
    .map((key) => ({ key, label: GUIDE[key].title, count: visible.filter((p) => inCategory(p, key)).length }))
    .filter((c) => c.count > 0)

  // A category nobody uses (old link, typo) opens the full list, not a dead end.
  const wanted = normalizeCategoryParam(params.get('category') ?? '')
  const category =
    categories.find((c) => same(c.key, wanted))?.key ??
    visible.find((p) => same(p.category || '', wanted))?.category ??
    'All'
  const pool = visible.filter((p) => inCategory(p, category))

  const subs =
    category === 'Agarbathis'
      ? AGARBATHIS_SUBCATEGORIES.flatMap((s) => [s.label, ...(s.children ?? [])]).filter((s) =>
          pool.some((p) => inSub(p, category, s)),
        )
      : category === 'All' || category === 'Best Sellers'
        ? []
        : [...new Set(pool.map(resolveSubcategory))]
  const wantedSub = (params.get('sub') ?? '').trim()
  const sub =
    subs.find((s) => same(s, wantedSub)) ??
    (wantedSub && pool.some((p) => inSub(p, category, wantedSub)) ? wantedSub : '')

  const ranks = q ? new Map(searchCatalogProducts(visible, q, visible.length).map((r, i) => [r.id, i])) : null
  const products = pool
    .filter((p) => inSub(p, category, sub) && (!ranks || ranks.has(p.id)))
    .map((p) => resolveProductDetails(p))
  if (sort === 'price-asc') products.sort((a, b) => a.price - b.price)
  else if (sort === 'price-desc') products.sort((a, b) => b.price - a.price)
  else if (ranks) products.sort((a, b) => ranks.get(a.id)! - ranks.get(b.id)!)
  // Things people can buy now come first.
  products.sort((a, b) => Number(b.inStock) - Number(a.inStock))

  const guide = Object.hasOwn(GUIDE, category) ? GUIDE[category] : { title: category, text: '' }
  const subTitle = category === 'Agarbathis' ? `${sub} agarbathis` : sub
  return {
    category,
    sub,
    q,
    sort,
    products,
    matchesEverywhere: ranks?.size ?? 0,
    categories,
    subs: subs.length > 1 ? subs : [],
    title: q ? `Results for “${q}”` : sub ? subTitle : guide.title,
    text: q ? '' : guide.text,
    notes: q ? [] : (guide.notes ?? []),
  }
}
