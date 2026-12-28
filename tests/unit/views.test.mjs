// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { h, Suspense, reactive, computed, toValue, nextTick, ref } from 'vue'
import { createPinia } from 'pinia'
import { mount, enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { rich, text, anchor, site, image } from '../cms.mjs'
import { useLoaderStore } from '~/stores/loader'
import Layout from '~/layouts/default.vue'
import ErrorPage from '~/error.vue'
import Home from '~/pages/index.vue'
import Catalog from '~/pages/bonsai/index.vue'
import Style from '~/pages/bonsai/style/[slug].vue'
import Tree from '~/pages/bonsai/[slug].vue'
import Articles from '~/pages/articles/index.vue'
import Article from '~/pages/articles/[slug].vue'
import Services from '~/pages/services.vue'
import Gallery from '~/pages/gallery.vue'
import Contacts from '~/pages/contacts.vue'

enableAutoUnmount(afterEach)
const modules = import.meta.glob('../../app/components/**/*.vue', { eager: true, import: 'default' })
const components = Object.fromEntries(Object.entries(modules).map(([file, component]) => [
  file.split('/').pop().replace('.vue', ''), component,
]))
components.NuxtLink = {
  props: ['to'],
  template: '<a :href="typeof to === \'string\' ? to : \'?page=\' + to.query.page"><slot /></a>',
}
const composables = import.meta.glob('../../app/composables/*.ts', { eager: true })
for (const module of Object.values(composables)) {
  for (const [name, fn] of Object.entries(module)) vi.stubGlobal(name, fn)
}

const photo = { id: 'img', url: 'https://images.example.org/tree.jpg' }
const tree = { id: 'one', title: 'Pine', slug: 'pine', style: 'Moyogi', age: 6, height: 20,
  tags: ['evergreen'], price: '€100', createdAt: '2025-01-01', images: [photo], descriptionHtml: '<p>Water</p>' }
const sold = { ...tree, id: 'two', slug: 'oak', title: 'Oak', tags: ['red-leaf'], style: 'Chokkan', sold: true }
const articles = Array.from({ length: 10 }, (_, i) => ({
  id: String(i), title: 'Guide ' + i, slug: 'guide-' + i, image: photo, excerpt: 'Basics',
  createdAt: '2025-02-01', text: rich(text('Article body')),
}))
let route, api, push, head, meta
beforeEach(() => {
  route = reactive({ path: '/', fullPath: '/', query: {}, params: {}, meta: {} })
  api = reactive({
    bonsais: { items: [sold, tree] }, 'bonsais/pine': { item: tree },
    articles: { items: articles }, 'articles/guide-0': { item: articles[0] },
    'articles/by-style/moyogi': { items: [articles[0]] },
    'articles/by-style/chokkan': { items: [articles[1]] },
    contacts: { items: ['Email', 'Phone', 'WhatsApp', 'Instagram', 'Facebook', 'Address'].map((type, i) => ({
      id: type, type, content: ['shop@example.org', '+353 87', 'https://wa.me/35387', '@tree', '@tree', 'Ireland'][i],
    })) },
    'main-page': { page: { text: rich(text('Home content')) } },
    'bonsai-in-progress': { items: [tree] },
    gallery: { items: [{ id: 'garden', images: [photo] }] },
    services: { items: [{ id: 'b', title: 'Second', order: 2, price: '€50', imageUrl: photo.url },
      { id: 'a', title: 'First', order: 1, descriptionHtml: '<strong>Care</strong>' }] },
  })
  push = vi.fn()
  head = vi.fn()
  vi.stubGlobal('useRoute', () => route)
  vi.stubGlobal('useRouter', () => ({ push, replace: vi.fn() }))
  vi.stubGlobal('useHead', head)
  vi.stubGlobal('definePageMeta', options => { meta = options })
  vi.stubGlobal('useFetch', url => ({
    data: computed(() => api[toValue(url).slice(5)]), pending: ref(false), error: ref(null),
  }))
})

function render(component, props = {}) {
  const passthrough = { template: '<div><slot /></div>' }
  return mount(component, {
    props, attachTo: document.body,
    global: { components, plugins: [createPinia()], stubs: { Swiper: passthrough, SwiperSlide: passthrough } },
  })
}

async function view(component) {
  const wrapper = render({ render: () => h(Suspense, null, { default: () => h(component) }) })
  await flushPromises()
  return wrapper
}

test('главная — пропадают пустые секции, описание каждого стиля заполнено', async () => {
  const w = await view(Home)
  expect(w.findAll('.bonsai-card')).toHaveLength(1)
  expect(w.findAll('.style-guide__card-description').filter(n => n.text())).toHaveLength(14)
  expect(w.findAll('.article-card')).toHaveLength(3)
  expect(w.get('.showcase__name').text()).toBe('Pine')
  api.articles = api.bonsais = api['bonsai-in-progress'] = { items: [] }
  api['main-page'].page = null
  await nextTick()
  expect(w.find('.showcase, .articles-showcase').exists()).toBe(false)
  expect(w.text()).toContain('Content not found')
})

test('каталог — выбор, недоступные пункты, сброс и закрытие снаружи', async () => {
  const w = await view(Catalog)
  const [type, style, availability] = w.findAll('.select-filter')
  const open = f => f.get('button').trigger('click')
  await open(availability)
  await availability.findAll('.select-option')[2].trigger('click')
  expect(w.get('.bonsai-card').attributes('href')).toBe('/bonsai/oak')
  expect(w.get('.bonsai-card__sold').text()).toBe('SOLD')
  await open(type)
  expect(type.get('button:disabled').text()).toContain('evergreen')
  document.body.click()
  await nextTick()
  expect(type.get('button').attributes('aria-expanded')).toBe('false')
  await open(availability)
  await availability.get('.select-option').trigger('click')
  expect(w.findAll('.bonsai-card')).toHaveLength(2)
  await open(type)
  await type.findAll('.select-option')[1].trigger('click')
  expect(w.findAll('.bonsai-card')).toHaveLength(1)
  await open(style)
  await style.findAll('.select-option')[1].trigger('click')
  expect(push).toHaveBeenCalledWith(expect.objectContaining({ path: '/bonsai/style/chokkan' }))
})

test('стиль — синхронное обновление дерева и статей на том же экземпляре', async () => {
  route.params.slug = 'moyogi'
  const w = await view(Style)
  expect(w.get('.article-card__title').text()).toBe('Guide 0')
  route.params.slug = 'chokkan'
  await nextTick()
  expect(w.get('h1').text()).toBe('Chokkan Bonsai')
  expect(w.get('.article-card__title').text()).toBe('Guide 1')
  expect(w.get('.bonsai-card__title').text()).toBe('Oak')
  route.params.slug = 'kengai'
  await nextTick()
  expect(w.find('.article-card').exists()).toBe(false)
  expect(w.get('.empty').text()).toContain('Kengai')
})

test('пагинация обновляет карточки и JSON-LD без перемонтирования', async () => {
  const w = await view(Articles)
  const list = () => JSON.parse(head.mock.calls.at(-1)[0]().script[0].innerHTML)
  expect(list().numberOfItems).toBe(9)
  route.query.page = '2'
  await nextTick()
  expect(w.get('.article-card__title').text()).toBe('Guide 9')
  expect(list().itemListElement.map(i => i.name)).toEqual(['Guide 9'])
  route.query.page = 'bad'
  await nextTick()
  expect(w.findAll('.article-card')).toHaveLength(9)
  api.articles.items = []
  await nextTick()
  expect(w.find('.articles__empty').exists()).toBe(true)
})

test.each([[Article, 'guide-0', 'Guide 0'], [Tree, 'pine', 'Pine']])('middleware и заголовок %s', async (component, slug, title) => {
  route.params.slug = slug
  const w = await view(component)
  await meta.middleware(route)
  expect(route.meta.breadcrumbTitle).toBe(title)
  expect(w.get('h1').text()).toContain(title)
  if (component === Article) {
    expect(meta.key({ path: '/articles/x' })).toBe('/articles/x')
    expect(w.get('.article__body').text()).toBe('Article body')
    expect(w.find('.article-card[href="/articles/guide-0"]').exists()).toBe(false)
  } else {
    expect(w.get('.bonsai-detail__value--markdown').text()).toBe('Water')
    await w.get('.bonsai-detail__slider-image').trigger('click')
    expect(w.get('.lightbox__image').attributes('src')).toBe(photo.url)
    await w.get('.lightbox__close').trigger('click')
    expect(w.find('.lightbox').exists()).toBe(false)
  }
})

test('услуги сортируются без мутации, сообщения относятся к услугам', async () => {
  const w = await view(Services)
  expect(w.findAll('.services__item-title').map(t => t.text())).toEqual(['First', 'Second'])
  expect(api.services.items[0].title).toBe('Second')
  expect(w.get('strong').text()).toBe('Care')
  expect(decodeURIComponent(w.get('[href^="mailto:"]').attributes('href'))).toMatch(/service/i)
})

test('контакты — адрес остаётся текстом, WhatsApp открывается без двойного слеша', async () => {
  const w = await view(Contacts)
  expect(w.findAll('.contacts__item-link')).toHaveLength(5)
  expect(w.get('[href^="https://wa.me"]').attributes('href')).toBe('https://wa.me/35387')
  expect(w.text()).toContain('Ireland')
})

test('галерея — Escape, фокус, блокировка прокрутки и закрытие по фону', async () => {
  const w = await view(Gallery)
  const trigger = w.get('.gallery__slider-image')
  trigger.element.tabIndex = 0
  trigger.element.focus()
  await trigger.trigger('click')
  await nextTick()
  expect(document.activeElement).toBe(w.get('.lightbox__close').element)
  expect(document.body.style.overflow).toBe('hidden')
  await w.get('.lightbox__close').trigger('keydown', { key: 'Escape' })
  expect(document.activeElement).toBe(trigger.element)
  expect(document.body.style.overflow).toBe('')
  await trigger.trigger('click')
  await w.get('.lightbox').trigger('click')
  expect(w.find('[role=dialog]').exists()).toBe(false)
})

test('мобильное меню — цикл Tab, Escape, переход и смена ширины', async () => {
  let resize
  vi.spyOn(window, 'matchMedia').mockReturnValue({
    matches: true, addEventListener: (_, fn) => { resize = fn }, removeEventListener: vi.fn(),
  })
  const w = render(components.Navigation)
  await nextTick()
  const toggle = w.get('button')
  await toggle.trigger('click')
  await nextTick()
  const links = w.findAll('a')
  expect(document.activeElement).toBe(links[0].element)
  links.at(-1).element.focus()
  await links.at(-1).trigger('keydown', { key: 'Tab' })
  expect(document.activeElement).toBe(toggle.element)
  await toggle.trigger('keydown', { key: 'Tab', shiftKey: true })
  expect(document.activeElement).toBe(links.at(-1).element)
  await toggle.trigger('keydown', { key: 'Escape' })
  expect(toggle.attributes('aria-expanded')).toBe('false')
  await toggle.trigger('click')
  route.fullPath = '/contacts'
  await nextTick()
  expect(document.body.style.overflow).toBe('')
  await toggle.trigger('click')
  resize({ matches: false })
  await nextTick()
  expect(w.find('button').exists()).toBe(false)
  expect(document.body.style.overflow).toBe('')
  vi.restoreAllMocks()
})

test('Rich Text — экранирование, протоколы и встроенные файлы', () => {
  const doc = rich(anchor('/bonsai', 'local'), anchor(site + '/contacts', 'contacts'),
    anchor('https://example.org', 'outside'), anchor('javascript:alert(1)', '<b>unsafe</b>'))
  doc.content.push({ nodeType: 'embedded-asset-block', data: { target: image }, content: [] })
  const w = render(components.RichText, { document: doc })
  expect(w.findAll('a')).toHaveLength(3)
  expect(w.get('[target=_blank]').attributes('rel')).toBe('noopener')
  expect(w.findAll('[target]')).toHaveLength(1)
  expect(w.find('b').exists()).toBe(false)
  expect(w.text()).toContain('<b>unsafe</b>')
  expect(w.get('img').attributes('src')).toContain('w=1600&q=80&fm=webp')
})

test.each(['/', '/bonsai', '/bonsai/pine', '/bonsai/style/moyogi', '/articles', '/articles/guide-0', '/contacts', '/other'])('layout %s', async path => {
  route.path = path
  route.meta.breadcrumbTitle = 'Detail'
  const w = render(Layout)
  expect(w.find('.loading').exists()).toBe(true)
  useLoaderStore().setLoader(false)
  await nextTick()
  expect(w.find('.loading').exists()).toBe(false)
  expect(w.get('.skip-link').attributes('href')).toBe('#main-content')
  expect(w.find('.breadcrumb').exists()).toBe(!['/', '/other'].includes(path))
  if (path.endsWith('pine') || path.endsWith('guide-0')) expect(w.get('.breadcrumb__current').text()).toBe('Detail')
})

test.each([404, 500])('ошибка %s, noindex и возврат', async statusCode => {
  const clear = vi.fn()
  vi.stubGlobal('clearError', clear)
  const w = render(ErrorPage, { error: { statusCode } })
  expect(w.get('h1').text()).toContain(statusCode === 404 ? 'Page not found' : 'Something went wrong')
  expect(head.mock.calls[0][0].meta).toContainEqual({ name: 'robots', content: 'noindex' })
  for (const button of w.findAll('button')) await button.trigger('click')
  expect(clear.mock.calls).toEqual([[{ redirect: '/' }], [{ redirect: '/bonsai' }]])
})

test.each([
  ['главная', Home, 500], ['каталог', Catalog, 500], ['услуги', Services, 500],
  ['галерея', Gallery, 500], ['контакты', Contacts, 500], ['статьи', Articles, 500],
  ['стиль', Style, 500, 'moyogi'], ['неизвестный стиль', Style, 404, 'missing'],
  ['дерево', Tree, 404, 'missing'], ['статья', Article, 404, 'missing'],
  ['нет страницы', Articles, 404, '', '3'],
])('ошибка страницы — %s', async (_, component, code, slug, page) => {
  route.params.slug = slug
  route.query.page = page
  if (code === 500) vi.stubGlobal('useFetch', () => ({ error: ref(new Error('offline')) }))
  vi.stubGlobal('createError', options => Object.assign(new Error(options.statusMessage), options))
  const failure = ref(null)
  render({
    errorCaptured(err) {
      failure.value = err
      return false
    },
    render: () => failure.value ? null : h(Suspense, null, { default: () => h(component) }),
  })
  await flushPromises()
  expect(failure.value).toMatchObject({ statusCode: code })
})

function schema(type) {
  const scripts = head.mock.calls.flatMap(([input]) => toValue(input).script ?? [])
  return scripts.map(s => JSON.parse(toValue(s.textContent) ?? s.innerHTML)).find(obj => obj['@type'] === type)
}

test.each([[undefined, 0], ['POA', 0], ['€ 10,75', 10.75]])('проданное дерево с ценой %s', async (price, expected) => {
  route.params.slug = 'oak'
  api['bonsais/oak'] = { item: { ...sold, price, age: 1, style: 'Unlisted', images: [photo, { ...photo, id: 'back' }] } }
  const w = await view(Tree)
  expect(w.get('h1').text()).toContain('1 Year,')
  expect(w.find('.bonsai-detail__value--link').exists()).toBe(false)
  expect(w.get('.bonsai-contacts__title').text()).toContain('sold')
  expect(w.findAll('.bonsai-detail__slider-image img').map(n => n.attributes('loading'))).toEqual(['eager', 'lazy'])
  expect(schema('Product').offers).toMatchObject({ price: expected, availability: 'https://schema.org/OutOfStock' })
  const mail = new URL(w.get('[href^="mailto:"]').attributes('href'))
  expect(mail.searchParams.get('subject')).toContain('similar to Oak')
  expect(mail.searchParams.get('body')).toContain(site + '/bonsai/oak')
})

test('дерево без необязательных полей и без контактов', async () => {
  route.params.slug = 'small'
  api['bonsais/small'] = { item: { slug: 'small', title: 'Small', tags: [], images: [] } }
  api.contacts = null
  const w = await view(Tree)
  expect(w.get('h1').text()).toBe('Small Bonsai')
  expect(w.find('.bonsai-contacts, .bonsai-detail__slider, .price-value').exists()).toBe(false)
  expect(schema('Product').image).toEqual([])
})

test('анонс статьи без обложки, анонса и основного текста', async () => {
  route.params.slug = 'plain'
  api['articles/plain'] = { item: { title: 'Plain', slug: 'plain', createdAt: '2025-01-01' } }
  api.articles = null
  const w = await view(Article)
  expect(w.find('.article__hero, .rich-text, .article-card').exists()).toBe(false)
  expect(schema('Article')).not.toHaveProperty('image')
  expect(schema('Article').dateModified).toBe('2025-01-01')
})

test('на главной дата создания важнее даты правки', async () => {
  api.bonsais.items.push({ id: 'new', title: 'Fresh', slug: 'fresh', tags: [], images: [], createdAt: '2026-03-01' })
  const w = await view(Home)
  expect(w.findAll('.bonsai-card__title').map(n => n.text())).toEqual(['Fresh', 'Pine'])
  expect(schema('ItemList').itemListElement[0].url).toBe(site + '/bonsai/fresh')
})

test('фильтры стиля — тип, наличие и сброс стиля', async () => {
  route.params.slug = 'moyogi'
  const w = await view(Style)
  const [type, style, availability] = w.findAll('.select-filter')
  for (const filter of [type, availability]) {
    await filter.get('button').trigger('click')
    await filter.findAll('.select-option')[1].trigger('click')
    expect(filter.get('.select-trigger').classes()).toContain('select-trigger--active')
  }
  await style.get('button').trigger('click')
  await style.get('.select-option').trigger('click')
  expect(push).toHaveBeenCalledWith(expect.objectContaining({ path: '/bonsai' }))
})

test('ссылка в мобильном меню закрывает панель', async () => {
  vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })
  const w = render(components.Navigation)
  await nextTick()
  await w.get('button').trigger('click')
  const link = w.get('a')
  link.element.addEventListener('click', event => event.preventDefault())
  await link.trigger('click')
  expect(w.get('button').attributes('aria-expanded')).toBe('false')
  vi.restoreAllMocks()
})

