import { cleanContentfulFields, useContentful, normalizeImage, type RawImage } from './contentful'
import { renderMarkdown } from './markdown'

interface NormalizedService {
  id: string
  title: string
  // Описание услуги в CMS — markdown (абзацы, списки, __bold__), как у деревьев.
  description: string
  price?: string
  imageUrl?: string
  order: number
}

// Наружу уходит готовый HTML вместо исходника: единственный потребитель — страница
// /services, и сырой markdown ей не нужен.
export type NormalizedServiceDetail = Omit<NormalizedService, 'description'> & {
  descriptionHtml: string
}

const fetchServicesRaw = async (): Promise<NormalizedService[]> => {
  const client = useContentful()

  const response = await client.getEntries({
    content_type: 'services',
    limit: 100,
  })

  const includes = ((response as any).includes?.Asset ?? []) as RawImage[]

  return response.items.map((entry: any) => {
    const fields = cleanContentfulFields(entry.fields ?? {})

    const imageUrl = fields.image
      ? normalizeImage(fields.image as RawImage, includes)?.url
      : undefined

    return {
      id: entry.sys.id,
      title: fields.title ?? '',
      description: fields.description ?? '',
      price: fields.price,
      imageUrl,
      order: fields.order ?? 0,
    }
  })
}

export const fetchServices = defineCachedFunction(fetchServicesRaw, {
  maxAge: 60 * 15, // 15 минут
  name: 'fetchServices',
})

// Markdown разбирается ВНЕ defineCachedFunction — как у деревьев: в кэше лежит сырой список,
// поэтому правка правил разбора не требует инвалидации и не отдаёт устаревший HTML.
export async function fetchServicesWithHtml(): Promise<NormalizedServiceDetail[]> {
  const all = await fetchServices()

  return all.map(({ description, ...rest }) => ({
    ...rest,
    descriptionHtml: renderMarkdown(description),
  }))
}