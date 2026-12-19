import type { Metadata } from 'next'
import { BlogIndex } from '@/components/BlogIndex'
import { Footer } from '@/components/Footer'
import { Navbar } from '@/components/Navbar'
import { ClientStateProvider } from '@/lib/client-state'

export const metadata: Metadata = {
  title: 'The SHRI Journal',
  description:
    'Explore stories on Indian devotional traditions, fragrance, temple flowers and the rituals that bring meaning to everyday life.',
  alternates: { canonical: 'https://shrifragrance.in/blog' },
  openGraph: {
    title: 'The SHRI Journal | Shri Fragrance',
    description:
      'Thoughtful reads on the rituals, flowers and familiar aromas that make everyday devotion feel special.',
    url: 'https://shrifragrance.in/blog',
    type: 'website',
  },
}

export default function BlogPage() {
  return (
    <ClientStateProvider>
      <div className="flex min-h-screen flex-col bg-[#FAF6EE]">
        <Navbar />
        <div className="flex-1">
          <BlogIndex />
        </div>
        <Footer />
      </div>
    </ClientStateProvider>
  )
}
