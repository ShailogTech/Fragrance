// What search engines and answer engines receive, checked on the raw HTML.
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { closeDb, db, product, visitor } from './helpers.mjs'

after(closeDb)
const SITE = 'https://shrifragrance.in'
const get = visitor()

const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
const attr = (html, tag, key, name, value) => {
  const el = html.match(new RegExp(`<${tag}[^>]*${key}="${name}"[^>]*>`))?.[0]
  const found = el?.match(new RegExp(`${value}="([^"]*)"`))?.[1]
  return found === undefined ? undefined : decode(found)
}
function read(html) {
  const graph = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)]
    .map((m) => JSON.parse(m[1]))
    .flatMap((doc) => (Array.isArray(doc) ? doc : (doc['@graph'] ?? [doc])))
  return {
    title: decode(html.match(/<title>(.*?)<\/title>/s)?.[1] ?? ''),
    description: attr(html, 'meta', 'name', 'description', 'content'),
    robots: attr(html, 'meta', 'name', 'robots', 'content'),
    canonical: attr(html, 'link', 'rel', 'canonical', 'href'),
    h1: [...html.matchAll(/<h1[\s>]/g)].length,
    graph,
    type: (name) => graph.find((node) => node['@type'] === name),
    // Without scripts: only what a crawler that runs no JavaScript can read.
    text: decode(html.replace(/<script.*?<\/script>|<style.*?<\/style>/gs, ' ').replace(/<!--.*?-->/gs, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' '),
  }
}
const urlsIn = (xml) => [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => decode(m[1]))

test('robots.txt points to the sitemap and closes private areas', async () => {
  const { data } = await get('GET', '/robots.txt')
  assert.match(data, new RegExp(`Sitemap: ${SITE}/sitemap.xml`))
  for (const path of ['/admin', '/api/']) assert.match(data, new RegExp(`Disallow: ${path}`))
})

test('every sitemap page is indexable, canonical, titled and has one main heading', async () => {
  await product({ name: 'Hidden sitemap product', visible: false })
  const { data: xml } = await get('GET', '/sitemap.xml')
  const urls = urlsIn(xml)
  assert.ok(urls.length > 40, `only ${urls.length} URLs`)
  assert.equal(new Set(urls).size, urls.length, 'duplicate URLs')
  assert.doesNotMatch(xml, /&(?!amp;)/)

  const problems = []
  const titles = new Map()
  const queue = [...urls]
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let url; (url = queue.shift()); ) {
        const res = await get('GET', url.slice(SITE.length) || '/')
        const page = res.status === 200 ? read(res.data) : null
        const check = (ok, what) => ok || problems.push(`${url}: ${what}`)
        check(page, `status ${res.status}`)
        if (!page) continue
        check(page.canonical?.replace(/\/$/, '') === url.replace(/\/$/, ''), `canonical ${page.canonical}`)
        check(!/noindex/.test(page.robots ?? ''), 'noindex')
        check(page.h1 === 1, `${page.h1} h1`)
        check((page.description ?? '').length >= 50, `description "${page.description}"`)
        check(!titles.has(page.title), `same title as ${titles.get(page.title)}: ${page.title}`)
        titles.set(page.title, url)
      }
    }),
  )
  assert.deepEqual(problems, [])
})

test('private pages are not indexed', async () => {
  for (const path of ['/login', '/signup', '/wishlist', '/cart', '/checkout', '/collection?q=rose']) {
    assert.match(read((await get('GET', path)).data).robots ?? '', /noindex/, path)
  }
})

test('product pages state exactly what is for sale, and no rating nobody gave', async () => {
  const page = read((await get('GET', '/products/11')).data)
  const stored = await db.collection('products').findOne({ _id: 11 })
  const item = page.type('Product')
  assert.equal(item.name, stored.name)
  assert.equal(item.offers.priceCurrency, 'INR')
  assert.equal(`₹${item.offers.price}`, stored.price)
  assert.equal(item.offers.availability, 'https://schema.org/InStock')
  assert.equal(item.aggregateRating, undefined)
  assert.equal(item.review, undefined)
  assert.ok(page.text.includes(stored.price), 'price is in the HTML')
  assert.deepEqual(page.type('BreadcrumbList').itemListElement.map((c) => c.position), [1, 2, 3])

  const soldOut = await product({ stock: 0 })
  await new Promise((r) => setTimeout(r, 15_500)) // the catalog is cached for 15 s
  assert.equal(read((await get('GET', `/products/${soldOut}`)).data).type('Product').offers.availability, 'https://schema.org/OutOfStock')
})

test('questions in the structured data are the ones on the page', async () => {
  const page = read((await get('GET', '/faq')).data)
  const questions = page.type('FAQPage').mainEntity
  assert.ok(questions.length >= 8)
  for (const q of questions) {
    assert.ok(page.text.includes(q.name), q.name)
    assert.ok(page.text.includes(q.acceptedAnswer.text), q.acceptedAnswer.text)
  }
})

test('the home page names the company, and articles invent no dates', async () => {
  const home = read((await get('GET', '/')).data)
  assert.equal(home.type('Organization').url, `${SITE}/`)
  assert.ok(home.type('WebSite'))
  const article = read((await get('GET', '/blog/sambrani-the-fragrance-of-tradition')).data).type('BlogPosting')
  assert.ok(article.headline)
  assert.equal(article.datePublished, undefined)
})

test('links on public pages lead somewhere', async () => {
  const seen = new Set()
  for (const path of ['/', '/collection', '/products/8', '/faq', '/blog', '/gifts', '/our-story', '/carbon-free', '/blog/sambrani-the-fragrance-of-tradition']) {
    const { data } = await get('GET', path)
    for (const [, href] of data.matchAll(/<a[^>]*\shref="(\/[^"#]*)/g)) seen.add(decode(href))
  }
  const broken = []
  for (const href of seen) {
    const { status } = await get('GET', href)
    if (status >= 400) broken.push(`${href}: ${status}`)
  }
  assert.deepEqual(broken, [])
})

test('llms.txt lists products and prices from the catalog', async () => {
  const { data, status } = await get('GET', '/llms.txt')
  assert.equal(status, 200)
  assert.match(data, /^# Shri Fragrance/)
  assert.match(data, /products\/11\): Agarbathis, ₹20/)
})
