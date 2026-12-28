'use client'

import { useMemo, useState } from 'react'
import Image from 'next/image'
import Link from '@/components/ShopLink'
import { ArrowUpRight } from 'lucide-react'
import { Navbar } from '@/components/Navbar'
import { Footer } from '@/components/Footer'
import { ProductImage } from '@/components/ProductImage'
import { ProductCard } from '@/app/collection/_components/ProductCard'
import { BagBar, BottomBarSpacer } from '@/app/collection/_components/BagProgress'
import { BloomJourney } from '@/components/BloomJourney'
import {
  isProductVisible, isProductOnHomepage, resolveProductDetails, searchCatalogProducts,
  sortCatalogProducts, type AdminProduct,
} from '@/lib/catalog-data'
import { ClientStateProvider, useClientState } from '@/lib/client-state'
import { DELIVERY_NOTE } from '@/lib/delivery'
import { createDefaultHeroConfig, heroConfigsEqual, heroSlidesToPromo, type HeroConfig } from '@/lib/hero-shared'
import { PromoHero } from '@/components/PromoHero'

const jasminePhoto = '/images/products/jasmine-02-photoshoot.jpg'
const categories = [
  { title: 'Agarbathis', caption: 'Floral & everyday notes', photo: jasminePhoto, href: '/collection?category=Agarbathis' },
  { title: 'Sambrani & resins', caption: 'Traditional fragrance', photo: '/images/products/sambarani-02-photoshoot.jpg', href: '/collection?category=Sambrani+Cups' },
  { title: 'Combos & gifting', caption: 'Share the ritual', photo: '/images/products/divine-fragrance-collections-02-photoshoot.jpg', href: '/collection?category=Combos' },
] as const
const rituals = [
  ['01','Choose your note','Floral, warm or traditionally resinous.'],
  ['02','Light with care','Use a heat-safe holder in a ventilated room.'],
  ['03','Make it yours','Morning pooja, a quiet evening or gifting.'],
] as const

