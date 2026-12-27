'use client'

import Image from 'next/image'
import Link from '@/components/ShopLink'
import { useMemo, useState } from 'react'
import { ArrowRight, ArrowUpRight, BookOpen, Search, Sparkles } from 'lucide-react'
import { BLOG_CATEGORIES, BLOG_POSTS } from '@/lib/blog-data'
import { FoundersJourneyAudioPlayer } from '@/components/FoundersJourneyAudioPlayer'

function readingTime(paragraphs: string[]) {
  const words = paragraphs.join(' ').trim().split(/\s+/).length
  return `${Math.max(2, Math.ceil(words / 190))} min read`
}

export function BlogIndex() {
  const [activeCategory, setActiveCategory] = useState('All')
  const [query, setQuery] = useState('')

  const filteredPosts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    return BLOG_POSTS.filter((post) => {
      const matchesCategory = activeCategory === 'All' || post.category === activeCategory
      const matchesQuery = !normalizedQuery ||
        `${post.title} ${post.subtitle} ${post.summary} ${post.category}`.toLowerCase().includes(normalizedQuery)
      return matchesCategory && matchesQuery
    })
  }, [activeCategory, query])

  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#2D1410]">
      <main>
        <section className="mx-auto max-w-[1440px] px-4 pb-8 pt-5 sm:px-6 sm:pt-8 lg:px-10 lg:pb-12">
          <div className="relative isolate min-h-[340px] overflow-hidden rounded-[1.75rem] bg-[#4B0F1A] shadow-[0_24px_70px_-38px_rgba(54,16,19,0.7)] sm:min-h-[400px] lg:min-h-[440px]">
            <Image
              src="/images/hero-banner-sticks.jpg"
              alt="Shri Fragrance agarbathi collection with flowers and a traditional incense holder"
              fill
              preload
              sizes="(max-width: 768px) 100vw, 1440px"
              className="-z-20 object-cover object-[22%_center]"
            />
            <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#3D0D14]/95 via-[#4B0F1A]/85 to-[#4B0F1A]/25" />
            <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_22%_10%,rgba(212,168,83,0.24),transparent_38%)]" />
            <div className="relative flex min-h-[340px] max-w-3xl flex-col justify-center px-6 py-12 sm:min-h-[400px] sm:px-10 lg:min-h-[440px] lg:px-16">
              <div className="mb-6 inline-flex w-fit items-center gap-2 rounded-full border border-[#E5C16C]/45 bg-[#2D0A10]/40 px-4 py-2 text-xs font-semibold uppercase tracking-[0.23em] text-[#F2D99A] sm:text-xs">
                <Sparkles className="h-3.5 w-3.5" />
                <span>SHRI Journal · Stories of devotion</span>
              </div>
              <h1 className="max-w-2xl font-serif text-4xl font-medium leading-[1.08] tracking-[-0.035em] text-[#FFF9EE] sm:text-5xl lg:text-7xl">
                Fragrance, <span className="italic text-[#E8C77F]">tradition</span> &amp; the moments between.
              </h1>
              <p className="mt-5 max-w-xl text-sm leading-7 text-[#F8EEDD]/85 sm:text-base sm:leading-8">
                Thoughtful reads on the rituals, flowers and familiar aromas that make everyday devotion feel special.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href="#journal-articles"
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-[#E5C16C] px-6 text-sm font-semibold text-[#3D0D14] transition hover:bg-[#F1D990] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Explore the journal <ArrowRight className="h-4 w-4" />
                </a>
                <span className="inline-flex items-center gap-2 px-2 text-xs font-medium text-[#FFF9EE]/75 sm:text-sm">
                  <BookOpen className="h-4 w-4 text-[#E5C16C]" />
                  {BLOG_POSTS.length} stories to discover
                </span>
              </div>
            </div>
            <div className="absolute bottom-5 right-6 hidden items-center gap-2 rounded-full border border-white/20 bg-[#2D0A10]/45 px-4 py-2 text-xs font-medium tracking-wide text-white/85 backdrop-blur-md md:inline-flex lg:bottom-8 lg:right-8">
              <span className="h-1.5 w-1.5 rounded-full bg-[#E5C16C]" />
              Rooted in devotion. Inspired by nature.
            </div>
          </div>
        </section>

        <FoundersJourneyAudioPlayer />

        <section id="journal-articles" className="mx-auto max-w-[1440px] scroll-mt-32 px-4 pb-16 sm:px-6 sm:pb-20 lg:px-10 lg:pb-24">
          <div className="mb-7 flex flex-col gap-5 border-b border-[#DCCBAD] pb-6 sm:mb-9 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.24em] text-[#805520] sm:text-xs">The journal</p>
              <h2 className="font-serif text-3xl font-semibold tracking-tight text-[#4B0F1A] sm:text-4xl">Stories worth slowing down for</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-[#705C4A]">Explore the cultural roots and everyday rituals behind India’s devotional fragrances.</p>
            </div>
            <label className="relative block w-full sm:max-w-[300px]">
              <span className="sr-only">Search journal articles</span>
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B4A35]" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search stories"
                className="h-12 w-full rounded-full border border-[#8A6A3B] bg-white pl-11 pr-4 text-base text-[#3D1D17] sm:text-sm outline-none transition placeholder:text-[#6B4A35] focus:border-[#9A6B2E] focus:ring-2 focus:ring-[#5E121B]"
              />
            </label>
          </div>

          <div className="mb-8 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Filter journal by topic">
            {BLOG_CATEGORIES.map((category) => {
              const selected = activeCategory === category
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setActiveCategory(category)}
                  aria-pressed={selected}
                  className={`shrink-0 min-h-11 rounded-full border px-4 text-sm font-semibold transition sm:text-sm ${selected ? 'border-[#5E121B] bg-[#5E121B] text-[#FFF9EE] shadow-sm' : 'border-[#DCCBAD] bg-white/75 text-[#5E121B] hover:border-[#B88A3B] hover:bg-white'}`}
                >
                  {category}
                </button>
              )
            })}
          </div>

          <p role="status" className="sr-only">
            {filteredPosts.length} {filteredPosts.length === 1 ? 'story' : 'stories'}
          </p>
          {filteredPosts.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 lg:gap-7">
              {filteredPosts.map((post, index) => (
                <article
                  key={post.slug}
                  className={`group flex h-full flex-col overflow-hidden rounded-2xl border border-[#E6DAC4] bg-white shadow-[0_8px_24px_-20px_rgba(75,15,26,0.6)] transition duration-300 hover:border-[#C7A66A] hover:shadow-[0_20px_40px_-24px_rgba(75,15,26,0.35)] ${index === 0 && activeCategory === 'All' && !query ? 'sm:col-span-2 sm:grid sm:grid-cols-2 lg:col-span-2' : ''}`}
                >
                  <Link href={`/blog/${post.slug}`} tabIndex={-1} aria-hidden="true" className={`relative block overflow-hidden bg-[#F0E7D7] ${index === 0 && activeCategory === 'All' && !query ? 'aspect-[4/3] sm:aspect-auto sm:min-h-[360px]' : 'aspect-[16/10]'}`}>
                    <Image
                      src={post.image}
                      alt=""
                      fill
                      sizes={index === 0 && activeCategory === 'All' && !query ? '(max-width: 640px) 100vw, 50vw' : '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw'}
                      className="object-cover "
                    />
                    <span className="absolute left-4 top-4 rounded-full border border-white/70 bg-[#FBF7F0]/95 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#5E121B] shadow-sm backdrop-blur-sm">
                      {post.category}
                    </span>
                  </Link>
                  <div className="flex flex-1 flex-col p-5 sm:p-6">
                    <div className="mb-3 flex items-center gap-2 text-xs font-medium text-[#6B4A35]">
                      <span>SHRI Journal</span><span aria-hidden="true">·</span><span>{readingTime(post.content)}</span>
                    </div>
                    <h3 className="font-serif text-xl font-semibold leading-snug text-[#4B0F1A] sm:text-2xl">
                      <Link href={`/blog/${post.slug}`} className="rounded-sm outline-none transition hover:text-[#805520] focus-visible:ring-2 focus-visible:ring-[#B88A3B]">
                        {post.title}
                      </Link>
                    </h3>
                    <p className="mt-2 text-sm font-medium leading-6 text-[#705C4A]">{post.subtitle}</p>
                    <p className="mt-3 line-clamp-3 text-sm leading-6 text-[#6D6256]">{post.summary}</p>
                    <Link
                      href={`/blog/${post.slug}`}
                      className="mt-auto inline-flex w-fit items-center gap-2 pt-5 text-sm font-semibold text-[#5E121B] transition hover:gap-3 hover:text-[#805520]"
                    >
                      Read the story<span className="sr-only">: {post.title}</span> <ArrowUpRight className="h-4 w-4" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#CDBB9D] bg-white/65 px-6 py-16 text-center">
              <p className="font-serif text-2xl font-semibold text-[#4B0F1A]">No stories found</p>
              <p className="mt-2 text-sm text-[#705C4A]">Try another search or choose a different topic.</p>
              <button type="button" onClick={() => { setQuery(''); setActiveCategory('All') }} className="mt-5 rounded-full bg-[#5E121B] px-5 min-h-11 text-sm font-semibold text-white transition hover:bg-[#450B12]">Reset filters</button>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
