import type { NormalizedArticle, NormalizedArticleSummary } from '#shared/types/contentful'
import type { Block, Document as RichTextDocument, Inline, Text } from '@contentful/rich-text-types'
import { BLOCKS, INLINES } from '@contentful/rich-text-types'
import { cleanContentfulFields, useContentful, normalizeImage, type RawImage, type Entry } from './contentful'
import { makeUniqueSlug } from '#shared/utils/slugify'
import { getStyleBySlug } from '#shared/data/styles'

const CONTENT_TYPE = 'articles'
const EXCERPT_LENGTH = 160
// 6 карточек — два полных ряда сетки 3×2 на странице стиля.
const STYLE_ARTICLES_LIMIT = 6

// Первый непустой абзац rich text — короткое описание статьи для карточек и meta description.
type RichTextChild = Block | Inline | Text

function collectText(node: RichTextChild): string {
  if ('value' in node) return node.value
  return node.content.map(collectText).join('')
}

function firstParagraphText(document: RichTextDocument | null): string {
  for (const block of document?.content ?? []) {
    if (block.nodeType !== BLOCKS.PARAGRAPH) continue
    const text = collectText(block).trim()
    if (text) return text
  }
  return ''
}

function truncate(text: string, maxLength: number): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= maxLength) return clean

  const cut = clean.slice(0, maxLength)
  const boundary = cut.lastIndexOf(' ')
  const head = boundary > 0 ? cut.slice(0, boundary) : cut
  return `${head.replace(/[\s,.;:!?'"]+$/, '')}…`
}

// Привязка «статья → стиль» берётся из самого текста: отдельного поля в Contentful для неё
// нет, зато редактор и так ставит ссылки на страницы стилей. Работают и абсолютные, и
// относительные URL. Slug сверяем со stylesData — битая или внешняя ссылка привязку не создаёт.
const STYLE_LINK_PATTERN = /^\/bonsai\/style\/([a-z0-9-]+)\/?$/i

function styleSlugFromUri(uri: unknown): string | null {
  if (typeof uri !== 'string') return null

  const site = new URL(useRuntimeConfig().public.siteUrl)
  let url: URL
  try {
    url = new URL(uri, site)
  } catch {
    return null
  }
  if (url.origin !== site.origin) return null

  const slug = url.pathname.match(STYLE_LINK_PATTERN)?.[1]?.toLowerCase()
  return slug && getStyleBySlug(slug) ? slug : null
}

function collectStyleSlugs(node: RichTextChild, found: Set<string>): void {
  // hyperlink — inline-узел, поэтому константа из INLINES, а не из BLOCKS.
  if (node.nodeType === INLINES.HYPERLINK && 'data' in node) {
    const slug = styleSlugFromUri(node.data.uri)
    if (slug) found.add(slug)
  }

  if ('content' in node) {
    for (const child of node.content) collectStyleSlugs(child, found)
  }
}

function extractStyleSlugs(document: RichTextDocument | null): string[] {
  const found = new Set<string>()
  for (const block of document?.content ?? []) collectStyleSlugs(block, found)
  return [...found]
}

// SDK типизирует fields как юнион всех возможных типов поля Contentful, поэтому строку
// и rich text приходится сужать вручную. Это замена any на границе с CMS.
function asText(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function asRichText(value: unknown): RichTextDocument | null {
  return typeof value === 'object' && value !== null && 'nodeType' in value
    ? (value as RichTextDocument)
    : null
}

function normalizeArticle(entry: Entry, includes: RawImage[]): Omit<NormalizedArticle, 'slug'> {
  const fields = cleanContentfulFields(entry.fields ?? {})

  const image = fields.image
    ? normalizeImage(fields.image as RawImage, includes)
    : null

  const text = asRichText(fields.text)
  // description необязательно: если редактор его не заполнил, анонс собирается из текста.
  const source = asText(fields.description).trim() || firstParagraphText(text)

  return {
    id: entry.sys.id,
    title: asText(fields.title).trim(),
    image,
    text,
    excerpt: truncate(source, EXCERPT_LENGTH),
    styles: extractStyleSlugs(text),
    createdAt: entry.sys.createdAt,
    updatedAt: entry.sys.updatedAt,
  }
}

const fetchArticlesRaw = async (): Promise<NormalizedArticle[]> => {
  const client = useContentful()

  try {
    const response = await client.getEntries({
      content_type: CONTENT_TYPE,
      limit: 1000,
      // Порядок выдачи определяет, какая из статей с одинаковым title получит чистый slug,
      // а какая — суффикс из sys.id (makeUniqueSlug). Без явного order Contentful его не
      // гарантирует, и URL могли бы поменяться местами в любой момент. sys.createdAt стабилен,
      // поэтому чистый slug всегда у самой старой записи группы. Значение — массив: SDK
      // типизирует order как string[], суффиксов '.asc'/'.desc' у Contentful нет.
      order: ['sys.createdAt'],
    })

    const includes = (response.includes?.Asset ?? []) as RawImage[]
    const usedSlugs = new Set<string>()

    return response.items
      .map((entry) => {
        const normalized = normalizeArticle(entry, includes)
        const slug = makeUniqueSlug(normalized.title, normalized.id, usedSlugs)
        return { ...normalized, slug }
      })
      .filter((item) => item.title)
  } catch {
    // Пока тип articles в Contentful не создан, Delivery API отвечает 400 на неизвестный
    // content_type. Раздел в этом случае пустой, но ни /articles, ни главная падать не должны.
    return []
  }
}

export const fetchArticles = defineCachedFunction(fetchArticlesRaw, {
  maxAge: 60 * 5, // 5 минут
  name: 'fetchArticles',
})

export async function fetchArticleBySlug(slug: string): Promise<NormalizedArticle | null> {
  const all = await fetchArticles()
  return all.find((item) => item.slug === slug) ?? null
}

// Список без тела статьи: rich text всех записей не должен попадать ни в payload главной,
// ни в payload /articles, ни в подборку на странице стиля.
function toSummary(article: NormalizedArticle): NormalizedArticleSummary {
  return {
    id: article.id,
    title: article.title,
    slug: article.slug,
    image: article.image,
    excerpt: article.excerpt,
    createdAt: article.createdAt,
    updatedAt: article.updatedAt,
  }
}

// От новой статьи к старой — в отличие от fetchArticles, где порядок возрастает ради
// детерминированных слагов. map() перед sort() заодно страхует закэшированный массив от
// сортировки на месте.
export async function fetchArticleSummaries(): Promise<NormalizedArticleSummary[]> {
  const articles = await fetchArticles()

  return articles
    .map(toSummary)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

// Подборка для страницы стиля: статьи, которые ссылаются на этот стиль, свежие сверху.
// filter() возвращает копию, поэтому сортировка не трогает закэшированный массив.
// Пустой результат нормален — блок на странице просто не отрисуется.
export async function fetchArticlesByStyle(styleSlug: string): Promise<NormalizedArticleSummary[]> {
  const articles = await fetchArticles()
  const slug = styleSlug.toLowerCase()

  return articles
    .filter((article) => article.styles.includes(slug))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, STYLE_ARTICLES_LIMIT)
    .map(toSummary)
}