test('Rich Text — пустые медиа и невалидные адреса', () => {
  const doc = rich(anchor('https://[bad', 'bad'), anchor('//outside.example', 'external'))
  doc.content.push({ nodeType: 'embedded-asset-block', data: {}, content: [] })
  const w = render(components.RichText, { document: doc })
  expect(w.findAll('a')).toHaveLength(1)
  expect(w.get('a').attributes('rel')).toBe('noopener')
  expect(w.find('img').exists()).toBe(false)
})

test('после очистки данных карточка предлагает вернуться в каталог', async () => {
  route.params.slug = 'pine'
  const w = await view(Tree)
  expect(w.find('.bonsai-detail').exists()).toBe(true)
  api['bonsais/pine'] = null
  await nextTick()
  expect(w.get('.not-found a').attributes('href')).toBe('/bonsai')
})

test('пустая главная без ItemList и без необязательных подборок', async () => {
  api = reactive({})
  const w = await view(Home)
  expect(schema('ItemList')).toBeUndefined()
  expect(w.find('.showcase, .articles-showcase').exists()).toBe(false)
  expect(w.findAll('.style-guide__card')).toHaveLength(14)
})

test('стиль — заголовок и canonical при смене маршрута', async () => {
  route.params.slug = 'moyogi'
  await view(Style)
  const info = head.mock.calls[0][0]
  expect(info.title.value).toContain('Moyogi')
  expect(info.title.value).not.toContain('| My Bonsai')
  route.params.slug = 'chokkan'
  expect(info.title.value).toContain('Chokkan')
  expect(info.link[0].href.value).toBe(site + '/bonsai/style/chokkan')
  expect(info.meta[0].content.value).toContain('Chokkan')
})

