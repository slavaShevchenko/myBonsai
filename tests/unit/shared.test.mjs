import { test, expect } from 'vitest'
import { slugify, makeUniqueSlug } from '#shared/utils/slugify'
import { contactHref, contactPhone, contactHandle } from '#shared/utils/contact-link'
import { formatLongDate } from '#shared/utils/format-date'
import { contentfulImageUrl } from '#shared/utils/contentful-image'
import { getAllStyles, getStyleBySlug, getStyleSlugByTitle } from '#shared/data/styles'
import { renderMarkdown, markdownToPlainText } from '../../server/utils/markdown'

test.each([
  ['  Érable   “Bleu”-- GOLD! ', 'erable-bleu-gold'], ['---', ''], ["Pinus 'Mugo'", 'pinus-mugo'],
])('slug %s', (title, slug) => expect(slugify(title)).toBe(slug))

test('удаление среднего дубля не меняет последний URL', () => {
  for (const ids of [['old', 'mid', 'id-g2Jj'], ['old', 'id-g2Jj']]) {
    const used = new Set()
    const result = ids.map(id => makeUniqueSlug('Cedrus ', id, used))
    expect(result[0]).toBe('cedrus')
    expect(result.at(-1)).toBe('cedrus-g2Jj')
    expect(used.size).toBe(ids.length)
  }
})

test('стили разрешаются в обе стороны', () => {
  expect(new Set(getAllStyles().map(s => s.slug)).size).toBe(14)
  for (const style of getAllStyles()) {
    expect(getStyleBySlug(style.slug.toUpperCase())).toBe(style)
    expect(getStyleSlugByTitle(' ' + style.title.toLowerCase())).toBe(style.slug)
    expect(style.metaDescription).toBeTruthy()
  }
  expect(getStyleSlugByTitle('other')).toBeUndefined()
  expect(getStyleBySlug('other')).toBeUndefined()
})

test.each([
  ['Mobile', ' +353 87 123 4567 ext 2', 'tel:+353871234567'],
  ['Tel', 'none', null], ['Email', ' me@example.org ', 'mailto:me@example.org'],
  ['Instagram', 'https://www.instagram.com/mytree', 'https://instagram.com/mytree'],
  ['WhatsApp', 'https://wa.me/353', 'https://wa.me/353'],
  ['WA', 'https://api.whatsapp.com/send?phone=353', 'https://wa.me/353'],
  ['Facebook', '@abc', 'https://facebook.com/abc'],
  ['Instagram', '@', null], ['Website', 'example.org', 'https://example.org'],
  ['', 'www.example.org', 'https://www.example.org'], ['', 'http://example.org', 'http://example.org'],
  ['', 'https://example.org/@name', 'https://example.org/@name'],
  ['', 'a@b.ie', 'mailto:a@b.ie'], ['Address', 'Dublin', null], ['Phone', ' ', null],
])('контакт %s %s', (type, content, href) => expect(contactHref(type, content)).toBe(href))

test('контакты без форматирования', () => {
  expect(contactPhone('353871234567 Name')).toBe('+353871234567')
  expect(contactHandle('text', ' abc ')).toBe('abc')
})

test('дата в UTC и невалидная дата', () => {
  expect(formatLongDate('2026-01-01T00:30:00+02:00')).toBe('31 December 2025')
  expect(formatLongDate('bad')).toBe('')
})

test('Contentful Images API', () => {
  expect(contentfulImageUrl('')).toBe('')
  expect(contentfulImageUrl('tree')).toBe('tree?fm=webp')
  expect(contentfulImageUrl('tree?a=1', { w: 800, h: 600, fit: 'crop', q: 80, fm: 'avif' }))
    .toBe('tree?a=1&w=800&h=600&fit=crop&q=80&fm=avif')
})

test.each([... '•‣◦●○∙·'])('списки %s', bullet => {
  const source = bullet + ' **Water**\n' + bullet + ' Feed'
  expect(renderMarkdown(source)).toContain('<ul>\n<li><strong>Water</strong></li>\n<li>Feed</li>')
  expect(markdownToPlainText(source)).toBe('Water Feed')
})

test('markdown — переносы, alt, ссылки и защита от HTML', () => {
  expect(renderMarkdown('a\nb')).toContain('<br>')
  expect(renderMarkdown('<script>alert(1)</script>')).toContain('&lt;script&gt;')
  expect(renderMarkdown('[bad](javascript:alert(1))')).not.toContain('href=')
  expect(markdownToPlainText('a\nb ![tree](img) [text](/tree)')).toBe('a b tree text')
  for (const href of ['/bonsai', 'https://my-bonsai.eu/gallery']) {
    expect(renderMarkdown('[a](' + href + ')')).not.toContain('target=')
  }
  for (const href of ['//example.org', 'https://example.org']) {
    expect(renderMarkdown('[a](' + href + ')')).toContain('target="_blank" rel="noopener"')
  }
  expect(renderMarkdown('https://example.org')).toContain('<a href=')
  expect(renderMarkdown(null)).toBe('')
  expect(markdownToPlainText(' ')).toBe('')
})

test('невидимые символы в тексте, переносы, диакритика и эмодзи', async () => {
  const { cleanText } = await import('#shared/utils/clean-text')
  const original = 'Érable\t€120\n• дерево 👩🏽‍🌾 ❤️ 日本'
  const result = cleanText('\ufeff' + original + '\u200b\u200c\u200d\u200f\u202b\u2062\ufe08')
  expect(result).toBe(original)
  expect(cleanText(result)).toBe(result)
})
