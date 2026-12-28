import { test, expect, vi, beforeEach } from 'vitest'
import { createClient as fixtureClient, entry, rich, anchor, text, image, link, site } from '../cms.mjs'
import { normalizeImage, useContentful, useContentfulPreview } from '../../server/utils/contentful'
import { fetchArticles, fetchArticleBySlug, fetchArticleSummaries, fetchArticlesByStyle } from '../../server/utils/article'
import { fetchBonsais, fetchBonsaiBySlug } from '../../server/utils/bonsai'
import { fetchBonsaiInProgress } from '../../server/utils/bonsai-in-progress'
import { fetchMainPage } from '../../server/utils/page'
import { fetchContacts } from '../../server/utils/contacts'
import { fetchServices, fetchServicesWithHtml } from '../../server/utils/services'
import { fetchGallery } from '../../server/utils/gallery'

const { getEntries, createClient } = vi.hoisted(() => {
  const getEntries = vi.fn()
  return { getEntries, createClient: vi.fn(() => ({ getEntries })) }
})
vi.mock('contentful', () => ({ createClient }))

beforeEach(() => {
  getEntries.mockReset().mockImplementation(fixtureClient().getEntries)
  vi.stubGlobal('useRuntimeConfig', () => ({
    public: { siteUrl: site }, contentfulSpace: 'space',
    contentfulAccessToken: 'delivery', contentfulPreviewAccessToken: 'preview',
  }))
})

test('Delivery переиспользуется, Preview изолирован', () => {
  const client = useContentful()
  expect(client).toBe(useContentful())
  expect(createClient).toHaveBeenCalledWith({ space: 'space', accessToken: 'delivery', environment: 'master' })
  expect(useContentfulPreview()).not.toBe(client)
  expect(createClient).toHaveBeenLastCalledWith(expect.objectContaining({ host: 'preview.contentful.com', accessToken: 'preview' }))
})

test('вложенные изображения, ссылки и удалённые файлы', () => {
  expect(normalizeImage(link, [image])).toEqual({ id: 'photo', url: 'https://images.example.org/tree.jpg' })
  expect(normalizeImage(image, [])).toEqual(normalizeImage(link, [image]))
  expect(normalizeImage(link, [])).toBeNull()
  expect(normalizeImage({ sys: {} }, [])).toBeNull()
})

test.each([
  [fetchArticles, 'articles', 1000, ['sys.createdAt']],
  [fetchBonsais, 'bonsais', 1000, ['sys.createdAt']],
  [fetchBonsaiInProgress, 'bonsaiInProgress', 3, ['-sys.createdAt']],
  [fetchMainPage, 'mainPage', 1], [fetchServices, 'services', 100],
  [fetchGallery, 'gallery', 100], [fetchContacts, 'contacts', 100],
])('запрос %s к %s', async (fetcher, type, limit, order) => {
  await fetcher()
  expect(getEntries.mock.calls[0][0]).toStrictEqual({ content_type: type, limit, ...(order ? { order } : {}) })
})

test.each([fetchArticles, fetchBonsaiInProgress])('необязательная коллекция %s', async fetcher => {
  getEntries.mockRejectedValueOnce(new Error('missing type'))
  await expect(fetcher()).resolves.toEqual([])
})

test.each([fetchMainPage, fetchBonsais, fetchServices, fetchGallery, fetchContacts])('сбой обязательного запроса %s', async fetcher => {
  getEntries.mockRejectedValueOnce(new Error('offline'))
  await expect(fetcher()).rejects.toThrow('offline')
})

test('пустые поля CMS и недоступные изображения', async () => {
  getEntries.mockResolvedValueOnce({ items: [] })
  expect(await fetchMainPage()).toBeNull()
  getEntries.mockResolvedValue({ items: [entry('empty'), entry('a', { title: ' Tree ', images: [link] })] })
  expect(await fetchMainPage()).toEqual({ id: 'empty', text: null })
  expect((await fetchContacts())[0]).toEqual({ id: 'empty', type: '', content: '' })
  expect((await fetchServices())[0]).toMatchObject({ title: '', order: 0, description: '' })
  getEntries.mockResolvedValueOnce({ items: [entry('empty'), entry('gallery', { image: [link] })] })
  expect((await fetchGallery()).map(i => i.images)).toEqual([[], []])
  expect(await fetchBonsaiInProgress()).toEqual([{ id: 'a', title: 'Tree', images: [] }])
  expect(await fetchBonsais()).toMatchObject([{ title: 'Tree', tags: [], sold: false, images: [] }])
  expect(await fetchArticles()).toMatchObject([{ title: 'Tree', text: null, styles: [], image: null, excerpt: '' }])
})

test('сервис и дерево — HTML только в детальном ответе', async () => {
  const service = (await fetchServices())[0]
  expect(service.description).toBe('**Wire** branches')
  expect(service.imageUrl).toContain('tree.jpg')
  expect((await fetchServicesWithHtml())[0].descriptionHtml).toContain('<strong>Wire</strong>')
  expect(await fetchBonsaiBySlug('cedrus-g2jj')).toBeNull()
  const tree = await fetchBonsaiBySlug('cedrus-g2Jj')
  expect(tree).toMatchObject({ title: 'Cedrus', sold: true, tags: ['evergreen'], descriptionText: 'Outdoor tree Water daily Feed weekly' })
  expect(tree.descriptionHtml).toContain('<ul>')
  expect((await fetchBonsais())[0]).not.toHaveProperty('descriptionText')
})

