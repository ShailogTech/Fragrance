// Gallery artwork is professionally styled from the exact verified package
// reference. Original phone photos are private reference-only, never served.
import { BRAND_LOGO_URL, type ProductDetailsView } from './catalog-data'
import responsiveVariants from './product-variants.json' with { type: 'json' }

export type GalleryItem = {
  key: string
  src: string
  label: string
  kind: 'photo' | 'studio' | 'mood' | 'illustration' | 'placeholder'
  pack?: string
}
const GALLERY='/images/gallery/'
const generated=[
  {id:1,name:'Javathu',slug:'javathu'}, {id:2,name:'Jasmine',slug:'jasmine'},
  {id:4,name:'Lavender',slug:'lavender'}, {id:5,name:'Screw Pine',slug:'thalampoo'},
  {id:6,name:'Rose',slug:'rose'}, {id:7,name:'Sandal',slug:'sandal'},
  {name:'CHAMPA Divine Fragrance',slug:'champa'}, {name:'SAMBARANI Divine Fragrance',slug:'sambarani'},
  {name:'CHADHANA RAAJAA Agarbathi',slug:'chandana-raaja'}, {name:'Raja Parimala Champa',slug:'raja-parimala-champa'},
  {name:'Sugandha Divya - gandha',slug:'divya-gandha'}, {name:'CHANDANMALA',slug:'chandan'},
  {name:'Sakthi',slug:'sakthi'}, {name:'Mukthi',slug:'mukthi'},
  {name:'Divine Fragrance Collections',slug:'divine-fragrance-collections'},
]
const illustrative=[
  {id:8,name:'Sacred Resin',slug:'sacred-resin',art:'ritual-woman'},
  {id:999,name:'Complete Pooja Collection',slug:'complete-pooja-collection',art:'ritual-woman'},
  {id:1000,name:'SPECIAL FLORAL',slug:'special-floral',art:'maker'},
  {id:1001,name:'gift',slug:'gift',art:'gift-ritual'},
]
const studioPaths=(slug:string)=>[1,2,3,4].map(i=>`${GALLERY}${slug}-studio-${i}.webp`)
type GalleryProduct=Pick<ProductDetailsView,'id'|'name'|'image'|'images'>
const exactStudio=(product:GalleryProduct)=>generated.find(row=> (!('id'in row)||row.id===product.id)&&row.name===product.name&&product.image===`/images/products/${row.slug}-02-photoshoot.jpg`)
const isApprovedAvailable=(src:string)=>Object.hasOwn(responsiveVariants,src)

/** New artwork is displayed only if all four approved assets have immutable
 * responsive variants. Never fall back to a raw reference or wrong SKU. */
export function getProductGallery(product:GalleryProduct):GalleryItem[]{
 const entries:GalleryItem[]=product.images.filter(src=>!/^\/images\/gallery\/[^/]+-(?:front|back)\.webp$/i.test(src)).map((src,i)=>({key:`catalog-${i}`,src,label:src===BRAND_LOGO_URL?'Product pack photo pending':i===0?'Current product photo':`Product photo ${i+1}`,kind:src===BRAND_LOGO_URL?'placeholder':'photo'}))
 const known=exactStudio(product)
 if(known){
   const views=studioPaths(known.slug)
   if(views.every(isApprovedAvailable))return views.map((src,i)=>({key:`studio-${i+1}`,src,label:`Studio illustration — ${['front view','three-quarter view','diagonal view','macro detail'][i]} (generated from actual package reference)`,kind:'studio'}))
   // During local staging the previous approved studio primary stays usable.
   // The release gate verifies every photographed SKU has all four views.
   const mood=`${GALLERY}${known.slug}-mood.webp`
   if(isApprovedAvailable(mood))entries.push({key:'scent-mood',src:mood,pack:product.image,label:'Scent-inspired illustration with actual pack photo',kind:'mood'})
 }else{
   const concept=illustrative.find(row=>row.id===product.id&&row.name===product.name)
   if(concept){
     entries.push({key:'scent-mood',src:`${GALLERY}${concept.slug}-mood.webp`,label:'Illustrative atmosphere — not a product photo',kind:'illustration'})
     entries.push({key:'ritual-art',src:`/images/bloom-v3/${concept.art}.jpg`,label:'Brand ritual illustration — not actual product contents',kind:'illustration'})
     entries.push({key:'brand-story',src:`/images/bloom-v3/${concept.art==='gift-ritual'?'maker':'gift-ritual'}.jpg`,label:'Shri brand story illustration — not actual product contents',kind:'illustration'})
   }
 }
 return entries.length?entries:[{key:'placeholder',src:BRAND_LOGO_URL,label:'Product pack photo pending',kind:'placeholder'}]
}
/** Structured product metadata is sourced from the existing approved merchant
 * image, not creative angles or illustrative scenes. */
export function genuineGalleryPhotos(product:GalleryProduct):string[]{return [...new Set(product.images.filter(src=>src!==BRAND_LOGO_URL&&!src.startsWith('/images/gallery/')))]}
