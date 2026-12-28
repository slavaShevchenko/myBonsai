import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Window } from 'happy-dom'
import { request } from './request.mjs'
import { site } from '../cms.mjs'

const window = new Window({ settings: {
  disableJavaScriptEvaluation: true, disableJavaScriptFileLoading: true,
  disableCSSFileLoading: true,
} })
const styles = 'bunjin-gi chokkan fukinagashi han-kengai hokidachi ishizuki kabudachi kengai moyogi neagari shakkan sharimiki sokan yose-ue'.split(' ')
const slugs = ['cedrus', 'cedrus-g2Jj', 'taxus-baccata', 'juniper-blue-alps', 'juniper-media-pfitzeriana-aurea', 'pinus', 'larix', 'oak', 'maple']
const pages = ['/', '/bonsai', '/articles', '/services', '/gallery', '/contacts']
const paths = [...pages, ...styles.map(s => '/bonsai/style/' + s), ...slugs.map(s => '/bonsai/' + s),
  ...Array.from({ length: 11 }, (_, i) => '/articles/guide-' + (i + 1))]

async function body(path) {
  const response = await request(path)
  assert.equal(response.status, 200, path)
  return response.text()
}

async function page(path) {
  // happy-dom обрывает разбор некоторых встроенных блоков CSS.
  const html = (await body(path)).replace(/<style[^>]*>[\s\S]*?<\/style>/g, '')
  const doc = new window.DOMParser().parseFromString(html, 'text/html')
  const all = selector => [...doc.querySelectorAll(selector)]
  const one = selector => {
    const nodes = all(selector)
    assert.equal(nodes.length, 1, path + ' ' + selector)
    return nodes[0]
  }
  const schemas = all('script[type="application/ld+json"]').map(s => JSON.parse(s.textContent))
  const schema = type => {
    const matches = schemas.filter(s => s['@type'] === type)
    assert.equal(matches.length, 1, type)
    return matches[0]
  }
  return { one, all, schema, schemas, doc }
}

for (const path of paths) {
  test('SSR head ' + path, async () => {
    const { one, schema } = await page(path)
    assert.match(one('title').textContent, /^[^]+ \| My Bonsai$/)
    assert.equal(one('title').textContent.split('| My Bonsai').length, 2)
    assert.equal(one('link[rel=canonical]').getAttribute('href'), site + path)
    assert.equal(one('meta[property="og:url"]').content, site + path)
    for (const selector of ['name="description"', 'name="twitter:card"', 'property="og:image"']) {
      assert.ok(one('meta[' + selector + ']').content)
    }
    if (path !== '/') {
      const crumbs = schema('BreadcrumbList').itemListElement
      assert.equal(crumbs.at(-1).name, one('.breadcrumb__current').textContent.trim())
      assert.equal(crumbs[0].item, site + '/')
    }
    if (path.startsWith('/bonsai/style/')) {
      assert.equal(one('h1').textContent.trim().toLowerCase(), path.split('/').pop() + ' bonsai')
    }
    if (path === '/') assert.equal(schema('Organization').url, site)
    if (['/services', '/contacts', ...slugs.map(s => '/bonsai/' + s)].includes(path)) {
      assert.equal(schema('Organization').contactPoint[0].telephone, '+353871234567')
    }
  })
}

test('главная — порядок секций, шесть доступных деревьев, три статьи', async () => {
  const { all, one, schema, schemas } = await page('/')
  assert.deepEqual(all('h2').map(n => n.textContent.trim()), [
    'Latest Additions', 'Traditional Japanese Bonsai Styles', 'Bonsai in Progress', 'Latest Articles',
  ])
  assert.equal(one('.rich-text').textContent, 'Welcome to our nursery')
  assert.equal(all('.style-guide__card').length, 14)
  const counts = all('.style-guide__card-count').map(n => n.textContent.trim())
  assert.deepEqual(counts.slice(0, 2), ['4 available · 1 sold', '3 available · 1 sold'])
  assert.ok(counts.slice(2).every(count => count === '0 available · 0 sold'))
  assert.equal(all('.showcase__slider').length, 1)
  assert.equal(all('.bonsai-card__sold, .bonsai-card button, .showcase__card a').length, 0)
  assert.deepEqual(all('.bonsai-card__title').map(n => n.textContent), ['Oak', 'Larix', 'Pinus', 'Juniper Media Pfitzeriana Aurea', 'Juniper Blue Alps', 'Taxus Baccata'])
  assert.deepEqual(all('.article-card__title').map(n => n.textContent), ['Guide 11', 'Guide 10', 'Guide 9'])
  assert.equal(schema('ItemList').numberOfItems, 6)
  assert.ok(!schemas.some(s => s['@type'] === 'Product'))
})

