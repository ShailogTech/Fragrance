'use client'

import Link from 'next/link'
import { ArrowLeft, Flower2, Flame, Sparkles, HeartHandshake } from 'lucide-react'
import { Navbar } from '@/components/Navbar'
import { Footer } from '@/components/Footer'
import { ClientStateProvider } from '@/lib/client-state'

export default function CarbonFreePage() {
  return (
    <ClientStateProvider>
      <div className="min-h-screen flex flex-col bg-[#FAF6EE] text-[#2D1410]">
        <Navbar />

        <main className="flex-1">
          <section className="bg-[#5E121B] text-[#FAF6EE] border-b border-[#D4A853]/35">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-4">
              <Link
                href="/collection"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E5C16C] hover:text-[#FAF6EE] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Collection</span>
              </Link>

              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#E5C16C]">
                <Sparkles className="w-4 h-4 text-[#D4A853]" />
                <span>Clean Devotional Craftsmanship Since 1948</span>
              </p>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">
                Charcoal-Free &amp; Carbon-Free Crafting
              </h1>

              <p className="text-sm sm:text-base text-[#FAF6EE]/85 max-w-3xl leading-relaxed">
                At Shri Fragrance, every prayer deserves a fragrance that feels pure, calming, and
                gentle on your home environment. Our incense blends are formulated without harsh
                charcoal accelerants, honoring South Indian temple traditions since 1948.
              </p>
            </div>
          </section>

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
