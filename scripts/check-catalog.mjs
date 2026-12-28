// Проверка публичных данных без доступа к Management API и без отправки сообщений.
import { contactChannel, contactHref } from '../shared/utils/contact-link.ts'
import { getStyleSlugByTitle } from '../shared/data/styles.ts'
import { cleanText } from '../shared/utils/clean-text.ts'

const site = new URL(process.argv[2] ?? 'https://my-bonsai.eu')
async function items(path) {
  const response = await fetch(new URL(path, site), { signal: AbortSignal.timeout(15000) })
  if (!response.ok) throw new Error(path + ' HTTP ' + response.status)
  return (await response.json()).items
}

const [trees, contacts] = await Promise.all([items('/api/bonsais'), items('/api/contacts')])
console.log('Деревьев:', trees.length, 'В продаже:', trees.filter(t => !t.sold).length)
const channels = new Set()
for (const { type, content } of contacts) {
  const href = contactHref(type, content)
  const channel = contactChannel(type, content)
  if (href && URL.canParse(href)) channels.add(channel)
  else if (channel !== 'text') console.warn('Проверьте контакт:', channel)
}
console.log('Каналы с корректным форматом ссылок:', [...channels].join(', '))
if (!channels.size) console.warn('Нет контактов для связи')

const slugs = new Set()
const titles = new Map()
for (const tree of trees) {
  const issues = []
  if (!tree.slug || slugs.has(tree.slug)) issues.push('пустой или повторный slug')
  slugs.add(tree.slug)
  if (!tree.images.length) issues.push('нет фото')
  if (!tree.sold && !/\d/.test(tree.price ?? '')) issues.push('проверьте цену')
  if (!getStyleSlugByTitle(tree.style ?? '')) issues.push('неизвестный стиль')
  if (!tree.tags.some(tag => ['evergreen', 'deciduous'].includes(tag))) issues.push('нет типа листвы')
  const description = tree.description ?? ''
  if (cleanText(description) !== description) issues.push('невидимые символы')
  if ((tree.tags.includes('evergreen') && /drops its needles/i.test(description))
    || (tree.tags.includes('deciduous') && /\bevergreen\b/i.test(description))) {
    issues.push('сверьте тип листвы с описанием')
  }
  const key = [tree.title, tree.age, tree.height, tree.style].join('|')
  if (titles.has(key)) issues.push('такие же характеристики у ' + titles.get(key))
  titles.set(key, tree.slug)
  if (issues.length) console.warn(tree.slug, issues.join(', '))
}