test('каталог и страницы стилей', async () => {
  const catalog = await page('/bonsai')
  assert.equal(catalog.schema('ItemList').itemListElement.length, 9)
  assert.equal(catalog.all('.bonsai-card__sold').length, 2)
  assert.equal(catalog.all('.bonsai-card img[loading=lazy]').length, 9)
  assert.equal((await page('/bonsai/style/moyogi')).all('.article-card').length, 6)
  assert.equal((await page('/bonsai/style/chokkan')).all('.bonsai-card').length, 4)
  const empty = await page('/bonsai/style/kengai')
  assert.ok(empty.one('.empty').textContent.includes('Kengai'))
  assert.equal(empty.all('.article-card').length, 0)
})

for (const sold of [false, true]) {
  test('карточка, контакты и Product, sold=' + sold, async () => {
    const path = sold ? '/bonsai/cedrus-g2Jj' : '/bonsai/cedrus'
    const { one, all, schema } = await page(path)
    assert.equal(one('.breadcrumb__current').textContent.trim(), 'Cedrus')
    assert.equal(one('.bonsai-detail__value--link').getAttribute('href'), '/bonsai/style/' + (sold ? 'chokkan' : 'moyogi'))
    assert.equal(all('.bonsai-detail__sold').length, sold ? 2 : 0)
    assert.equal(all('.bonsai-card').length, 3)
    assert.equal(all('.bonsai-card__sold, .bonsai-card[href="' + path + '"]').length, 0)
    const product = schema('Product')
    assert.equal(product.description, 'Outdoor tree Water daily Feed weekly')
    assert.equal(one('meta[name=description]').content, product.description)
    assert.equal(product.offers.price, 125.5)
    assert.equal(product.offers.priceCurrency, 'EUR')
    assert.equal(product.offers.availability, 'https://schema.org/' + (sold ? 'OutOfStock' : 'InStock'))
    assert.equal(all('.bonsai-detail__value--markdown li').length, 2)
    const mail = new URL(one('a[href^="mailto:"]').getAttribute('href'))
    const message = new URL(one('.bonsai-contacts a[href^="https://wa.me/"]').getAttribute('href')).searchParams.get('text')
    assert.equal(one('.enquiry-link').getAttribute('href'), one('.bonsai-contacts a[href^="https://wa.me/"]').getAttribute('href'))
    assert.equal(one('.stock').textContent, sold ? 'Sold' : 'Available')
    assert.equal(message, mail.searchParams.get('body'))
    assert.ok(message.includes(site + path))
    assert.match(message, sold ? /similar/ : /available/)
  })
}

for (const query of ['', '?page=0', '?page=abc', '?page=2']) {
  test('пагинация ' + query, async () => {
    const { one, all, schema } = await page('/articles' + query)
    const second = query === '?page=2'
    assert.equal(one('link[rel=canonical]').getAttribute('href'), site + '/articles' + (second ? query : ''))
    const cards = all('.article-card')
    assert.equal(cards.length, second ? 2 : 9)
    assert.deepEqual(schema('ItemList').itemListElement.map(i => i.url), cards.map(c => site + c.getAttribute('href')))
    assert.ok(all('.articles__pagination a').some(a => a.getAttribute('href') === (second ? '/articles' : '/articles?page=2')))
  })
}

test('статья — обложка, дата, переходы и Article', async () => {
  const { one, all, schema } = await page('/articles/guide-11')
  assert.equal(schema('Article').datePublished, '2025-01-11T00:00:00.000Z')
  assert.equal(one('meta[property="og:type"]').content, 'article')
  assert.match(one('meta[property="og:image"]').content, /w=1200&h=630&fit=crop/)
  assert.equal(one('.article__body a').hasAttribute('target'), false)
  assert.equal(all('.article-card[href="/articles/guide-11"]').length, 0)
  assert.equal(all('.article-card').length, 3)
})