test('дубли статей, вложенный текст, явный анонс, обрезка и ссылки стилей', async () => {
  const document = rich(text('  See  '), anchor(site + '/bonsai/style/MOYOGI?x=1', 'A'),
    anchor('/bonsai/style/moyogi/#intro', 'B'), anchor('/bonsai/style/nope', 'C'), anchor(null, 'D'))
  document.content.unshift({ nodeType: 'heading-1', content: [text('skip')] }, ...rich(text(' ')).content)
  getEntries.mockResolvedValue({ items: [
    entry('a', { title: ' Care ', text: document }),
    entry('long-AbCd', { title: 'Care', description: 'First, ' + 'x'.repeat(170) }, 2),
    entry('long', { title: 'More', description: 'y'.repeat(170) }, 3),
    entry('last', { title: 'Final', description: '  My   excerpt ', text: document }, 4),
  ] })
  expect(await fetchArticleBySlug('care')).toMatchObject({ excerpt: 'See ABCD', styles: ['moyogi'] })
  expect(await fetchArticleBySlug('care-AbCd')).toMatchObject({ excerpt: 'First…' })
  expect(await fetchArticleBySlug('care-abcd')).toBeNull()
  const summaries = await fetchArticleSummaries()
  expect(summaries.map(a => a.excerpt)).toEqual(['My excerpt', 'y'.repeat(160) + '…', 'First…', 'See ABCD'])
  expect(summaries[0]).not.toHaveProperty('text')
  expect(summaries[0]).not.toHaveProperty('styles')
})

test.each(['https://example.org/bonsai/style/moyogi', '//my-bonsai.eu.example.org/bonsai/style/moyogi',
  '/?next=/bonsai/style/moyogi', '/bonsai/style/moyogi/more', 'https://[bad',
])('нет привязки к стилю для %s', async uri => {
  getEntries.mockResolvedValue({ items: [entry('a', {
    title: 'Links', text: rich(anchor(uri, 'external')),
  })] })
  expect(await fetchArticlesByStyle('moyogi')).toEqual([])
})

test('подборка статей — максимум шесть свежих', async () => {
  expect((await fetchArticlesByStyle('MOYOGI')).map(a => a.title))
    .toEqual(['Guide 11', 'Guide 10', 'Guide 9', 'Guide 8', 'Guide 7', 'Guide 6'])
})

const handlers = import.meta.glob('../../server/api/**/*.ts')
vi.stubGlobal('defineSitemapEventHandler', fn => fn)
vi.stubGlobal('asSitemapUrl', item => item)

for (const [file, load] of Object.entries(handlers)) {
  test(file, async () => {
    const { default: handler } = await load()
    const run = slug => handler({ context: { params: { slug } } })
    if (file.includes('[slug]')) {
      await expect(run()).rejects.toMatchObject({ statusCode: 400 })
      if (!file.includes('by-style')) await expect(run('absent')).rejects.toMatchObject({ statusCode: 404 })
    }
    const result = await run(file.includes('by-style') ? 'moyogi' : file.includes('articles') ? 'guide-1' : 'cedrus')
    if (file.includes('__sitemap__')) expect(result).toHaveLength(34)
    else if (file.includes('main-page')) expect(result.page.id).toBe('home')
    else if (file.includes('[slug]') && !file.includes('by-style')) expect(result.success).toBe(true)
    else expect(result.items.length).toBeGreaterThan(0)
  })
}

test('sitemap — до пяти снимков, отсутствие вымышленных дат и обложек', async () => {
  getEntries.mockResolvedValueOnce({ items: [{ sys: { id: 't' }, fields: { title: 'Tree', images: Array(7).fill(image) } }] })
    .mockResolvedValueOnce({ items: [{ sys: { id: 'p' }, fields: { title: 'Post' } }] })
  const { default: handler } = await import('../../server/api/__sitemap__/urls')
  const urls = await handler()
  expect(urls[0].images).toHaveLength(5)
  expect(urls.at(-1)).not.toHaveProperty('images')
  expect(urls.every(item => !item.lastmod)).toBe(true)
})

test('очистка полей CMS до разбора Markdown, Rich Text, SEO и фильтрации', async () => {
  const doc = rich(text('Be\u200bech'), anchor('/bonsai/style/chokkan', 'Tr\u2064ee'))
  const fields = { title: 'Bee\u2060ch', style: 'Mo\u200byogi', price: '1\ufe020 €',
    description: '**B\u202ceech**', text: doc, type: 'Ph\u200bone', content: '35\ufeff3' }
  getEntries.mockResolvedValue({ items: [entry('id', fields)] })
  expect(await fetchBonsaiBySlug('beech')).toMatchObject({
    title: 'Beech', style: 'Moyogi', price: '10 €', descriptionText: 'Beech',
    descriptionHtml: '<p><strong>Beech</strong></p>',
  })
  expect((await fetchArticles())[0].text.content[0].content[1].content[0].value).toBe('Tree')
  expect((await fetchMainPage()).text.content[0].content[0].value).toBe('Beech')
  expect((await fetchGallery())[0].description).toBe('**Beech**')
  expect((await fetchServices())[0].title).toBe('Beech')
  expect((await fetchBonsaiInProgress())[0].title).toBe('Beech')
  expect((await fetchContacts())[0]).toMatchObject({ type: 'Phone', content: '353' })
  expect(fields.title).toBe('Bee\u2060ch')
})
