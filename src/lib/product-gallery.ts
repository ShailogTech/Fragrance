// Supplemental gallery sources are matched by exact current SKU identity.
// No new product metadata or inventory is written to MongoDB. Original camera
// files are in the supplied 2026-12-16 photoshoot ZIP; artwork is illustrative.
import { BRAND_LOGO_URL, type ProductDetailsView } from './catalog-data'

export type GalleryItem = {
  key: string
  src: string
  label: string
  kind: 'photo' | 'detail' | 'mood' | 'illustration' | 'placeholder'
  pack?: string
}

const GALLERY = '/images/gallery/'
const approved = [
  { id: 1, name: 'Javathu', slug: 'javathu', front: 4667, back: 4668 },
  { id: 2, name: 'Jasmine', slug: 'jasmine', front: 4677, back: 4678 },
  { id: 4, name: 'Lavender', slug: 'lavender', front: 4663, back: 4664 },
  { id: 5, name: 'Screw Pine', slug: 'thalampoo', front: 4679 },
  { id: 6, name: 'Rose', slug: 'rose', front: 4671, back: 4672 },
  { id: 7, name: 'Sandal', slug: 'sandal', front: 4680, back: 4681 },
]
const illustrative = [
  { id: 8, name: 'Sacred Resin', slug: 'sacred-resin', art: 'ritual-woman' },
  { id: 999, name: 'Complete Pooja Collection', slug: 'complete-pooja-collection', art: 'ritual-woman' },
  { id: 1000, name: 'SPECIAL FLORAL', slug: 'special-floral', art: 'maker' },
  { id: 1001, name: 'gift', slug: 'gift', art: 'gift-ritual' },
]

/** Gallery display may contain illustrated mood imagery, but schema and
 * primary catalog listings continue to use only genuine product photos. */
export function getProductGallery(product: Pick<ProductDetailsView, 'id' | 'name' | 'image' | 'images'>): GalleryItem[] {
  const entries: GalleryItem[] = product.images.map((src, i) => ({
    key: `catalog-${i}`, src,
    label: src === BRAND_LOGO_URL ? 'Product pack photo pending' : i === 0 ? 'Current product photo' : `Product photo ${i + 1}`,
    kind: src === BRAND_LOGO_URL ? 'placeholder' : 'photo',
  }))
  const identity = (a: { id: number; name: string }) => a.id === product.id && a.name === product.name
  const known = approved.find(identity)
  // Check the live primary path too; do not attach archived angles to a changed
  // pack or a repurposed legacy product ID.
  if (known && product.image === `/images/products/${known.slug}-02-photoshoot.jpg`) {
    const front = `${GALLERY}${known.slug}-front.webp`
    const alt = known.back ? `${GALLERY}${known.slug}-back.webp` : front
    if (!entries.some(p => p.src === alt)) entries.push({ key: 'archive-angle', src: alt, label: known.back ? 'Original pack — reverse side' : 'Original pack — front view', kind: 'photo' })
    entries.push({ key: 'pack-detail', src: front, label: 'Packaging detail (cropped view of original photo)', kind: 'detail' })
    entries.push({ key: 'scent-mood', src: `${GALLERY}${known.slug}-mood.webp`, pack: product.image, label: 'Scent-inspired illustration with actual pack photo', kind: 'mood' })
  } else {
    const concept = illustrative.find(identity)
    if (concept) {
      entries.push({ key: 'scent-mood', src: `${GALLERY}${concept.slug}-mood.webp`, label: 'Illustrative atmosphere — not a product photo', kind: 'illustration' })
      entries.push({ key: 'ritual-art', src: `/images/bloom-v3/${concept.art}.jpg`, label: 'Brand ritual illustration — not actual product contents', kind: 'illustration' })
      // Give a second design context without representing it as an additional
      // pack photograph. The product image remains pending/unchanged.
      const alternate = concept.art === 'gift-ritual' ? 'maker' : 'gift-ritual'
      entries.push({ key: 'brand-story', src: `/images/bloom-v3/${alternate}.jpg`, label: 'Shri brand story illustration — not actual product contents', kind: 'illustration' })
    }
  }
  return entries
}

export function genuineGalleryPhotos(product: Pick<ProductDetailsView, 'id' | 'name' | 'image' | 'images'>): string[] {
  return [...new Set(getProductGallery(product).filter(item => item.kind === 'photo').map(item => item.src))]
}
