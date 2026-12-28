import { expect, test, vi } from 'vitest'
import { ref, nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useLoaderStore } from '~/stores/loader'
import { useBonsaiFilters } from '~/composables/useBonsaiFilters'
import { useSimilarBonsais } from '~/composables/useSimilarBonsais'
import { useArticlesByStyle } from '~/composables/useArticlesByStyle'
import { useOrganizationJsonld } from '~/composables/useOrganizationJsonld'
import { useJsonld } from '~/composables/useJsonld'
import loader from '~/plugins/loader.client'

vi.stubGlobal('useRoute', () => ({ path: '/bonsai', query: {} }))

const items = [
  { slug: 'a', title: 'Pínus Mugo', style: ' Moyogi ', tags: ['ever_green'], sold: true },
  { slug: 'b', title: 'Cedrus', style: 'Chokkan', tags: ['ever_green'] },
  { slug: 'c', title: 'Maple', style: 'Moyogi', tags: ['red-leaf'] },
  { slug: 'd', title: 'Oak', tags: ['red-leaf'] },
]

test('фасеты считают остальные фильтры, сортировка не меняет исходник', async () => {
  const push = vi.fn()
  vi.stubGlobal('useRouter', () => ({ push, replace: vi.fn() }))
  const source = ref(items)
  const f = useBonsaiFilters(source)
  expect(f.filteredBonsais.value.map(t => t.slug)).toEqual(['b', 'c', 'd', 'a'])
  expect(source.value[0].slug).toBe('a')
  expect(f.availableStyles.value.map(s => s.count)).toEqual([2, 1])
  f.selectedTagId.value = 'ever_green'
  f.selectedAvailability.value = 'sold'
  expect(f.availableTags.value.map(t => [t.label, t.count])).toEqual([['ever green', 1], ['red leaf', 0]])
  expect(f.availableStyles.value.map(s => s.count)).toEqual([1, 0])
  expect(f.filteredBonsais.value.map(t => t.slug)).toEqual(['a'])
  expect(f.availabilityOptions.value.map(s => s.count)).toEqual([1, 1])
  f.selectedAvailability.value = 'available'
  expect(f.filteredBonsais.value.map(t => t.slug)).toEqual(['b'])
  f.selectedStyleId.value = 'moyogi'
  await nextTick()
  expect(push).toHaveBeenCalledWith(expect.objectContaining({ path: '/bonsai/style/moyogi' }))
  expect(f.filteredBonsais.value).toEqual([])
})

test('фиксированный стиль, смена маршрута и сброс', async () => {
  const push = vi.fn()
  vi.stubGlobal('useRouter', () => ({ push, replace: vi.fn() }))
  const style = ref('Moyogi')
  const f = useBonsaiFilters(ref(items), { fixedStyle: style })
  expect(f.availableStyles.value).toHaveLength(14)
  expect(f.availableTags.value.map(t => t.count)).toEqual([1, 1])
  expect(f.filteredBonsais.value.map(t => t.slug)).toEqual(['c', 'a'])
  f.selectedStyleId.value = 'chokkan'
  await nextTick()
  expect(push).toHaveBeenCalledWith(expect.objectContaining({ path: '/bonsai/style/chokkan' }))
  style.value = 'Chokkan'
  await nextTick()
  expect(f.filteredBonsais.value.map(t => t.slug)).toEqual(['b'])
  style.value = 'Moyogi'
  await nextTick()
  expect(f.selectedStyleId.value).toBe('moyogi')
  expect(push).toHaveBeenCalledTimes(1)
  f.selectedStyleId.value = null
  await nextTick()
  expect(push).toHaveBeenLastCalledWith(expect.objectContaining({ path: '/bonsai' }))
})

test('похожие деревья — род, слова, стиль, тег, стабильные равенства, лимит', () => {
  const data = ref(null)
  vi.stubGlobal('useBonsais', () => ({ data }))
  const current = ref(null)
  const { similar } = useSimilarBonsais(current)
  expect(similar.value).toEqual([])
  current.value = { ...items[0], style: 'Moyogi', sold: false }
  expect(similar.value).toEqual([])
  data.value = { items: [...items, current.value,
    { slug: 'e', title: 'Pinus Blue', tags: [] },
    { slug: 'f', title: 'Pinus Mugo', tags: [] },
    { slug: 'g', title: 'Pinus Gold', tags: [] },
    { slug: 'h', title: '', tags: [] },
  ] }
  expect(similar.value.map(t => t.slug)).toEqual(['f', 'e', 'g'])
  expect(useSimilarBonsais(current, 10).similar.value.map(t => t.slug)).toEqual(['f', 'e', 'g', 'c', 'b'])
  current.value = items[3]
  expect(similar.value.map(t => t.slug)).toEqual(['c'])
})