test('карточки без обложки, анонса и слайдов', () => {
  const card = render(components.ArticleCard, { article: { title: 'Post', slug: 'post', createdAt: '2025-03-01' } })
  expect(card.find('img, .article-card__excerpt').exists()).toBe(false)
  expect(card.get('time').text()).toBe('1 March 2025')
  const showcase = render(components.BonsaiShowcase, { items: [{ id: 'a', title: 'New', images: [] }] })
  expect(showcase.find('img, h2, a').exists()).toBe(false)
  expect(showcase.get('h3').text()).toBe('New')
})

test.each([Home, Services, Gallery, Contacts, Articles, Catalog, Tree])('индикатор загрузки %s', async component => {
  route.params.slug = 'pine'
  const fetch = globalThis.useFetch
  vi.stubGlobal('useFetch', url => ({ ...fetch(url), pending: ref(true) }))
  const w = await view(component)
  expect(w.get('.loader, .page-loader').text()).toContain('Loading')
})

test('выпадающий список с устаревшим значением', async () => {
  const w = render(components.SelectFilter, { items: [], modelValue: 'removed' })
  expect(w.get('button').text()).toBe('All')
  await w.setProps({ modelValue: null, allLabel: 'Reset' })
  expect(w.get('button').text()).toBe('Reset')
})