test('услуги по order, галерея и видимые контакты', async () => {
  const services = await page('/services')
  assert.deepEqual(services.all('.services__item-title').map(n => n.textContent), ['Pruning', 'Wiring'])
  assert.equal(services.one('.services__item-description strong').textContent, 'Wire')
  assert.equal((await page('/gallery')).all('.gallery__slider-image').length, 2)
  const contacts = await page('/contacts')
  assert.equal(contacts.one('[href^="tel:"]').getAttribute('href'), 'tel:+353871234567')
  assert.equal(contacts.all('.contacts__item-link').length, 4)
})

for (const [slug, suffix] of Object.entries({ cedrus: 'LM2l', 'taxus-baccata': '6vq4', 'juniper-blue-alps': 'UZ5q', 'juniper-media-pfitzeriana-aurea': 'Ge0U' })) {
  test('301 ' + slug, async () => {
    const target = '/bonsai/' + slug
    const response = await request(target + '-' + suffix)
    assert.equal(response.status, 301)
    assert.equal(response.headers.get('location'), target)
    await body(target)
  })
}

for (const path of ['/unknown', '/bonsai/cedrus-g2jj', '/bonsai/style/unknown', '/articles/nope', '/articles?page=3', '/sitemap.xml', '/api/bonsais/nope', '/api/articles/nope']) {
  test('404 ' + path, async () => {
    const response = await request(path)
    assert.equal(response.status, 404)
    if (!path.startsWith('/api/')) assert.match(await response.text(), /error-page__code[^>]*>404/)
  })
}

test('robots, llms и точный набор URL в XML', async () => {
  assert.ok((await body('/robots.txt')).includes('Sitemap: ' + site + '/main-sitemap.xml'))
  assert.ok((await body('/llms.txt')).includes('/bonsai'))
  const xml = await body('/main-sitemap.xml')
  const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1])
  assert.deepEqual(urls.sort(), paths.map(p => site + p).sort())
})

test('API — карта URL, компактные списки и полные объекты', async () => {
  const api = async path => JSON.parse(await body('/api/' + path))
  const { items } = await api('bonsais')
  assert.deepEqual(items.map(i => i.slug), slugs)
  assert.ok(items.every(i => !('descriptionHtml' in i)))
  assert.equal((await api('bonsais/cedrus-g2Jj')).item.id, 'tree-g2Jj')
  assert.equal((await api('articles/guide-1')).item.text.nodeType, 'document')
  for (const [path, count] of [['articles', 11], ['articles/by-style/moyogi', 6], ['articles/by-style/nope', 0]]) {
    const result = await api(path)
    assert.equal(result.items.length, count)
    assert.ok(result.items.every(i => !('text' in i || 'styles' in i)))
  }
  assert.equal((await api('main-page')).page.id, 'home')
  assert.equal((await api('bonsai-in-progress')).items[0].title, 'Young pine')
  assert.equal((await api('gallery')).items[0].images.length, 2)
  assert.equal((await api('contacts')).items.length, 5)
  assert.ok((await api('services')).items.every(i => i.descriptionHtml && !('description' in i)))
  const sitemap = await api('__sitemap__/urls')
  assert.equal(sitemap.length, paths.length - pages.length)
  assert.equal(sitemap[0].lastmod, '2026-03-04T00:00:00.000Z')
  assert.ok(sitemap.filter(i => i.loc.startsWith('/bonsai/style/')).every(i => !i.lastmod))
})

test('параметры каталога применяются до гидратации и не меняют canonical', async () => {
  const { one, all, schema } = await page('/bonsai?availability=sold&tag=evergreen')
  assert.equal(one('link[rel=canonical]').getAttribute('href'), site + '/bonsai')
  assert.equal(one('.bonsai-card').getAttribute('href'), '/bonsai/cedrus-g2Jj')
  assert.equal(schema('ItemList').numberOfItems, 1)
  assert.equal(all('.bonsai-card__sold').length, 1)
  const invalid = await page('/bonsai?availability=bogus&tag=unknown')
  assert.equal(invalid.all('.bonsai-card').length, 9)
})
