'use client'

import Link from 'next/link'
import { Flower2, Flame, Sparkles, HeartHandshake } from 'lucide-react'
import { Navbar } from '@/components/Navbar'
import { PromoHero, type PromoHeroSlide } from '@/components/PromoHero'
import { Footer } from '@/components/Footer'
import { ClientStateProvider } from '@/lib/client-state'

const CARBON_FREE_HERO_SLIDES: PromoHeroSlide[] = [
  {
    badge: 'Charcoal-Free & Carbon-Free',
    headline: 'Pure fragrance, gentler on your home',
    subtext: 'Handcrafted without harsh charcoal accelerants since 1948',
    highlights: ['Low-Smoke Burn', 'Temple-Blessed Flowers', 'CSIR-Inspired Purity'],
    ctaLabel: 'Explore Collection',
    ctaHref: '/collection',
    images: [
      { src: '/images/products/jasmine-02-photoshoot.jpg', alt: 'Jasmine Divine Fragrance pack' },
      { src: '/images/products/sandal-02-photoshoot.jpg', alt: 'Sandal Divine Fragrance pack' },
      { src: '/images/products/lavender-02-photoshoot.jpg', alt: 'Lavender Divine Fragrance pack' },
      { src: '/images/products/rose-02-photoshoot.jpg', alt: 'Rose Divine Fragrance pack' },
    ],
  },
  {
    badge: 'Cleaner Temple Rituals',
    headline: 'A softer glow for sacred moments',
    subtext: 'Thoughtfully made fragrances for fresher rooms and peaceful worship',
    highlights: ['Reduced Smoke', 'Natural Aroma', 'Home-Friendly'],
    ctaLabel: 'Shop Agarbathis',
    ctaHref: '/collection?category=Agarbathis',
    images: [
      { src: '/images/products/champa-02-photoshoot.jpg', alt: 'Champa agarbathi pack' },
      { src: '/images/products/chandana-raaja-02-photoshoot.jpg', alt: 'Chandana Raaja pack' },
      { src: '/images/products/mukthi-02-photoshoot.jpg', alt: 'Mukthi agarbathi pack' },
      { src: '/images/products/sakthi-02-photoshoot.jpg', alt: 'Sakthi agarbathi pack' },
    ],
  },
  {
    badge: 'Conscious Craftsmanship',
    headline: 'Tradition with a cleaner burn',
    subtext: 'Sacred South Indian fragrance crafted for mindful homes and daily rituals',
    highlights: ['Charcoal-Free', 'Temple-Blessed Flowers', 'Made with Care'],
    ctaLabel: 'Explore Sambrani Cups',
    ctaHref: '/collection?category=Sambrani+Cups',
    images: [
      { src: '/images/products/chandan-02-photoshoot.jpg', alt: 'Chandan sambrani cup' },
      { src: '/images/products/turmeric-cup.jpg', alt: 'Turmeric sambrani cup' },
      { src: '/images/products/chandanmala-cup.jpg', alt: 'Chandanmala cup' },
      { src: '/images/products/sambarani-02-photoshoot.jpg', alt: 'Sambarani pack' },
    ],
  },
]

export default function CarbonFreePage() {
  return (
    <ClientStateProvider>
      <div className="min-h-screen flex flex-col bg-[#FAF6EE] text-[#2D1410]">
        <Navbar />

        <main className="flex-1">
          <PromoHero
            slides={CARBON_FREE_HERO_SLIDES}
            backLink={{ href: '/collection', label: 'Back to Collection' }}
            ariaLabel="Carbon-free craftsmanship hero"
          />

          <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <article className="rounded-2xl bg-white border border-[#E6DAC4] p-6 shadow-sm space-y-3">
                <div className="w-11 h-11 rounded-xl bg-[#FAF6EE] border border-[#D4A853]/45 flex items-center justify-center text-[#5E121B]">
                  <Flame className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#5E121B]">Low-Smoke, Charcoal-Free Burn</h2>
                <p className="text-sm text-[#4B2E1E] leading-relaxed">
                  Our agarbathis are crafted with a charcoal-free formulation designed for a clean,
                  low-smoke burn suited for daily indoor prayers, meditation, and living spaces.
                </p>
              </article>

              <article className="rounded-2xl bg-white border border-[#E6DAC4] p-6 shadow-sm space-y-3">
                <div className="w-11 h-11 rounded-xl bg-[#FAF6EE] border border-[#D4A853]/45 flex items-center justify-center text-[#5E121B]">
                  <Flower2 className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#5E121B]">Sacred Temple Flowers Reborn</h2>
                <p className="text-sm text-[#4B2E1E] leading-relaxed">
                  Our journey embraces giving discarded temple flowers a meaningful second life
                  through careful collection, processing, and traditional fragrance-making.
                </p>
              </article>

              <article className="rounded-2xl bg-white border border-[#E6DAC4] p-6 shadow-sm space-y-3">
                <div className="w-11 h-11 rounded-xl bg-[#FAF6EE] border border-[#D4A853]/45 flex items-center justify-center text-[#5E121B]">
                  <HeartHandshake className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#5E121B]">Small-Batch Heritage</h2>
                <p className="text-sm text-[#4B2E1E] leading-relaxed">
                  We craft our products in small batches using traditional fragrance knowledge,
                  natural sacred resins, Mysore sandalwood notes, and botanical extracts.
                </p>
              </article>
            </div>

            <div className="rounded-2xl bg-[#F4EBDC] border border-[#D9C7A8] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-[#5E121B]">
                  Explore Our Sacred Fragrance Collection
                </h2>
                <p className="text-sm text-[#5A3A1E]">
                  Discover handcrafted agarbathis, sambrani cups, and customizable gift hampers.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/collection"
                  className="px-5 py-2.5 rounded-xl bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] text-xs sm:text-sm font-semibold transition-colors"
                >
                  Shop Collection
                </Link>
                <Link
                  href="/our-story"
                  className="px-5 py-2.5 rounded-xl bg-white border border-[#C9B391] hover:border-[#5E121B] text-[#5E121B] text-xs sm:text-sm font-semibold transition-colors"
                >
                  Read Our Story
                </Link>
              </div>
            </div>
          </section>
        </main>

        <Footer />
      </div>
    </ClientStateProvider>
  )
}