test('JSON-LD крошек следует за текущим маршрутом', async () => {
  render(components.Breadcrumb)
  expect(schema('BreadcrumbList')).toBeUndefined()
  route.path = '/bonsai'
  expect(schema('BreadcrumbList').itemListElement.at(-1).name).toBe('Bonsai Collection')
  route.path = '/bonsai/pine'
  route.meta.breadcrumbTitle = 'Pine'
  expect(schema('BreadcrumbList').itemListElement.at(-1).name).toBe('Pine')
  route.path = '/'
  expect(schema('BreadcrumbList')).toBeUndefined()
})

test('ItemList соответствует отфильтрованным товарам', async () => {
  const w = await view(Catalog)
  expect(schema('ItemList').numberOfItems).toBe(2)
  const filter = w.findAll('.select-filter')[2]
  await filter.get('button').trigger('click')
  await filter.findAll('.select-option')[1].trigger('click')
  expect(schema('ItemList').itemListElement.map(i => i.name)).toEqual(['Pine'])
})

test('основное действие — WhatsApp, запасные варианты и пустые контакты', async () => {
  route.params.slug = 'pine'
  const w = await view(Tree)
  const primary = () => w.get('.enquiry-link')
  expect(primary().text()).toContain('Ask on WhatsApp')
  expect(primary().attributes('href')).toBe(w.get('.bonsai-contacts [href^="https://wa.me/"]').attributes('href'))
  api.contacts.items = [{ type: 'WhatsApp', content: '', id: 'wa' }, ...api.contacts.items.slice(0, 2)]
  await nextTick()
  expect(primary().attributes('href')).toContain('mailto:shop@example.org')
  api.contacts.items = api.contacts.items.slice(-1)
  await nextTick()
  expect(primary().attributes('href')).toBe('tel:+35387')
  api.contacts.items = []
  await nextTick()
  expect(w.find('.enquiry-link').exists()).toBe(false)
})

