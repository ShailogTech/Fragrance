import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft, ChevronsRight } from 'lucide-react'
import { ClientStateProvider } from '@/lib/client-state'
import { Navbar } from '@/components/Navbar'
import { PromoHero, type PromoHeroSlide } from '@/components/PromoHero'
import { Footer } from '@/components/Footer'

const STORY_HERO_SLIDES: PromoHeroSlide[] = [
  {
    badge: 'Our Belief',
    headline: 'Rooted in devotion. Inspired by nature.',
    subtext: 'Thoughtful fragrances honouring tradition and the connection between people and nature.',
    highlights: ['Devotion', 'Tradition', 'Nature'],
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
    badge: 'A Purposeful Beginning',
    headline: 'Giving temple flowers a new purpose',
    subtext: 'Bringing devotion and sustainability together through thoughtful innovation.',
    highlights: ['Temple Flowers', 'A Renewed Purpose', 'Thoughtful Innovation'],
    ctaLabel: 'Discover Our Purpose',
    ctaHref: '#story',
    images: [
      { src: '/images/products/jasmine-02-photoshoot.jpg', alt: 'Jasmine fragrance pack' },
      { src: '/images/products/sandal-02-photoshoot.jpg', alt: 'Sandal fragrance pack' },
      { src: '/images/products/rose-02-photoshoot.jpg', alt: 'Rose fragrance pack' },
      { src: '/images/products/lavender-02-photoshoot.jpg', alt: 'Lavender fragrance pack' },
    ],
  },
  {
    badge: 'Our Promise',
    headline: 'Tradition with a purpose',
    subtext: 'Quality, devotion and more responsible use of the resources nature provides.',
    highlights: ['Quality', 'Devotion', 'Sustainability'],
    ctaLabel: 'Read Our Promise',
    ctaHref: '#story',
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
            {/* Section 1: Rooted in devotion and nature */}
            <section className="rounded-2xl bg-white border border-[#E6DAC4] p-6 sm:p-10 shadow-xs space-y-5">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#5E121B]">
                Rooted in Devotion. Inspired by Nature.
              </h2>
              <div className="space-y-4 text-base text-[#2D1410]/90 leading-relaxed">
                <p>
                  At SHRI, we believe that fragrance is more than just a pleasant aroma; it is an expression of devotion, tradition and the beautiful connection between people and nature.
                </p>
                <p>
                  Inspired by the rich spiritual heritage of South India, SHRI was envisioned to bring the essence of traditional worship into everyday life.
                </p>
                <p>
                  Our journey began with a simple yet meaningful thought: can the flowers offered with devotion at temples be given a new purpose?
                </p>
                <p>
                  This thought became the foundation of our commitment to creating thoughtful, sustainable fragrance products that honour tradition while embracing responsible resource utilisation.
                </p>
              </div>
            </section>

            {/* Section 2: Giving temple flowers a new purpose */}
            <section className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center rounded-2xl bg-[#F5EFE4] border border-[#E6DAC4] p-6 sm:p-10">
              <div className="md:col-span-7 space-y-4">
                <h2 className="text-2xl sm:text-3xl font-bold text-[#5E121B]">
                  Giving Temple Flowers a New Purpose
                </h2>
                <div className="space-y-4 text-base text-[#2D1410]/90 leading-relaxed">
                  <p>
                    Every day, countless flowers are offered at temples as a symbol of faith and gratitude. Once their ceremonial purpose is fulfilled, many of these flowers are discarded.
                  </p>
                  <p>
                    At SHRI, we see an opportunity to transform these floral offerings into something meaningful. Through dedicated research and product development, we work towards giving these flowers a renewed purpose by incorporating them into fragrant agarbathis and other pooja essentials.
                  </p>
                  <p>
                    This initiative brings together the values of devotion and sustainability, demonstrating how traditional practices and thoughtful innovation can work hand in hand.
                  </p>
                </div>
              </div>
              <div className="md:col-span-5">
                <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E6DAC4] bg-white">
                  <Image
                    src="/images/about-bg.png"
                    alt="South Indian devotional traditions inspire SHRI fragrances and connect people with nature"
                    width={640}
                    height={480}
                    placeholder="blur" blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA/AB//Z" className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </section>

            {/* Section 3: Crafted with care and inspired by tradition */}
            <section className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center rounded-2xl bg-white border border-[#E6DAC4] p-6 sm:p-10 shadow-xs">
              <div className="md:col-span-5 order-2 md:order-1">
                <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E6DAC4] bg-[#FAF6EE]">
                  <Image
                    src="/images/hero-banner-sticks.jpg"
                    alt="SHRI fragrance products inspired by devotional traditions"
                    width={640}
                    height={480}
                    placeholder="blur" blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA/AB//Z" className="w-full h-full object-cover"
                  />
                </div>
              </div>
              <div className="md:col-span-7 space-y-4 order-1 md:order-2">
                <h2 className="text-2xl sm:text-3xl font-bold text-[#5E121B]">
                  Crafted with Care, Inspired by Tradition
                </h2>
                <div className="space-y-4 text-base text-[#2D1410]/90 leading-relaxed">
                  <p>
                    Our product range reflects our respect for the rituals and fragrance traditions of Indian households.
                  </p>
                  <p>
                    From temple-flower-based agarbathis to cup sambrani and thoughtfully developed fragrance collections, every product is created with attention to quality and the devotional experience.
                  </p>
                  <p>
                    Inspired by familiar floral and traditional aromas such as jasmine, rose, sandalwood and lavender, SHRI seeks to make everyday prayer and special occasions more meaningful.
                  </p>
                  <p>
                    We strive to offer products that complement the sacred atmosphere of homes and places of worship, while remaining mindful of the resources that nature provides.
                  </p>
                </div>
              </div>
            </section>

            {/* Section 4: Our journey and mentorship */}
            <section className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center rounded-2xl bg-[#F5EFE4] border border-[#E6DAC4] p-6 sm:p-10">
              <div className="md:col-span-7 space-y-4">
                <h2 className="text-2xl sm:text-3xl font-bold text-[#5E121B]">
                  A Journey of Purpose and Mentorship
                </h2>
                <div className="space-y-4 text-base text-[#2D1410]/90 leading-relaxed">
                  <p>
                    SHRI is the flagship consumer brand of Arudhra Creations Private Limited, a women-led enterprise established in 2025 by G. C. Saranya, with the support of her husband, Dr. M. E. Paramasivam.
                  </p>
                  <p>
                    The initiative has been shaped by the encouragement and guidance of Sri C. Valliappa, Chairman of The Sona Group and Brand Ambassador of SHRI. His mentorship has been instrumental in nurturing the vision behind the venture.
                  </p>
                  <p>
                    The encouragement of Sona Incubation Foundation has further supported our entrepreneurial journey, helping us develop our ideas into products with a purpose.
                  </p>
                </div>
              </div>
              <div className="md:col-span-5">
                <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E6DAC4] bg-white">
                  <Image
                    src="/images/product6.png"
                    alt="SHRI devotional fragrance collection"
                    width={640}
                    height={480}
                    placeholder="blur" blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA/AB//Z" className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </section>

            {/* Section 5: Our promise */}
            <section className="rounded-2xl bg-[#5E121B] text-[#FAF6EE] border border-[#D4A853]/40 p-8 sm:p-12 space-y-5 text-center">
              <h2 className="text-2xl sm:text-3xl font-bold text-white">
                Our Promise: Tradition with a Purpose
              </h2>
              <div className="max-w-3xl mx-auto space-y-4 text-base text-[#EFE2CE] leading-relaxed">
                <p>
                  At SHRI, our vision extends beyond creating fragrances. We aspire to build a brand that celebrates India&apos;s devotional traditions while encouraging more responsible ways of using natural resources.
                </p>
                <p>
                  We believe that meaningful innovation can emerge from the simplest of ideas, especially when guided by a sense of purpose.
                </p>
                <p>
                  As we continue to develop our products and reach more households, our commitment remains rooted in quality, devotion and sustainability.
                </p>
                <p>
                  Every fragrance we create carries a thought close to our hearts: what is offered with devotion deserves respect, and even after its first purpose is fulfilled, it can have a beautiful new beginning.
                </p>
              </div>

              <div className="pt-4 border-t border-[#D4A853]/30 max-w-2xl mx-auto space-y-2">
                <p className="text-lg sm:text-xl font-bold text-[#E5C16C]">
                  SHRI – Divine Fragrance for Every Moment.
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
