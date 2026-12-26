import type { Metadata } from 'next'
import HomeClient from './HomeClient'
import { getPublishedHeroSafe } from '@/lib/hero'
import { createDefaultHeroConfig } from '@/lib/hero-shared'
import { JsonLd } from '@/components/JsonLd'
import { organizationLd, websiteLd } from '@/lib/seo'
import { loadCatalogForPage } from '@/lib/storefront'

// The homepage hero is managed in Admin → Hero Section Manager. Rendering the
// page dynamically means a published change is visible on the very next
// request without a rebuild or redeploy. `getPublishedHeroSafe` returns null
// only when MongoDB is unreachable, in which case the built-in defaults keep
// the storefront working.
export const dynamic = 'force-dynamic'
export const revalidate = 0

export const metadata: Metadata = { alternates: { canonical: '/' } }

export default async function HomePage() {
  const [published, catalog] = await Promise.all([getPublishedHeroSafe(), loadCatalogForPage()])
  const hero = published ?? createDefaultHeroConfig()
  return (
    <>
      <JsonLd graph={[organizationLd, websiteLd]} />
      <HomeClient hero={hero} catalog={catalog} />
    </>
  )
}
