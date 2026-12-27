import Image from 'next/image'
import Link from '@/components/ShopLink'

interface PageHeroProps {
  title: string
  text: string
  cta: { href: string; label: string }
}

/** One still picture, one message. The page's first image, and nothing else to download. */
export function PageHero({ title, text, cta }: PageHeroProps) {
  return (
    <section className="relative isolate overflow-hidden bg-[#3D0D14]">
      <Image
        src="/images/shri-hero-poster.jpg"
        alt=""
        fill
        preload
        sizes="100vw"
        className="-z-20 object-cover object-[35%_center]"
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#3D0D14] via-[#3D0D14]/85 to-[#3D0D14]/35" />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-20 lg:px-8">
        <h1
          className="max-w-2xl text-balance text-3xl font-semibold leading-tight text-[#FFF9EE] sm:text-5xl"
          style={{ fontFamily: 'var(--font-playfair), Georgia, serif' }}
        >
          {title}
        </h1>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-[#F8EEDD] sm:text-lg">{text}</p>
        <Link
          href={cta.href}
          className="mt-6 inline-flex h-12 items-center rounded-lg bg-[#E5C16C] px-6 text-[15px] font-semibold text-[#3D0D14] transition-colors hover:bg-[#F2D589] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {cta.label}
        </Link>
      </div>
    </section>
  )
}
