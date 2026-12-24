import HomeClient from './HomeClient'
import { getPublishedHeroSafe } from '@/lib/hero'
import { createDefaultHeroConfig } from '@/lib/hero-shared'

// The homepage hero is managed in Admin → Hero Section Manager. Rendering the
// page dynamically means a published change is visible on the very next
// request without a rebuild or redeploy. `getPublishedHeroSafe` returns null
// only when MongoDB is unreachable, in which case the built-in defaults keep
// the storefront working.
export const dynamic = 'force-dynamic'
export const revalidate = 0

export default async function HomePage() {
  const published = await getPublishedHeroSafe()
  const hero = published ?? createDefaultHeroConfig()
  return <HomeClient hero={hero} />
}
