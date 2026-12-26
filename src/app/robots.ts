import type { MetadataRoute } from 'next'
import { absoluteUrl } from '@/lib/seo'

// One rule for everyone, including AI crawlers such as GPTBot, ClaudeBot and
// PerplexityBot. Account pages stay crawlable so that their noindex is seen.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/analytics', '/api/', '/invoice/'] },
    sitemap: absoluteUrl('/sitemap.xml'),
  }
}
