import MarkdownIt from 'markdown-it'
import type { Token } from 'markdown-it'

// Описание дерева в Contentful — обычное текстовое поле, в которое редакторы пишут markdown.
// Разбираем его на сервере: markdown-it не должен попадать в клиентский бандл, а в payload
// страницы дерева уезжают уже готовые строки (HTML для вывода и плоский текст для meta).

// html: false — сырой HTML из CMS экранируется, а не вставляется в страницу.
// breaks: true — одиночный Enter становится <br>: в текстовом поле редактор не ставит
// два пробела в конце строки, как того требует «жёсткий» markdown.
const md = new MarkdownIt({ html: false, linkify: true, breaks: true })

// «• Spring — …» markdown-списком не считается: юникод-маркер парсер не знает, и весь блок
// схлопнулся бы в один абзац. Заменяем такие маркеры на '-', который знает.
const UNICODE_BULLET = /^([ \t]*)[•‣◦●○∙·][ \t]+/gm

// Внутренние ссылки открываются в той же вкладке: target="_blank" на своём же домене ломает
// переход и обесценивает перелинковку (то же правило, что в RichText.vue).
function isInternalUrl(href: string, siteUrl: string): boolean {
  if (href.startsWith('/') && !href.startsWith('//')) return true

  try {
    return new URL(href).origin === new URL(siteUrl).origin
  } catch {
    return false
  }
}

md.renderer.rules.link_open = (tokens, idx, options, _env, self) => {
  const token = tokens[idx]
  // attrGet типизирован как string | number | null, поэтому href приводим к строке.
  const href = String(token?.attrGet('href') ?? '')

  if (token && !isInternalUrl(href, useRuntimeConfig().public.siteUrl)) {
    token.attrSet('target', '_blank')
    token.attrSet('rel', 'noopener')
  }

  return self.renderToken(tokens, idx, options)
}

function normalize(source: string): string {
  return source.replace(UNICODE_BULLET, '$1- ')
}

export function renderMarkdown(source?: string | null): string {
  const text = source?.trim()
  if (!text) return ''

  return md.render(normalize(text)).trim()
}

// Текст inline-узла: сам узел разметки не несёт, всё содержимое лежит в детях.
// softbreak/hardbreak становятся пробелом, у картинки берётся её alt.
function collectText(tokens: Token[]): string {
  let result = ''

  for (const token of tokens) {
    if (token.type === 'softbreak' || token.type === 'hardbreak') result += ' '
    else if (token.children?.length) result += collectText(token.children)
    else result += token.content
  }

  return result
}

// Плоский текст того же описания — для meta description, OG-тегов и Product JSON-LD:
// переносы строк и маркеры списков попадают туда как есть и ломают сниппет в выдаче.
export function markdownToPlainText(source?: string | null): string {
  const text = source?.trim()
  if (!text) return ''

  return md
    .parse(normalize(text), {})
    .map((token) => (token.type === 'inline' ? collectText(token.children ?? []) : token.content))
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
}
