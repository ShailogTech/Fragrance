// Site identity for metadata, sitemap and structured data. Every fact here is
// also visible on the site (footer, Our story); change both together.
//
// Structured data only repeats what a page shows. Never add ratings, reviews,
// dates or prices that the page itself does not have.

/** The one public address of the store. Canonical URLs always use it. */
export const SITE_URL = 'https://shrifragrance.in'
export const SITE_NAME = 'Shri Fragrance'
const ORGANIZATION_ID = `${SITE_URL}/#organization`

export const absoluteUrl = (path: string) => new URL(path, SITE_URL).href

export const organizationLd = {
  '@type': 'Organization',
  '@id': ORGANIZATION_ID,
  name: SITE_NAME,
  alternateName: 'SHRI',
  legalName: 'Arudhra Creations Private Limited',
  url: absoluteUrl('/'),
  logo: absoluteUrl('/icon-512x512.png'),
  foundingDate: '2025',
  founder: { '@type': 'Person', name: 'G. C. Saranya' },
  email: 'info@shrifragrance.com',
  telephone: '+91 90803 21831',
  address: {
    '@type': 'PostalAddress',
    streetAddress:
      '2nd Floor, Sona Incubation Foundation, Valliappa University Block, Sona College of Technology Campus',
    addressLocality: 'Salem',
    addressRegion: 'Tamil Nadu',
    postalCode: '636005',
    addressCountry: 'IN',
  },
}

export const websiteLd = {
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  name: SITE_NAME,
  url: absoluteUrl('/'),
  inLanguage: 'en-IN',
  publisher: { '@id': ORGANIZATION_ID },
}

export const organizationRef = { '@id': ORGANIZATION_ID, '@type': 'Organization', name: SITE_NAME }

export function breadcrumbLd(crumbs: { name: string; path: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  }
}
