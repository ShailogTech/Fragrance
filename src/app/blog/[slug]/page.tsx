import type { Metadata } from 'next'
import Image from 'next/image'
import Link from '@/components/ShopLink'
import { ArrowLeft, ArrowRight, BookOpen, Sparkles } from 'lucide-react'
import { notFound } from 'next/navigation'
import { Footer } from '@/components/Footer'
import { Navbar } from '@/components/Navbar'
import { ClientStateProvider } from '@/lib/client-state'
import { BLOG_POSTS, getBlogPost } from '@/lib/blog-data'
import { JsonLd } from '@/components/JsonLd'
import { shopLinkFor } from '@/lib/blog-links'
import { absoluteUrl, breadcrumbLd, organizationRef } from '@/lib/seo'
import { loadCatalogForPage } from '@/lib/storefront'

// Text is fixed; the menu lists products, so refresh it now and then.
export const revalidate = 60

function readingTime(paragraphs: string[]) {
  const words = paragraphs.join(' ').trim().split(/\s+/).length
  return `${Math.max(2, Math.ceil(words / 190))} min read`
}

export function generateStaticParams() {
  return BLOG_POSTS.map((post) => ({ slug: post.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const post = getBlogPost(slug)
  if (!post) return { title: 'Story not found' }

  return {
    title: post.title,
    description: post.summary,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      title: `${post.title} | The SHRI Journal`,
      description: post.summary,
      url: `/blog/${post.slug}`,
      type: 'article',
      images: [{ url: post.image, alt: post.imageAlt }],
    },
  }
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const post = getBlogPost(slug)
  if (!post) notFound()

  const shopLink = shopLinkFor(post.slug)
  const relatedPosts = BLOG_POSTS.filter(
    (candidate) => candidate.slug !== post.slug && candidate.category === post.category,
  ).slice(0, 3)

  return (
    <ClientStateProvider initialCatalog={await loadCatalogForPage()}>
      <JsonLd
        graph={[
          {
            // No dates: the journal does not record when a story was published.
            '@type': 'BlogPosting',
            headline: post.title,
            description: post.summary,
            articleSection: post.category,
            image: absoluteUrl(post.image),
            url: absoluteUrl(`/blog/${post.slug}`),
            mainEntityOfPage: absoluteUrl(`/blog/${post.slug}`),
            inLanguage: 'en-IN',
            author: organizationRef,
            publisher: organizationRef,
          },
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: 'Journal', path: '/blog' },
            { name: post.title, path: `/blog/${post.slug}` },
          ]),
        ]}
      />
      <div className="flex min-h-screen flex-col bg-[#FAF6EE] text-[#2D1410]">
        <Navbar />
        <main className="flex-1">
          <div className="mx-auto max-w-7xl px-4 pb-14 pt-5 sm:px-6 sm:pb-20 sm:pt-8 lg:px-8">
            <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 text-xs font-medium text-[#6B4A35] sm:mb-7 sm:text-sm">
              <Link href="/" className="inline-flex min-h-6 items-center transition hover:text-[#5E121B]">Home</Link>
              <span aria-hidden="true">/</span>
              <Link href="/blog" className="inline-flex min-h-6 items-center transition hover:text-[#5E121B]">Journal</Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page" className="max-w-[55vw] truncate text-[#5E121B]">{post.title}</span>
            </nav>

            <header className="relative isolate flex min-h-[320px] items-end overflow-hidden rounded-[1.75rem] bg-[#4B0F1A] sm:min-h-[420px]">
              <Image
                src={post.image}
                alt={post.imageAlt}
                fill
                preload
                sizes="(max-width: 768px) 100vw, 1280px"
                className="-z-20 object-cover"
              />
              <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#2D0A10]/95 via-[#351016]/60 to-[#351016]/10" />
              <div className="w-full px-6 pb-8 pt-24 sm:px-10 sm:pb-12 lg:px-14 lg:pb-14">
                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#E5C16C]/45 bg-[#2D0A10]/45 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-[#F2D99A] backdrop-blur sm:text-xs">
                  <Sparkles className="h-3.5 w-3.5" /> {post.category}
                </div>
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#F2D99A]">The SHRI Journal</p>
                <h1 className="max-w-4xl font-serif text-3xl font-semibold leading-tight tracking-tight text-[#FFF9EE] sm:text-5xl lg:text-6xl">{post.title}</h1>
                <p className="mt-4 max-w-2xl text-sm leading-7 text-white/85 sm:text-lg sm:leading-8">{post.subtitle}</p>
                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-white/75 sm:text-sm">
                  <span>SHRI Fragrance</span><span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5" />{readingTime(post.content)}</span>
                </div>
              </div>
            </header>

            <div className="mx-auto mt-8 grid max-w-6xl grid-cols-1 gap-10 lg:mt-12 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-16">
              <article className="min-w-0">
                <p className="mb-8 border-l-[3px] border-[#B88A3B] pl-5 font-serif text-xl leading-relaxed text-[#5E121B] sm:text-2xl sm:leading-relaxed">{post.summary}</p>
                <div className="space-y-6 text-[15px] leading-8 text-[#4F453B] sm:text-base sm:leading-[2.05]">
                  {post.content.map((paragraph, index) => (
                    <p key={`${post.slug}-${index}`}>{paragraph}</p>
                  ))}
                </div>

                <div className="mt-10 rounded-2xl border border-[#DCCBAD] bg-[#F4EBDC] p-6 sm:mt-14 sm:p-8">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#805520]">Continue your journey</p>
                  <h2 className="mt-2 font-serif text-2xl font-semibold text-[#4B0F1A]">Bring a little devotion into your day.</h2>
                  <p className="mt-2 text-sm leading-6 text-[#705C4A]">Explore fragrances inspired by familiar rituals and the traditions we hold close.</p>
                  <Link href={shopLink.href} className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#5E121B] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#450B12]">
                    {shopLink.label} <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </article>

              <aside className="space-y-6 lg:sticky lg:top-32 lg:self-start">
                <div className="rounded-2xl border border-[#E6DAC4] bg-white p-5 sm:p-6">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#805520]">From the journal</p>
                  <h2 className="mt-2 font-serif text-xl font-semibold text-[#4B0F1A]">More stories to explore</h2>
                  <div className="mt-4 divide-y divide-[#EEE4D4]">
                    {(relatedPosts.length ? relatedPosts : BLOG_POSTS.filter((candidate) => candidate.slug !== post.slug).slice(0, 3)).map((related) => (
                      <Link key={related.slug} href={`/blog/${related.slug}`} className="group block py-4 first:pt-0 last:pb-0">
                        <span className="text-xs font-bold uppercase tracking-[0.15em] text-[#805520]">{related.category}</span>
                        <span className="mt-1 block font-serif text-base font-semibold leading-snug text-[#4B0F1A] transition group-hover:text-[#805520]">{related.title}</span>
                        <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#6D5140]">Read story <ArrowRight className="h-3 w-3 transition group-hover:translate-x-1" /></span>
                      </Link>
                    ))}
                  </div>
                </div>
                <Link href="/blog" className="inline-flex items-center gap-2 rounded-full border border-[#CDBB9D] bg-white/70 px-4 py-2.5 text-sm font-semibold text-[#5E121B] transition hover:border-[#9A6B2E] hover:bg-white">
                  <ArrowLeft className="h-4 w-4" /> All journal stories
                </Link>
              </aside>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    </ClientStateProvider>
  )
}