test('панель появляется только после прокрутки предложения и скрывается в лайтбоксе', async () => {
  let notify
  const disconnect = vi.fn()
  const original = window.IntersectionObserver
  window.IntersectionObserver = class {
    constructor(callback) { notify = callback }
    observe() {}
    disconnect = disconnect
  }
  try {
    route.params.slug = 'pine'
    const w = await view(Tree)
    const scroll = async bottom => {
      notify([{ boundingClientRect: { bottom } }])
      await nextTick()
    }
    await scroll(1000)
    expect(w.find('.mobile-enquiry').exists()).toBe(false)
    await scroll(-1)
    expect(w.get('.mobile-enquiry strong').text()).toBe('€100')
    await w.get('.bonsai-detail__slider-image').trigger('click')
    expect(w.find('.mobile-enquiry').exists()).toBe(false)
    await w.get('.lightbox__close').trigger('click')
    expect(w.find('.mobile-enquiry').exists()).toBe(true)
    await scroll(80)
    expect(w.find('.mobile-enquiry').exists()).toBe(false)
    w.unmount()
    expect(disconnect).toHaveBeenCalledOnce()
  } finally {
    window.IntersectionObserver = original
  }
})

test('ссылка возврата учитывает фильтры только предыдущей страницы каталога', async () => {
  route.params.slug = 'pine'
  const state = window.history.state
  try {
    for (const back of ['/bonsai/style/moyogi?availability=available', '/bonsai?tag=evergreen', '/bonsai/oak', 'https://other.example']) {
      window.history.replaceState({ back }, '')
      const w = await view(Tree)
      expect(w.get('.bonsai-detail__back').attributes('href')).toBe(back.includes('?') ? back : '/bonsai')
      w.unmount()
    }
  } finally {
    window.history.replaceState(state, '')
  }
})

