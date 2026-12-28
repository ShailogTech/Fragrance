import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { registerHooks } from 'node:module'

// The production bundler resolves extensionless local imports, whereas the
// Node test runtime needs the Typescript filename to load the same pure module.
const hooks = registerHooks({ resolve(specifier, context, next) {
  if (specifier === './catalog-data' && context.parentURL?.endsWith('/product-gallery.ts')) return next('./catalog-data.ts', context)
  return next(specifier, context)
} })
const { getProductGallery, genuineGalleryPhotos } = await import('../src/lib/product-gallery.ts')
const { BRAND_LOGO_URL } = await import('../src/lib/catalog-data.ts')
hooks.deregister()
const cases = [[1,'Javathu','javathu'],[2,'Jasmine','jasmine'],[4,'Lavender','lavender'],[5,'Screw Pine','thalampoo'],[6,'Rose','rose'],[7,'Sandal','sandal']]
const product = ([id,name,slug]) => ({id,name,image:`/images/products/${slug}-02-photoshoot.jpg`,images:[`/images/products/${slug}-02-photoshoot.jpg`]})

test('verified products receive four distinct gallery views, genuine photos only in schema', async () => {
  for (const row of cases) {
    const p=product(row), entries=getProductGallery(p)
    assert.equal(entries.length,4)
    assert.equal(entries[0].src,p.image)
    assert.equal(entries[1].kind,'photo')
    assert.match(entries[1].src,row[2]==='thalampoo'?/-front\.webp$/:/-back\.webp$/)
    assert.equal(entries[2].kind,'detail')
    assert.equal(entries[3].kind,'mood')
    assert.equal(entries[3].pack,p.image)
    assert.deepEqual(genuineGalleryPhotos(p),[p.image,entries[1].src])
    for(const e of entries) assert.ok((await readFile(new URL(`../public${e.src}`,import.meta.url))).length>0)
  }
})

test('no legacy ID, changed merchant name or changed pack may borrow a photo', ()=>{
  const p=product(cases[0]);
  assert.equal(getProductGallery({...p,name:'Different product'}).length,1)
  assert.equal(getProductGallery({...p,id:55}).length,1)
  const changed={...p,image:'/new-pack.webp',images:['/new-pack.webp']}
  assert.deepEqual(genuineGalleryPhotos(changed),['/new-pack.webp'])
  assert.equal(getProductGallery(changed).length,1)
})

test('unverified products show illustrations, not claimed as pack photos', async()=>{
  for(const [id,name] of [[8,'Sacred Resin'],[999,'Complete Pooja Collection'],[1000,'SPECIAL FLORAL']]) {
    const p={id,name,image:BRAND_LOGO_URL,images:[BRAND_LOGO_URL]}
    const items=getProductGallery(p)
    assert.equal(items.length,4)
    assert.equal(items[0].kind,'placeholder')
    assert.ok(items.slice(1).every(e=>e.kind==='illustration' && !e.pack))
    assert.deepEqual(genuineGalleryPhotos(p),[])
    for(const e of items) assert.ok((await readFile(new URL(`../public${e.src}`,import.meta.url))).length>0)
  }
  const gift={id:1001,name:'gift',image:'data:image/jpeg;base64,AAAA',images:['data:image/jpeg;base64,AAAA']}
  assert.deepEqual(genuineGalleryPhotos(gift),gift.images)
  assert.equal(getProductGallery(gift).length,4)
})