const wrappers = import.meta.glob('../../app/composables/*.ts')
for (const [name, path, key = path] of [
  ['Articles', 'articles'], ['Article', 'articles/AbCd', 'article-AbCd'],
  ['Bonsais', 'bonsais'], ['Bonsai', 'bonsais/AbCd', 'bonsai-AbCd'],
  ['BonsaiInProgress', 'bonsai-in-progress'], ['MainPage', 'main-page'],
  ['Contacts', 'contacts'], ['Gallery', 'gallery'], ['Services', 'services'],
]) {
  test('use' + name + ' — URL и ключ', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('useFetch', fetch)
    const module = await wrappers['../../app/composables/use' + name + '.ts']()
    module['use' + name]('AbCd')
    expect(fetch).toHaveBeenCalledWith('/api/' + path, expect.objectContaining({ key }))
  })
}

test('статьи при переходе между стилями меняют и URL, и ключ', () => {
  vi.stubGlobal('useFetch', (url, options) => [url, options.key])
  const slug = ref('moyogi')
  const [url, key] = useArticlesByStyle(slug)
  for (const style of ['moyogi', 'kengai']) {
    slug.value = style
    expect(url()).toBe('/api/articles/by-style/' + style)
    expect(key()).toBe('articles-by-style-' + style)
  }
})

test('разметка организации и реактивный JSON-LD', () => {
  let script
  vi.stubGlobal('useHead', head => { script = head.script[0] })
  useOrganizationJsonld()
  expect(JSON.parse(script.innerHTML)).not.toHaveProperty('contactPoint')
  useOrganizationJsonld(ref(['Phone', 'Email', 'Instagram', 'WhatsApp'].map((type, i) => ({
    type, content: ['+353 87', 'me@example.org', '@tree', 'https://wa.me/35387'][i],
  }))))
  const org = JSON.parse(script.innerHTML)
  expect(org.sameAs).toEqual(['https://instagram.com/tree', 'https://wa.me/35387'])
  expect(org.contactPoint).toMatchObject([{ telephone: '+35387' }, { email: 'me@example.org' }])
  const number = ref(1)
  useJsonld(() => ({ number: number.value }))
  number.value++
  expect(JSON.parse(script.textContent())).toEqual({ number: 2 })
})

test.each(['page:loading:end', 'app:error', 'vue:error'])('загрузчик, отмена старого таймера и %s', async event => {
  vi.useFakeTimers()
  try {
    setActivePinia(createPinia())
    const store = useLoaderStore()
    const hooks = {}
    const app = { isHydrating: true, hook: (key, fn) => { hooks[key] = fn } }
    vi.stubGlobal('useRouter', () => ({
      beforeEach: fn => { hooks.start = fn }, afterEach: fn => { hooks.end = fn },
    }))
    loader(app)
    expect(store.isLoading).toBe(true)
    hooks.end()
    await vi.advanceTimersByTimeAsync(200)
    expect(store.isLoading).toBe(false)
    app.isHydrating = false
    hooks[event]()
    const done = vi.fn()
    hooks.start().then(done)
    await vi.advanceTimersByTimeAsync(199)
    expect(done).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(done).toHaveBeenCalledOnce()
    hooks.end()
    await vi.advanceTimersByTimeAsync(500)
    expect(store.isLoading).toBe(true)
    hooks[event]()
    await vi.advanceTimersByTimeAsync(199)
    expect(store.isLoading).toBe(true)
    await vi.advanceTimersByTimeAsync(1)
    expect(store.isLoading).toBe(false)
  } finally {
    vi.useRealTimers()
  }
})

test('у организации нет пустых контактов и ссылок', () => {
  let script
  vi.stubGlobal('useHead', head => { script = head.script[0] })
  for (const list of [null, ['Phone', 'WhatsApp', 'Instagram'].map(type => ({ type, content: ' ' }))]) {
    useOrganizationJsonld(ref(list))
    expect(JSON.parse(script.innerHTML).sameAs).toEqual([])
    expect(JSON.parse(script.innerHTML)).not.toHaveProperty('contactPoint')
  }
})

test('фильтры читаются из URL, сохраняют остальные параметры и не зацикливаются', async () => {
  const route = ref({ path: '/bonsai', hash: '#list', query: { tag: 'red-leaf', availability: 'available', src: 'x' } })
  const replace = vi.fn()
  const push = vi.fn()
  vi.stubGlobal('useRoute', () => route.value)
  vi.stubGlobal('useRouter', () => ({ replace, push }))
  const f = useBonsaiFilters(ref(items))
  expect(f.filteredBonsais.value.map(t => t.slug)).toEqual(['c', 'd'])
  f.selectedAvailability.value = null
  f.selectedTagId.value = null
  await nextTick()
  expect(replace).toHaveBeenCalledOnce()
  expect(replace).toHaveBeenCalledWith({ path: '/bonsai', hash: '#list', query: { src: 'x' } })
  route.value.query = { availability: 'sold', tag: 'ever_green' }
  await nextTick()
  expect(f.filteredBonsais.value.map(t => t.slug)).toEqual(['a'])
  expect(replace).toHaveBeenCalledOnce()
  route.value.query = { availability: ['available', 'sold'], tag: 'unknown' }
  await nextTick()
  expect(f.filteredBonsais.value).toHaveLength(4)
})