function HomeContent({ hero }: { hero: HeroConfig }) {
  const { catalogProducts: raw, catalogReady, searchQuery, setSearchQuery, cartCount } = useClientState()
  const [category,setCategory] = useState('All products')
  const [sort,setSort] = useState('default')
  const catalog = useMemo(()=>catalogReady ? sortCatalogProducts(raw).filter(isProductVisible) : [],[raw,catalogReady])
  const jasmine = useMemo(()=>catalog.find(p=>p.name.toLowerCase().trim()==='jasmine' || p.name.toLowerCase().trim()==='jasmine divine fragrance'),[catalog])
  const featured = jasmine ? resolveProductDetails(jasmine) : null
  const actualCategories=useMemo(()=>['All products',...Array.from(new Set(catalog.map(p=>p.category).filter(Boolean)))],[catalog])
  const products = useMemo(()=>{
    const q=searchQuery.trim()
    const ids = q ? new Set(searchCatalogProducts(catalog,q,500).map(p=>p.id)) : null
    return catalog.filter(p=>(category==='All products'||p.category===category)&&(!ids||ids.has(p.id)))
      .sort((a,b)=>{
        if(sort==='low'||sort==='high')return (sort==='low'?1:-1)*(resolveProductDetails(a).price-resolveProductDetails(b).price)
        return Number(isProductOnHomepage(b,catalog.indexOf(b)))-Number(isProductOnHomepage(a,catalog.indexOf(a)))
      }).map((p,i)=>resolveProductDetails(p,i))
  },[catalog,searchQuery,category,sort])
  // Keep explicit admin-managed promotions available, without reintroducing
  // the obsolete default promotional carousel in the approved redesign.
  const customPromo = hero.visible && !heroConfigsEqual(hero,createDefaultHeroConfig()) && heroSlidesToPromo(hero.slides).length > 0

  return (
    <>
      <Navbar/>
      <main className="shri-bloom-home">
        <section className="bloom-hero" id="home">
          <div className="bloom-hero-content">
            <p className="bloom-eyebrow">Scents for meaningful moments</p>
            <h1>A little ritual,<br/><em>a lot of calm.</em></h1>
            <p className="bloom-intro">Bring a sense of occasion to everyday pooja, evenings at home and thoughtful gifting. Discover the fragrances of Shri, rooted in the rituals of South India.</p>
            <Link className="bloom-cta" href="/collection">Find your fragrance <ArrowUpRight aria-hidden="true" size={20}/></Link>
            <p className="bloom-hero-meta">Incense sticks · Sambrani cups · Gift collections</p>
          </div>
          <div className="bloom-hero-stage">
            <div className="bloom-arch-outline"/>
            <div className="bloom-arch"><ProductImage src={jasminePhoto} alt="Shri Jasmine Divine Fragrance incense pack" sizes="(max-width: 768px) 90vw, 49vw" priority/></div>
            <div className="bloom-photo-note" aria-hidden="true"><span>✷</span>Your daily<br/>ritual</div>
            {featured ? (
              <div className="bloom-quick-card"><p className="bloom-eyebrow">Featured fragrance</p>
                <div className="bloom-quick-row"><h2>{featured.name}</h2><b>₹{featured.price.toLocaleString('en-IN')}</b></div>
                <Link href={`/products/${featured.id}`}>Explore product <ArrowUpRight aria-hidden="true" size={16}/></Link>
              </div>
            ) : <div className="bloom-quick-card"><p className="bloom-eyebrow">Jasmine in bloom</p><Link href="/collection">Explore the collection <ArrowUpRight aria-hidden="true" size={16}/></Link></div>}
          </div>
          <svg className="bloom-hero-smoke" viewBox="0 0 800 800" preserveAspectRatio="none" aria-hidden="true"><path className="bloom-smoke-shadow" d="M612 800 C700 711 520 630 618 540 S770 380 624 291 S522 127 650 10"/><path d="M612 800 C700 711 520 630 618 540 S770 380 624 291 S522 127 650 10"/><path transform="translate(15 0)" d="M612 800 C700 711 520 630 618 540 S770 380 624 291 S522 127 650 10"/></svg>
          <svg className="bloom-botanical" viewBox="0 0 300 300" aria-hidden="true"><g stroke="currentColor" strokeWidth="2" fill="none"><path d="M150 285 Q173 200 154 80"/><path d="M155 220 Q48 216 59 142 Q127 149 155 220M159 174 Q233 164 240 90 Q177 99 159 174M156 120 Q74 118 72 47 Q145 58 156 120"/><g transform="translate(154 64)"><ellipse rx="19" ry="44"/><ellipse rx="19" ry="44" transform="rotate(60)"/><ellipse rx="19" ry="44" transform="rotate(120)"/><circle r="11"/></g></g></svg>
          <div className="bloom-hero-bottom"><span>01 / The opening note</span><span>Scroll to discover ↓</span></div>
        </section>

        <div className="bloom-ticker" aria-label="Jasmine blossoms, morning pooja, sandalwood warmth, quiet evenings and thoughtful gifts">
          <div aria-hidden="true">{['Jasmine blossoms','Morning pooja','Sandalwood warmth','Quiet evenings','A thoughtful gift'].map(t=><span key={t}>{t}<i>✷</i></span>)}</div>
        </div>
        <section className="bloom-early-shop" aria-label="Shop by collection">
          <div><p className="bloom-eyebrow">Discover the shop</p><h2>Find your ritual.</h2></div>
          {categories.map(c=><Link key={c.title} href={c.href} className="bloom-category"><span className="bloom-category-image"><ProductImage src={c.photo} alt="" sizes="120px"/></span><span><strong>{c.title}</strong><small>{c.caption}</small></span></Link>)}
        </section>
        <BloomJourney/>

        <section className="bloom-ritual" id="ritual">
          <div className="bloom-ritual-art">
            <div className="bloom-portrait"><Image src="/images/bloom-v3/ritual-woman.jpg" width={1024} height={1024} sizes="(max-width: 768px) 88vw, 45vw" alt="Original editorial illustration of a woman enjoying her morning incense ritual"/></div>
            <span className="bloom-portrait-label">Illustrated moments · No. 01</span><span className="bloom-portrait-round"><b>01</b>THE<br/>DAILY PAUSE</span>
          </div>
          <div className="bloom-ritual-copy">
            <p className="bloom-eyebrow">The beauty of everyday</p><h2>Make space for <em>the little things.</em></h2>
            <p>In a busy day, a familiar fragrance can mark a moment that belongs to you. Pick a scent, light it carefully, and savour the occasion.</p>
            <ol className="bloom-ritual-steps">{rituals.map(([num,title,desc])=><li key={num}><span>{num}</span><div><h3>{title}</h3><p>{desc}</p></div><span aria-hidden="true">✷</span></li>)}</ol>
            <Link href="/our-story" className="bloom-text-link">Our story <ArrowUpRight aria-hidden="true" size={17}/></Link>
          </div>
        </section>
        <section className="bloom-shop" id="products">
          <div className="bloom-shop-top"><div><p className="bloom-eyebrow">The fragrance counter</p><h2>Find your <em>favourite.</em></h2></div>
            <div className="bloom-counter-note"><Image src="/images/bloom-v3/maker.jpg" alt="Editorial illustration of an incense arranger" width={96} height={96}/><p>Discover familiar notes: floral, resinous and the scents you love to share.</p></div>
          </div>
          <div className="bloom-catalog-controls">
            <div className="bloom-filters" aria-label="Filter fragrances">{actualCategories.map(item=><button key={item} type="button" aria-pressed={category===item} onClick={()=>setCategory(item)}>{item}</button>)}</div>
            <div className="bloom-catalog-tools"><input type="search" aria-label="Search fragrances" placeholder="Search fragrances..." value={searchQuery} onChange={e=>setSearchQuery(e.target.value)}/><select aria-label="Sort products" value={sort} onChange={e=>setSort(e.target.value)}><option value="default">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></div>
          </div>
          {!catalogReady ? <p role="status" className="bloom-empty">Loading the live collection. <Link href="/collection">Open the shop</Link></p> : <>
            <p className="bloom-product-count" role="status">{products.length} {products.length===1?'product':'products'}</p>
            <div className="bloom-card-grid">{products.map(p=><ProductCard key={p.id} product={p} headingLevel="h3"/>)}</div>
            {!products.length && <p className="bloom-empty">No matching fragrances. <button type="button" className="bloom-text-link" onClick={()=>{setCategory('All products');setSearchQuery('')}}>Clear filters</button></p>}
          </>}
          <div className="bloom-shop-note"><p>{DELIVERY_NOTE}<br/>No minimum order · Prepaid only.</p><Link className="bloom-text-link" href="/collection">View all products <ArrowUpRight size={17} aria-hidden="true"/></Link></div>
        </section>
        <section className="bloom-gift" id="gifts">
          <div className="bloom-gift-copy"><p className="bloom-eyebrow">More than a purchase</p><h2>A gift of <em>fragrance.</em><br/>A little piece of home.</h2><p>For festivals, housewarmings and visits to people you love. A familiar scent, a beautiful pack, a thoughtful gesture.</p><Link className="bloom-cta" href="/gifts">Explore gifting <ArrowUpRight aria-hidden="true" size={20}/></Link></div>
          <div className="bloom-gift-art"><div className="bloom-gift-maker"><Image src="/images/bloom-v3/gift-ritual.jpg" alt="Original illustration of a thoughtful gift exchange" width={1024} height={1024} sizes="(max-width: 768px) 80vw, 40vw"/></div><div className="bloom-gift-pack"><div className="relative aspect-square"><ProductImage src="/images/products/divine-fragrance-collections-02-photoshoot.jpg" alt="Shri Divine Fragrance Collections gift box" sizes="(max-width: 768px) 44vw, 220px"/></div><small>Divine Fragrance Collections</small></div></div>
        </section>
        {customPromo && <PromoHero id="store-promotions" slides={heroSlidesToPromo(hero.slides)} hero={hero} ariaLabel="Current store promotions"/>}
      </main>
      <Footer/>
      <BagBar/>
      {cartCount>0 && <BottomBarSpacer/>}
    </>
  )
}
export default function HomeClient({ hero, catalog }: { hero: HeroConfig; catalog?: AdminProduct[] }) {
  return <ClientStateProvider initialCatalog={catalog}><HomeContent hero={hero}/></ClientStateProvider>
}
