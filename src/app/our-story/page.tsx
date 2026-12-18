import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft, ChevronsRight } from 'lucide-react'
import { ClientStateProvider } from '@/lib/client-state'
import { Navbar } from '@/components/Navbar'
import { PromoHero, type PromoHeroSlide } from '@/components/PromoHero'
import { Footer } from '@/components/Footer'

const STORY_HERO_SLIDES: PromoHeroSlide[] = [
  {
    badge: 'Shri Fragrance · Est. 1948',
    headline: 'A legacy of divine fragrance',
    subtext: 'Born of temples, reborn in your home · Handcrafted since 1948',
    highlights: ['Temple-Blessed Flowers', 'Charcoal-Free', 'Made in South India'],
    ctaLabel: 'Read Our Journey',
    ctaHref: '#story',
    images: [
      { src: '/images/products/champa-02-photoshoot.jpg', alt: 'Champa Divine Fragrance pack' },
      { src: '/images/products/chandana-raaja-02-photoshoot.jpg', alt: 'Chadhana Raajaa agarbathi pack' },
      { src: '/images/products/chandan-02-photoshoot.jpg', alt: 'Chandanmala pack' },
      { src: '/images/products/divine-fragrance-collections-02-photoshoot.jpg', alt: 'Divine Fragrance Collections box' },
    ],
  },
  {
    badge: 'Our Craft',
    headline: 'Fragrance rooted in tradition',
    subtext: 'Sacred recipes, patient handcrafting and South Indian botanical wisdom',
    highlights: ['Natural Flowers', 'Traditional Recipes', 'Skilled Artisans'],
    ctaLabel: 'Discover the Craft',
    ctaHref: '#story',
    images: [
      { src: '/images/products/jasmine-02-photoshoot.jpg', alt: 'Jasmine fragrance pack' },
      { src: '/images/products/sandal-02-photoshoot.jpg', alt: 'Sandal fragrance pack' },
      { src: '/images/products/rose-02-photoshoot.jpg', alt: 'Rose fragrance pack' },
      { src: '/images/products/lavender-02-photoshoot.jpg', alt: 'Lavender fragrance pack' },
    ],
  },
  {
    badge: 'From Our Family to Yours',
    headline: 'Bringing temple moments home',
    subtext: 'Creating a serene, fragrant space for prayer, celebration and everyday devotion',
    highlights: ['Mukthi', 'Bhakthi', 'Sakthi'],
    ctaLabel: 'Explore Our Collection',
    ctaHref: '/collection',
    images: [
      { src: '/images/products/mukthi-02-photoshoot.jpg', alt: 'Mukthi agarbathi pack' },
      { src: '/images/products/bhakthi.jpg', alt: 'Bhakthi agarbathi pack' },
      { src: '/images/products/sakthi-02-photoshoot.jpg', alt: 'Sakthi agarbathi pack' },
      { src: '/images/products/chandana-raaja-02-photoshoot.jpg', alt: 'Chandana Raaja agarbathi pack' },
    ],
  },
]

