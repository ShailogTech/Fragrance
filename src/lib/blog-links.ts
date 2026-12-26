// Where a journal story leads in the shop. Categories rather than products, so
// a link never ends at something that was removed.

const collection = (category: string, sub?: string) =>
  `/collection?${new URLSearchParams({ category, ...(sub ? { sub } : {}) })}`

const SAMBRANI = { href: collection('Sambrani Cups'), label: 'See sambrani cups and loban' }
const FLORAL = { href: collection('Agarbathis', 'Floral'), label: 'See floral agarbathis' }
const SANDAL = { href: collection('Agarbathis', 'Sandal'), label: 'See sandal agarbathis' }
const AGARBATHIS = { href: collection('Agarbathis'), label: 'See all agarbathis' }

const LINKS: Record<string, { href: string; label: string }> = {
  'sambrani-the-fragrance-of-tradition': SAMBRANI,
  'the-spiritual-significance-of-dhoop-and-sambrani': SAMBRANI,
  'kungiliya-nayanar-a-life-dedicated-to-fragrant-worship': SAMBRANI,
  'jasmine-the-fragrance-of-south-indian-tradition': FLORAL,
  'rose-the-flower-of-love-beauty-and-devotion': FLORAL,
  'the-sacred-significance-of-flowers-in-indian-worship': FLORAL,
  'sandalwood-a-timeless-symbol-of-serenity': SANDAL,
  'agarbathi-a-tradition-that-connects-generations': AGARBATHIS,
  'the-role-of-incense-in-daily-prayer': AGARBATHIS,
  'fragrance-across-indian-festivals': { href: collection('Combos'), label: 'See combo packs' },
}

export const shopLinkFor = (slug: string) => LINKS[slug] ?? { href: '/collection', label: 'Explore the collection' }