test('распроданный стиль сохраняет архив и не обещает продажу', async () => {
  route.params.slug = 'chokkan'
  const w = await view(Style)
  expect(w.get('.empty').text()).toContain('previously sold')
  expect(w.get('.empty a[href="/contacts"]').text()).toContain('Chokkan')
  expect(w.get('.bonsai-card__sold').text()).toBe('SOLD')
  expect(head.mock.calls[0][0].title.value).not.toContain('for Sale')
  api.bonsais.items = []
  await nextTick()
  expect(w.get('.empty').text()).not.toContain('previously sold')
  expect(w.find('.empty button').exists()).toBe(false)
})

test('пустые результаты — сброс фильтров без смены стиля', async () => {
  route.params.slug = 'moyogi'
  route.query = { tag: 'red-leaf', availability: 'sold' }
  const w = await view(Style)
  expect(w.get('.empty').text()).toContain('No trees match')
  await w.get('.empty button').trigger('click')
  expect(w.get('.bonsai-card__title').text()).toBe('Pine')
  expect(push).not.toHaveBeenCalled()
})

test('пустой каталог предлагает связь без бесполезного сброса', async () => {
  api.bonsais.items = []
  const w = await view(Catalog)
  expect(w.get('.empty a').attributes('href')).toBe('/contacts')
  expect(w.find('.empty button').exists()).toBe(false)
})
