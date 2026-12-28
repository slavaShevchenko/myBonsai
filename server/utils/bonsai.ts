import type { NormalizedBonsai, NormalizedBonsaiDetail } from '#shared/types/contentful'
import { cleanContentfulFields, useContentful, normalizeImage, type RawImage, type AssetImage } from './contentful'
import { renderMarkdown, markdownToPlainText } from './markdown'
import { makeUniqueSlug } from '#shared/utils/slugify'

interface RawTag {
  sys: {
    id: string
  }
}

function normalizeBonsai(entry: any, includes: RawImage[]): Omit<NormalizedBonsai, 'slug'> {
  const fields = cleanContentfulFields(entry.fields ?? {})

  const images = (fields.images ?? [])
    .map((image: RawImage) => normalizeImage(image, includes))
    .filter((image: AssetImage | null): image is AssetImage => image !== null)

  return {
    id: entry.sys.id,
    // trim обязателен: в CMS есть заголовки с пробелом в конце ("Larix "), которые
    // попадают в <title>, OG-теги и sitemap. На slug это не влияет — slugify сам
    // обрезает пробелы, — но без trim одна и та же порода выглядит по-разному.
    title: (fields.title ?? '').trim(),
    images,
    description: fields.description,
    price: fields.price,
    videoLink: fields.videoLink,
    tags: (entry.metadata?.tags ?? []).map((tag: RawTag) => tag.sys.id),
    style: fields.style,
    age: fields.age,
    height: fields.height,
    sold: fields.sold ?? false,
    updatedAt: entry.sys.updatedAt,
    // Блок «последние добавленные» сортируется по дате создания, а не по updatedAt:
    // правка описания или цены не должна делать дерево «новинкой».
    createdAt: entry.sys.createdAt,
  }
}

const fetchBonsaisRaw = async (): Promise<NormalizedBonsai[]> => {
  const client = useContentful()

  const response = await client.getEntries({
    content_type: 'bonsais',
    limit: 1000,
    // Порядок выдачи определяет, какое из деревьев с одинаковым title получит чистый slug,
    // а какое — с id-суффиксом. Без явного order Contentful его не гарантирует, то есть
    // URL трети каталога могли бы поменяться в любой момент. sys.createdAt стабилен и
    // уникален до миллисекунды (тай-брейков в данных нет — проверено).
    // Синтаксис именно 'sys.createdAt' (или '-sys.createdAt' для убывания) — суффиксы
    // '.asc'/'.desc' Contentful не понимает и отвечает 400 InvalidQuery.
    // Значение — массив: SDK типизирует order как строки[], одиночную строку TS не принимает.
    order: ['sys.createdAt'],
  })

  const includes = ((response as any).includes?.Asset ?? []) as RawImage[]
  const usedSlugs = new Set<string>()

  return response.items
    .map((entry: any) => {
      const normalized = normalizeBonsai(entry, includes)
      const slug = makeUniqueSlug(normalized.title, normalized.id, usedSlugs)
      return { ...normalized, slug }
    })
    .filter((item) => item.title)
}

export const fetchBonsais = defineCachedFunction(fetchBonsaisRaw, {
  maxAge: 60 * 5, // 5 минут
  name: 'fetchBonsais',
})

// Описание — markdown, но разбирать его нужно только для страницы дерева: в списке
// каталога поле не показывается, поэтому HTML и плоский текст добавляются здесь,
// а не в normalizeBonsai (иначе они уехали бы в общий payload всех деревьев).
export async function fetchBonsaiBySlug(slug: string): Promise<NormalizedBonsaiDetail | null> {
  const all = await fetchBonsais()
  const item = all.find((bonsai) => bonsai.slug === slug)
  if (!item) return null

  return {
    ...item,
    descriptionHtml: renderMarkdown(item.description),
    descriptionText: markdownToPlainText(item.description),
  }
}