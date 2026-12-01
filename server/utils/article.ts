import type { NormalizedArticle, NormalizedArticleSummary } from '#shared/types/contentful'
import type { Block, Document as RichTextDocument, Inline, Text } from '@contentful/rich-text-types'
import { BLOCKS } from '@contentful/rich-text-types'
import { useContentful, normalizeImage, type RawImage, type Entry } from './contentful'
import { makeUniqueSlug } from '#shared/utils/slugify'

const CONTENT_TYPE = 'articles'
const EXCERPT_LENGTH = 160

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
  const fields = entry.fields ?? {}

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
// ни в payload /articles. map() перед sort() заодно страхует закэшированный массив от
// сортировки на месте. Возвращает от новой статьи к старой — в отличие от fetchArticles,
// где порядок возрастает ради детерминированных слагов.
export async function fetchArticleSummaries(): Promise<NormalizedArticleSummary[]> {
  const articles = await fetchArticles()

  return articles
    .map((article) => ({
      id: article.id,
      title: article.title,
      slug: article.slug,
      image: article.image,
      excerpt: article.excerpt,
      createdAt: article.createdAt,
      updatedAt: article.updatedAt,
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}