export default function OurStoryPage() {
  return (
    <ClientStateProvider>
      <div className="min-h-screen bg-[#FAF6EE] text-[#2D1410] flex flex-col">
        <Navbar />

        <main className="flex-1">
          {/* Nirmalaya-Inspired Editorial Hero */}
          <PromoHero
            slides={STORY_HERO_SLIDES}
            backLink={{ href: '/', label: 'Back to Home' }}
            ariaLabel="Our story hero"
          />

          {/* Story Content */}
          <article id="story" className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-14">
            {/* Section 1: Legacy Since 1948 */}
            <section className="rounded-2xl bg-white border border-[#E6DAC4] p-6 sm:p-10 shadow-xs space-y-5">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#5E121B]">
                A Legacy of Divine Fragrance Since 1948
              </h2>
              <div className="space-y-4 text-base text-[#2D1410]/90 leading-relaxed">
                <p>
                  Some fragrances are more than just a beautiful scent. They carry memories, express
                  devotion, and connect generations through tradition.
                </p>
                <p>
                  At Shri Fragrance, our journey began in 1948 with a simple belief: every prayer
                  deserves a fragrance that feels pure, meaningful, and divine.
                </p>
                <p>
                  Rooted in the sacred traditions of South India, we have dedicated generations to
                  creating fragrances that bring peace, positivity, and spiritual warmth into everyday
                  life.
                </p>
              </div>
            </section>

            {/* Section 2: Inspired by Tradition */}
            <section className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center rounded-2xl bg-[#F5EFE4] border border-[#E6DAC4] p-6 sm:p-10">
              <div className="md:col-span-7 space-y-4">
                <h2 className="text-2xl sm:text-3xl font-bold text-[#5E121B]">
                  Inspired by Tradition, Crafted with Devotion
                </h2>
                <div className="space-y-4 text-base text-[#2D1410]/90 leading-relaxed">
                  <p>
                    Our inspiration comes from the timeless fragrance traditions of South Indian
                    temples and homes.
                  </p>
                  <p>
                    From the soothing richness of Mysore sandalwood to the delicate aroma of Madurai
                    jasmine and the distinctive character of natural sacred resins, every fragrance
                    reflects our respect for nature and heritage.
                  </p>
                  <p>
                    We carefully craft our products in small batches, bringing together traditional
                    fragrance knowledge and thoughtful craftsmanship.
                  </p>
                </div>
              </div>
              <div className="md:col-span-5">
                <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E6DAC4] bg-white">
                  <Image
                    src="/images/about-bg.png"
                    alt="Mysore sandalwood, jasmine, and traditional South Indian fragrance craft"
                    width={640}
                    height={480}
                    placeholder="blur" blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA/AB//Z" className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </section>

            {/* Section 3: From Sacred Flowers */}
            <section className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center rounded-2xl bg-white border border-[#E6DAC4] p-6 sm:p-10 shadow-xs">
              <div className="md:col-span-5 order-2 md:order-1">
                <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E6DAC4] bg-[#FAF6EE]">
                  <Image
                    src="/images/hero-banner-sticks.jpg"
                    alt="Agarbathis crafted from sacred temple flowers"
                    width={640}
                    height={480}
                    placeholder="blur" blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA/AB//Z" className="w-full h-full object-cover"
                  />
                </div>
              </div>
              <div className="md:col-span-7 space-y-4 order-1 md:order-2">
                <h2 className="text-2xl sm:text-3xl font-bold text-[#5E121B]">
                  From Sacred Flowers to Divine Fragrance
                </h2>
                <div className="space-y-4 text-base text-[#2D1410]/90 leading-relaxed">
                  <p>
                    Nature gives us some of the most beautiful fragrances. We believe these gifts
                    deserve a meaningful second life.
                  </p>
                  <p>
                    Our journey also embraces the transformation of discarded temple flowers into
                    fragrant agarbathis. Through careful collection, processing, and fragrance-making,
                    we give these flowers a renewed purpose.
                  </p>
                  <p>
                    What once adorned places of worship becomes part of a new experience of devotion,
                    helping us celebrate sustainability while preserving tradition.
                  </p>
                </div>
              </div>
            </section>

            {/* Section 4: Three Generations */}
            <section className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center rounded-2xl bg-[#F5EFE4] border border-[#E6DAC4] p-6 sm:p-10">
              <div className="md:col-span-7 space-y-4">
                <h2 className="text-2xl sm:text-3xl font-bold text-[#5E121B]">
                  Three Generations. One Timeless Commitment.
                </h2>
                <div className="space-y-4 text-base text-[#2D1410]/90 leading-relaxed">
                  <p>
                    For generations, Shri Fragrance has remained committed to bringing authentic South
                    Indian fragrance traditions into homes and places of worship.
                  </p>
                  <p>
                    With trust built across generations and a heritage associated with more than 500
                    South Indian temples, our commitment continues to grow.
                  </p>
                  <p>
                    Every product represents our dedication to quality, tradition, and the timeless
                    connection between fragrance and faith.
                  </p>
                </div>
              </div>
              <div className="md:col-span-5">
                <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E6DAC4] bg-white">
                  <Image
                    src="/images/product6.png"
                    alt="Three generations of South Indian incense craftsmanship"
                    width={640}
                    height={480}
                    placeholder="blur" blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA/AB//Z" className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </section>

            {/* Section 5 & Closing Statement */}
            <section className="rounded-2xl bg-[#5E121B] text-[#FAF6EE] border border-[#D4A853]/40 p-8 sm:p-12 space-y-5 text-center">
              <h2 className="text-2xl sm:text-3xl font-bold text-white">
                More Than Fragrance. A Feeling of Devotion.
              </h2>
              <div className="max-w-3xl mx-auto space-y-4 text-base text-[#EFE2CE] leading-relaxed">
                <p>
                  Whether it is the calming aroma of agarbathis, the sacred presence of Sambrani, or
                  the warmth of traditional fragrance blends, we aim to make every moment special.
                </p>
                <p>
                  Our mission is to preserve the fragrance of our heritage while creating meaningful
                  experiences for generations to come.
                </p>
              </div>

              <div className="pt-4 border-t border-[#D4A853]/30 max-w-2xl mx-auto space-y-2">
                <p className="text-lg sm:text-xl font-bold text-[#E5C16C]">
                  Shri Fragrance – Divine fragrance for every moment.
                </p>
                <p className="text-sm sm:text-base text-[#FAF6EE]/90">
                  A tradition that continues. A fragrance that connects generations.
                </p>
              </div>

              <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full border border-[#FAF6EE]/50 text-[#FAF6EE] hover:bg-white/10 text-sm font-medium transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Home</span>
                </Link>
                <Link
                  href="/collection"
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#FAF6EE] text-[#5E121B] hover:bg-[#F0E3CC] text-sm font-semibold transition-colors"
                >
                  <span>Explore Our Collection</span>
                  <ChevronsRight className="w-4 h-4" />
                </Link>
              </div>
            </section>
          </article>
        </main>

        <Footer />
      </div>
    </ClientStateProvider>
  )
}
